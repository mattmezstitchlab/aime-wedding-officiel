import supabase from './db-client.js';
import { setCors, handleOptions, recordPropagation } from './_helpers.js';
import { authorizeWorkspaceAccess } from './_launchServer.js';

async function resolveWorkspaceSlugForContact(body, query) {
  const id = body?.id || query?.id;
  if (id) {
    // Priorité absolue à la ligne identifiée : un slug fourni par l’appelant ne doit pas orienter l’autorisation.
    const { data } = await supabase.from('contacts').select('workspace_slug').eq('id', id).maybeSingle();
    return data?.workspace_slug || '';
  }
  return String(body?.workspace_slug || query?.workspace_slug || '');
}

const ATTENDANCE_LABELS = { confirmed: 'Présent', pending: 'En attente', declined: 'Absent' };

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;

  try {
    if (req.method === 'GET') {
      const getSlug = String(req.query.workspace_slug || '');
      if (!getSlug) return res.status(400).json({ error: 'workspace_slug requis.' });
      if (!(await authorizeWorkspaceAccess(req, res, getSlug, { isWrite: false, demoFlag: 'demo' }))) return;
      let q = supabase.from('contacts').select('*').order('name', { ascending: true });
      if (req.query.workspace_slug) q = q.eq('workspace_slug', req.query.workspace_slug);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!(await authorizeWorkspaceAccess(req, res, String(b.workspace_slug || ''), { isWrite: true, demoFlag: 'demoOrInvitations', roleFeature: 'guests' }))) return;
      if (!b.workspace_slug || !b.name || !String(b.name).trim()) {
        return res.status(400).json({ error: 'Le nom est requis.' });
      }
      const row = {
        workspace_slug: b.workspace_slug,
        name: String(b.name).trim(),
        role: b.role || 'Invité',
        group_name: b.group_name || 'Famille & amis',
        email: b.email || '',
        phone: b.phone || '',
        attendance: b.attendance || 'pending',
        dietary: b.dietary || '',
        accessibility_needs: b.accessibility_needs || '',
        plus_one: Boolean(b.plus_one),
        table_number: Number(b.table_number) || 1,
        notes: b.notes || '',
      };
      const { data, error } = await supabase.from('contacts').insert(row).select().single();
      if (error) throw error;
      await recordPropagation(supabase, {
        workspace_slug: row.workspace_slug,
        source_app: 'Contacts',
        field_label: row.name,
        new_value: 'Ajouté',
        affected_apps: ['Invitations', 'Plan de table', 'Budget traiteur', 'Site public', 'AIME'],
        summary: `${row.name} a rejoint la liste : invitations, plan de table et estimations mises à jour.`,
      });
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, ...patch } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id requis' });
      const { data: before } = await supabase.from('contacts').select('*').eq('id', id).maybeSingle();
      if (!before) return res.status(404).json({ error: 'Contact introuvable.' });
      const isPublicRsvp = String(req.headers?.['x-rsvp-public'] || req.headers?.['X-RSVP-Public'] || '') === '1';
      if (!(await authorizeWorkspaceAccess(req, res, before.workspace_slug, { isWrite: true, demoFlag: 'demoOrInvitations', roleFeature: 'guests', allowPublicRsvp: true }))) return;
      const allowed = {};
      const keys = isPublicRsvp
        ? ['attendance', 'dietary', 'accessibility_needs', 'plus_one']
        : ['name', 'role', 'group_name', 'email', 'phone', 'attendance', 'dietary', 'accessibility_needs', 'plus_one', 'table_number', 'notes'];
      for (const key of keys) {
        if (patch[key] !== undefined) allowed[key] = patch[key];
      }
      if (allowed.attendance !== undefined && !['confirmed', 'pending', 'declined'].includes(allowed.attendance)) {
        return res.status(400).json({ error: 'Valeur de réponse RSVP invalide.' });
      }
      if (allowed.table_number !== undefined) allowed.table_number = Math.max(1, Number(allowed.table_number) || 1);
      const { data, error } = await supabase.from('contacts').update(allowed).eq('id', id).select().single();
      if (error) throw error;

      if (before && (allowed.attendance !== undefined && allowed.attendance !== before.attendance)) {
        await recordPropagation(supabase, {
          workspace_slug: data.workspace_slug,
          source_app: 'Réponse RSVP',
          field_label: data.name,
          old_value: ATTENDANCE_LABELS[before.attendance] || before.attendance,
          new_value: ATTENDANCE_LABELS[data.attendance] || data.attendance,
          affected_apps: ['Invitations & RSVP', 'Plan de table', 'Budget traiteur', 'Compte à rebours', 'AIME'],
          summary: `Réponse de ${data.name} propagée : ${ATTENDANCE_LABELS[data.attendance] || data.attendance}. Effectif confirmé, tables et estimation traiteur à jour.`,
        });
      } else if (before && allowed.table_number !== undefined && Number(allowed.table_number) !== Number(before.table_number)) {
        await recordPropagation(supabase, {
          workspace_slug: data.workspace_slug,
          source_app: 'Plan de table',
          field_label: data.name,
          old_value: `Table ${before.table_number}`,
          new_value: `Table ${data.table_number}`,
          affected_apps: ['Plan de table', 'Marque-places', 'Brief salle', 'AIME'],
          summary: `${data.name} placé(e) table ${data.table_number}. Le plan de salle et les marque-places suivent.`,
        });
      }
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const id = req.body?.id || req.query.id;
      if (!id) return res.status(400).json({ error: 'id requis' });
      const delSlug = await resolveWorkspaceSlugForContact(req.body, req.query);
      if (!(await authorizeWorkspaceAccess(req, res, delSlug, { isWrite: true, demoFlag: 'demoOrInvitations', roleFeature: 'guests' }))) return;
      const { error } = await supabase.from('contacts').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('contacts API error:', err);
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
