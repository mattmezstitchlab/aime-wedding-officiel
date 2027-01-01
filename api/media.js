import supabase from './db-client.js';
import { guardAppDataRequest } from './_launchServer.js';
import { setCors, handleOptions, recordPropagation } from './_helpers.js';

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;
  if (!(await guardAppDataRequest(req, res, 'media'))) return;

  try {
    if (req.method === 'GET') {
      let q = supabase.from('media').select('*').order('created_at', { ascending: false });
      if (req.query.workspace_slug) q = q.eq('workspace_slug', req.query.workspace_slug);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.workspace_slug || !b.url || !String(b.url).trim()) {
        return res.status(400).json({ error: 'La photo est requise.' });
      }
      const row = {
        workspace_slug: b.workspace_slug,
        url: String(b.url).trim(),
        caption: b.caption || 'Instant partagé',
        uploader_name: b.uploader_name || 'Un invité',
      };
      const { data, error } = await supabase.from('media').insert(row).select().single();
      if (error) throw error;
      await recordPropagation(supabase, {
        workspace_slug: row.workspace_slug,
        source_app: 'Album partagé',
        field_label: row.caption,
        new_value: 'Photo ajoutée',
        affected_apps: ['Album partagé', 'Mur live invité', 'AIME'],
        summary: `Nouvelle photo « ${row.caption} » ajoutée par ${row.uploader_name} : visible immédiatement dans l’album et le mur public.`,
      });
      return res.status(201).json(data);
    }

    if (req.method === 'DELETE') {
      const id = req.body?.id || req.query.id;
      if (!id) return res.status(400).json({ error: 'id requis' });
      const { error } = await supabase.from('media').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('media API error:', err);
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
