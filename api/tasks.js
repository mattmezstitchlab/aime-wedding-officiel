import supabase from './db-client.js';
import { guardAppDataRequest } from './_launchServer.js';
import { setCors, handleOptions, recordPropagation } from './_helpers.js';

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;
  if (!(await guardAppDataRequest(req, res, 'tasks'))) return;

  try {
    if (req.method === 'GET') {
      let q = supabase.from('tasks').select('*').order('due_date', { ascending: true });
      if (req.query.workspace_slug) q = q.eq('workspace_slug', req.query.workspace_slug);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const list = Array.isArray(b.items) ? b.items : [b];
      const valid = list.filter((item) => item.title && String(item.title).trim() && (item.workspace_slug || b.workspace_slug));
      if (!valid.length) return res.status(400).json({ error: 'Le titre de la tâche est requis.' });
      const rows = valid.map((item) => ({
        workspace_slug: b.workspace_slug,
        title: String(item.title).trim(),
        due_date: item.due_date || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        category: item.category || 'Organisation',
        owner: item.owner || 'À assigner',
        status: ['todo', 'doing', 'done'].includes(item.status) ? item.status : 'todo',
        priority: ['low', 'medium', 'high'].includes(item.priority) ? item.priority : 'medium',
        linked_app: item.linked_app || 'planning',
      }));
      const { data, error } = await supabase.from('tasks').insert(rows).select();
      if (error) throw error;
      return res.status(201).json(Array.isArray(b.items) ? data : data[0]);
    }

    if (req.method === 'PUT') {
      const { id, ...patch } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id requis' });
      const allowed = {};
      for (const k of ['title', 'due_date', 'category', 'owner', 'status', 'priority', 'linked_app']) {
        if (patch[k] !== undefined) allowed[k] = patch[k];
      }
      const { data, error } = await supabase.from('tasks').update(allowed).eq('id', id).select().single();
      if (error) throw error;
      if (patch.status && patch.status !== 'todo') {
        await recordPropagation(supabase, {
          workspace_slug: data.workspace_slug,
          source_app: 'Rétroplanning',
          field_label: data.title,
          new_value: data.status === 'done' ? 'Terminée' : 'En cours',
          affected_apps: ['Rétroplanning', 'Vue d’ensemble', 'Production', 'AIME'],
          summary: `Tâche « ${data.title} » marquée ${data.status === 'done' ? 'terminée' : 'en cours'} : avancement global synchronisé.`,
        });
      }
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const id = req.body?.id || req.query.id;
      if (!id) return res.status(400).json({ error: 'id requis' });
      const { error } = await supabase.from('tasks').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('tasks API error:', err);
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
