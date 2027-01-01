import supabase from './db-client.js';
import { setCors, handleOptions, isTransientSupabaseError } from './_helpers.js';
import { authorizeWorkspaceAccess } from './_launchServer.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  if (handleOptions(req, res)) return;

  try {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const slug = String(req.query.slug || 'mariage-camille-leo');

    // Nouveaux builders à chaque tentative ; tolère le réveil d’une base mise en pause.
    let batch = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const results = await Promise.all([
        supabase.from('workspaces').select('*').eq('slug', slug).maybeSingle(),
        supabase.from('budget_items').select('*').eq('workspace_slug', slug).order('id', { ascending: true }),
        supabase.from('contacts').select('*').eq('workspace_slug', slug).order('id', { ascending: true }),
        supabase.from('tasks').select('*').eq('workspace_slug', slug).order('due_date', { ascending: true }),
        supabase.from('vendors').select('*').eq('workspace_slug', slug).order('id', { ascending: true }),
        supabase.from('loan_scenarios').select('*').eq('workspace_slug', slug).order('created_at', { ascending: false }),
        supabase.from('propagation_events').select('*').eq('workspace_slug', slug).order('created_at', { ascending: false }).limit(40),
        supabase.from('media').select('*').eq('workspace_slug', slug).order('created_at', { ascending: false }),
        supabase.from('aime_messages').select('*').eq('workspace_slug', slug).order('created_at', { ascending: false }).limit(50),
      ]);
      const failure = results.find((r) => r.error) || null;
      if (!failure) {
        batch = results;
        break;
      }
      const httpStatus = failure.status ?? 0;
      if (!isTransientSupabaseError(failure.error, httpStatus) || attempt === 3) {
        const err = new Error(failure.error.message || 'Erreur base de données');
        err.httpStatus = httpStatus;
        err.dbCode = failure.error.code || '';
        err.isDbFailure = true;
        throw err;
      }
      await sleep(700 * attempt);
    }

    if (!batch) throw new Error('Connexion à la base impossible après plusieurs tentatives.');
    const [ws, budget, contacts, tasks, vendors, loans, events, media, messages] = batch;

    if (!ws.data) {
      // Slug inconnu : réponse explicite sans workspace pour permettre le repli côté client.
      return res.status(200).json({
        workspace: null, budgetItems: [], contacts: [], tasks: [], vendors: [], loanScenarios: [], events: [], media: [], messages: [],
      });
    }

    const isPublicRsvpView = String(req.query.publicRsvp || '') === '1';
    if (isPublicRsvpView) {
      // Lecture publique limitée pour RSVP réels : autorisée uniquement si « invitations » est activé, sans e-mails ni téléphones.
      const { getServerLaunchState, isDemoWorkspaceRow } = await import('./_launchServer.js');
      const { state } = await getServerLaunchState();
      if (!isDemoWorkspaceRow(ws.data)) {
        if (!state.features.invitations) {
          return res.status(403).json({ error: 'Les invitations publiques sont actuellement désactivées.', code: 'FEATURE_DISABLED', feature: 'invitations' });
        }
        return res.status(200).json({
          workspace: {
            slug: ws.data.slug, mode: ws.data.mode, name: ws.data.name, subtitle: ws.data.subtitle,
            event_date: ws.data.event_date, location: ws.data.location, headcount: ws.data.headcount,
            budget_total: ws.data.budget_total, currency: ws.data.currency,
            profile: {
              welcome_message: ws.data.profile?.welcome_message,
              story: ws.data.profile?.story,
              dress_code: ws.data.profile?.dress_code,
              access_notes: ws.data.profile?.access_notes,
              program_note: ws.data.profile?.program_note,
            },
          },
          contacts: (contacts.data || []).map((c) => ({ id: c.id, name: c.name, group_name: c.group_name, attendance: c.attendance, dietary: '', accessibility_needs: '', plus_one: Boolean(c.plus_one), table_number: c.table_number })),
          budgetItems: [], tasks: [], vendors: [], loanScenarios: [], events: [], media: [], messages: [],
        });
      }
    }

    if (!(await authorizeWorkspaceAccess(req, res, ws.data, { action: 'read', feature: 'demo', featureLabel: 'démonstration' }))) return;

    const orderedMessages = (messages.data || []).reverse();
    return res.status(200).json({
      workspace: ws.data || null,
      budgetItems: budget.data || [],
      contacts: contacts.data || [],
      tasks: tasks.data || [],
      vendors: vendors.data || [],
      loanScenarios: loans.data || [],
      events: events.data || [],
      media: media.data || [],
      messages: orderedMessages,
    });
  } catch (err) {
    console.error('workspace API error:', err);
    const transient = isTransientSupabaseError(err, err?.httpStatus);
    return res.status(transient ? 503 : 500).json({
      error: transient
        ? 'La base de données est momentanément indisponible (réveil en cours). Réessayez dans quelques secondes.'
        : (err?.message || 'Erreur serveur'),
    });
  }
}
