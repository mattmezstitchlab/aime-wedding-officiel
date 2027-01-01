import supabase from './db-client.js';
import {
  setCors,
  handleOptions,
  isTransientSupabaseError,
  num,
  TRACKED_FIELDS,
  FIELD_DESTINATIONS,
  recordPropagation,
} from './_helpers.js';
import { getServerLaunchState, authorizeWorkspaceAccess, isDemoWorkspaceRow, isDemoSlug } from './_launchServer.js';
import { getRequestIdentity, verifySupabaseUser, getBearerToken } from './_auth.js';
import { getVariableBudgetImpact } from '../src/lib/projectFinance.js';

const WEDDING_TEMPLATE = [
  ['Traiteur & boissons', 'Réception & repas du soir', 8200, 7600, 2000, 58],
  ['Lieu & réception', 'Location du domaine', 9500, 9200, 3000, 0],
  ['Tenues & alliances', 'Tenues, costumes & alliances', 2400, 2150, 1200, 0],
  ['Photo & vidéo', 'Reportage photo & film', 2800, 2600, 800, 0],
  ['Musique & animation', 'DJ & soirée dansante', 1800, 1500, 0, 0],
  ['Fleurs & décoration', 'Scénographie florale', 1900, 1400, 300, 0],
  ['Papeterie & faire-part', 'Faire-part & signalétique', 650, 520, 520, 0],
  ['Transport & hébergement', 'Navettes & nuits d’amis', 1750, 800, 400, 0],
];

const UNIVERSAL_TEMPLATE = [
  ['Lieu & scénographie', 'Espace et aménagement', 12000, 9800, 4000, 0],
  ['Contenu & production', 'Création des contenus', 8500, 6200, 2100, 0],
  ['Intervenants & programme', 'Intervenants et animation', 7000, 5400, 2000, 0],
  ['Billetterie & communication', 'Communication et inscription', 6500, 4100, 1800, 0],
  ['Restauration', 'Accueil café & déjeuner', 5500, 3200, 800, 45],
  ['Accueil & accessibilité', 'Signalétique, interprétariat, PMR', 4500, 2100, 500, 0],
  ['Technique & streaming', 'Son, lumière, diffusion', 4500, 3600, 1200, 0],
  ['Réserve & imprévus', 'Marge de sécurité', 2000, 0, 0, 0],
];

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;

  try {
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store');
      let data = null;
      let lastError = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        const r = await supabase
          .from('workspaces')
          .select('*')
          .order('mode', { ascending: true })
          .order('slug', { ascending: true });
        if (!r.error) {
          data = r.data || [];
          lastError = null;
          break;
        }
        lastError = Object.assign(new Error(r.error.message || 'Erreur base de données'), { httpStatus: r.status ?? 0 });
        if (!isTransientSupabaseError(r.error, r.status ?? 0)) throw lastError;
        if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
      }
      if (lastError) throw lastError;
      const identity = await getRequestIdentity(req);
      const { state } = await getServerLaunchState();
      let memberSlugs = new Set();
      if (identity && identity.kind === 'user') {
        const { data: mem } = await supabase.from('wedding_members').select('workspace_slug').eq('user_id', String(identity.user.id));
        memberSlugs = new Set((mem || []).map((m) => m.workspace_slug));
      }
      const rows = (data || []).filter((w) => {
        if (isDemoWorkspaceRow(w)) return (state.features.demo && isDemoSlug(w.slug)) || identity?.kind === 'admin-token';
        if (identity?.kind === 'admin-token') return true;
        if (!identity || identity.kind !== 'user') return false;
        return w.profile?.created_by === identity.user.id || memberSlugs.has(w.slug);
      });
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const { state } = await getServerLaunchState();
      if (!state.features.weddings) {
        return res.status(403).json({
          error: 'La création de nouveaux mariages ou espaces est actuellement désactivée par la configuration de lancement.',
          code: 'FEATURE_DISABLED',
          feature: 'weddings',
        });
      }
      // Création d’un espace réel réservée à un utilisateur Supabase vérifié ou à un administrateur serveur.
      const token = getBearerToken(req);
      let creator = await verifySupabaseUser(token);
      if (!creator) {
        const identity = await getRequestIdentity(req);
        if (!identity || identity.kind !== 'admin-token') {
          return res.status(401).json({ error: 'Authentification requise pour créer un espace réel.', code: 'AUTH_REQUIRED' });
        }
      }
      const b = req.body || {};
      if (!b.name || !String(b.name).trim()) return res.status(400).json({ error: 'Le nom de l’espace est requis.' });
      const mode = b.mode === 'universal' ? 'universal' : 'wedding';
      const baseSlug = String(b.slug || b.name)
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `espace-${Date.now()}`;
      const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      const row = {
        slug,
        mode,
        name: String(b.name).trim(),
        subtitle: b.subtitle || (mode === 'wedding' ? 'Notre mariage' : 'Nouveau projet'),
        event_date: b.event_date || new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
        location: b.location || 'À définir',
        headcount: Math.max(1, Math.round(num(b.headcount, 80))),
        budget_total: Math.max(0, num(b.budget_total, mode === 'wedding' ? 25000 : 30000)),
        owner_name: b.owner_name || String(b.name).trim(),
        currency: 'EUR',
        profile: {
          welcome_message: mode === 'wedding' ? 'Nous avons tellement hâte de célébrer avec vous.' : 'Bienvenue sur l’espace partagé de notre projet.',
          story: 'Une information partagée une fois, et tout le monde avance ensemble.',
          dress_code: mode === 'wedding' ? 'Tenue élégante et confortable' : 'Libre',
          access_notes: 'Accès de plain-pied, places PMR réservées et référent disponible sur place.',
          hashtag: mode === 'wedding' ? '#UnJourEnsemble' : '#ProjetEnsemble',
          program_note: 'Accueil, temps fort et temps convivial.',
          contact_email: 'bonjour@exemple.fr',
          is_demo: false,
          created_by: creator?.id || 'admin',
        },
      };
      const { data, error } = await supabase.from('workspaces').insert(row).select().single();
      if (error) throw error;

      const template = mode === 'wedding' ? WEDDING_TEMPLATE : UNIVERSAL_TEMPLATE;
      const scale = row.budget_total / template.reduce((s, t) => s + t[2], 0);
      const items = template.map(([category, label, planned, committed, paid, unitCost]) => ({
        workspace_slug: slug,
        category,
        label,
        planned: Math.round(planned * scale),
        committed: Math.round(committed * scale),
        paid: Math.round(paid * scale),
        quantity: unitCost ? row.headcount : 1,
        unit_cost: unitCost,
        notes: '',
      }));
      await supabase.from('budget_items').insert(items);

      const due = (daysBefore) => new Date(new Date(row.event_date).getTime() - daysBefore * 86400000).toISOString().slice(0, 10);
      const starterTasks = [
        { title: mode === 'wedding' ? 'Valider la liste des invités' : 'Valider le public cible', due_date: due(120), category: 'Organisation', owner: row.owner_name, status: 'doing', priority: 'high' },
        { title: mode === 'wedding' ? 'Confirmer les prestataires clés' : 'Confirmer les partenaires clés', due_date: due(90), category: 'Budget', owner: row.owner_name, status: 'todo', priority: 'high' },
        { title: 'Envoyer les invitations accessibles', due_date: due(60), category: 'Communication', owner: row.owner_name, status: 'todo', priority: 'medium' },
        { title: 'Préparer le déroulé minute par minute', due_date: due(14), category: 'Logistique', owner: row.owner_name, status: 'todo', priority: 'medium' },
      ].map((t) => ({ ...t, workspace_slug: slug, linked_app: 'planning' }));
      await supabase.from('tasks').insert(starterTasks);

            if (creator && creator.id) {
        await supabase.from('wedding_members').insert({ workspace_slug: slug, user_id: String(creator.id), email: creator.email || '', role: 'owner' });
      }
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { slug, source_app, ...patch } = req.body || {};
      if (!slug) return res.status(400).json({ error: 'slug requis' });
      const { data: current, error: readError } = await supabase.from('workspaces').select('*').eq('slug', slug).maybeSingle();
      if (readError) throw readError;
      if (!current) return res.status(404).json({ error: 'Espace introuvable' });
      const isDemo = isDemoWorkspaceRow(current);
      if (!(await authorizeWorkspaceAccess(req, res, current, { isWrite: true, demoFlag: 'demo', roleFeature: 'workspace' }))) return;

      if (patch.profile && Object.prototype.hasOwnProperty.call(patch.profile, 'music_playlist')) {
        const playlist = patch.profile.music_playlist;
        const ids = new Set();
        if (!Array.isArray(playlist) || playlist.length > 96 || playlist.some(t => {
          if (!t || typeof t.id !== 'string' || !t.id || t.id.length > 120 || ids.has(t.id) ||
            typeof t.title !== 'string' || !t.title.trim() || t.title.length > 100 ||
            typeof t.artist !== 'string' || t.artist.length > 100 ||
            !Number.isInteger(t.seconds) || t.seconds < 0 || t.seconds > 3600 ||
            typeof t.phase !== 'string' || t.phase.length > 160 ||
            !Number.isInteger(t.cover) || t.cover < 0 || t.cover > 5) return true;
          ids.add(t.id);
          return false;
        })) return res.status(400).json({ error: 'Playlist invalide.' });
        patch.profile = { ...patch.profile, music_playlist: playlist.map(({id,title,artist,seconds,phase,cover}) => ({id,title,artist,seconds,phase,cover})) };
      }
      const cleanPatch = { updated_at: new Date().toISOString() };
      for (const k of ['name', 'subtitle', 'event_date', 'location', 'headcount', 'budget_total', 'owner_name', 'profile', 'currency']) {
        if (patch[k] !== undefined) cleanPatch[k] = patch[k];
      }
      if (patch.profile) cleanPatch.profile = { ...(current.profile || {}), ...patch.profile };
      if (cleanPatch.headcount !== undefined) cleanPatch.headcount = Math.max(1, Math.round(num(cleanPatch.headcount, current.headcount)));
      if (cleanPatch.budget_total !== undefined) cleanPatch.budget_total = Math.max(0, num(cleanPatch.budget_total, current.budget_total));

      // Si un autre instrument ne transmet que l’effectif, le budget global
      // suit le même delta que les postes variables. Les clients qui envoient
      // déjà budget_total (causalité) conservent leur valeur explicitement.
      if (
        cleanPatch.headcount !== undefined &&
        Number(cleanPatch.headcount) !== Number(current.headcount) &&
        cleanPatch.budget_total === undefined
      ) {
        const { data: currentBudgetItems, error: budgetReadError } = await supabase
          .from('budget_items')
          .select('*')
          .eq('workspace_slug', slug);
        if (budgetReadError) throw budgetReadError;
        const impact = getVariableBudgetImpact(currentBudgetItems || [], current.headcount, cleanPatch.headcount);
        cleanPatch.budget_total = Math.max(0, Math.round(num(current.budget_total) + impact.delta));
      }

      const { data: updated, error } = await supabase.from('workspaces').update(cleanPatch).eq('slug', slug).select().single();
      if (error) throw error;

      const destinationsSet = new Set();
      const summaries = [];
      for (const key of Object.keys(TRACKED_FIELDS)) {
        if (cleanPatch[key] !== undefined && String(cleanPatch[key]) !== String(current[key])) {
          (FIELD_DESTINATIONS[key] || []).forEach((d) => destinationsSet.add(d));
          summaries.push(`${TRACKED_FIELDS[key]} : ${current[key]} → ${cleanPatch[key]}`);
          await recordPropagation(supabase, {
            workspace_slug: slug,
            source_app: source_app || 'Causalité',
            field_key: key,
            field_label: TRACKED_FIELDS[key],
            old_value: current[key],
            new_value: cleanPatch[key],
            affected_apps: FIELD_DESTINATIONS[key] || [],
            summary: `${TRACKED_FIELDS[key]} propagé : « ${current[key]} » → « ${cleanPatch[key]} ». ${(FIELD_DESTINATIONS[key] || []).length} destinations mises à jour.`,
          });
        }
      }

      if (patch.profile && Object.entries(patch.profile).some(([k,v]) => k !== 'music_playlist' && JSON.stringify(v) !== JSON.stringify(current.profile?.[k]))) {
        ['Site public', 'Vue invité', 'AIME'].forEach((d) => destinationsSet.add(d));
        await recordPropagation(supabase, {
          workspace_slug: slug,
          source_app: source_app || 'Site public',
          field_key: 'profile',
          field_label: 'Contenu public & infos pratiques',
          old_value: 'Version précédente',
          new_value: 'Nouvelle version publiée',
          affected_apps: ['Site public', 'Vue invité', 'AIME'],
          summary: 'Contenu public mis à jour : site, page RSVP et informations d’accessibilité synchronisés.',
        });
      }

      if (patch.headcount !== undefined && Number(patch.headcount) !== Number(current.headcount)) {
        const { data: cateringItems } = await supabase
          .from('budget_items')
          .select('*')
          .eq('workspace_slug', slug)
          .gt('unit_cost', 0);
        for (const item of cateringItems || []) {
          const newPlanned = Math.round(num(updated.headcount) * num(item.unit_cost));
          await supabase.from('budget_items').update({
            quantity: updated.headcount,
            planned: newPlanned,
            updated_at: new Date().toISOString(),
          }).eq('id', item.id);
        }
        if ((cateringItems || []).length) summaries.push('Budget restauration recalculé automatiquement');
      }

      const destinations = [...destinationsSet];
      return res.status(200).json({
        workspace: updated,
        propagation: {
          count: destinations.length,
          destinations,
          summaries,
          at: new Date().toISOString(),
        },
      });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('workspaces API error:', err);
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
