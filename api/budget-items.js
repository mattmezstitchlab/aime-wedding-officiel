import supabase from './db-client.js';
import { guardAppDataRequest } from './_launchServer.js';
import { setCors, handleOptions, num, recordPropagation } from './_helpers.js';

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;
  if (!(await guardAppDataRequest(req, res, 'budget_items'))) return;

  try {
    if (req.method === 'GET') {
      const slug = req.query.workspace_slug;
      let q = supabase.from('budget_items').select('*').order('id', { ascending: true });
      if (slug) q = q.eq('workspace_slug', slug);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.workspace_slug || !b.label || !String(b.label).trim()) {
        return res.status(400).json({ error: 'Le nom du poste est requis.' });
      }
      const row = {
        workspace_slug: b.workspace_slug,
        category: b.category || 'Autres postes',
        label: String(b.label).trim(),
        planned: Math.max(0, num(b.planned)),
        committed: Math.max(0, num(b.committed)),
        paid: Math.max(0, num(b.paid)),
        quantity: Math.max(1, Math.round(num(b.quantity, 1))),
        unit_cost: Math.max(0, num(b.unit_cost)),
        notes: b.notes || '',
        updated_at: new Date().toISOString(),
      };
      const { data, error } = await supabase.from('budget_items').insert(row).select().single();
      if (error) throw error;
      await recordPropagation(supabase, {
        workspace_slug: row.workspace_slug,
        source_app: 'Budget',
        field_label: row.label,
        new_value: `${row.planned} €`,
        affected_apps: ['Budget', 'Simulateur financier', 'Tableau de bord', 'AIME'],
        summary: `Nouveau poste « ${row.label} » ajouté (${row.planned.toLocaleString('fr-FR')} €). Synthèse et financement recalculés.`,
      });
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, ...patch } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id requis' });
      const clean = { updated_at: new Date().toISOString() };
      for (const k of ['label', 'category', 'planned', 'committed', 'paid', 'quantity', 'unit_cost', 'notes']) {
        if (patch[k] !== undefined) clean[k] = patch[k];
      }
      ['planned', 'committed', 'paid', 'unit_cost'].forEach((k) => {
        if (clean[k] !== undefined) clean[k] = Math.max(0, num(clean[k]));
      });
      if (clean.quantity !== undefined) clean.quantity = Math.max(1, Math.round(num(clean.quantity, 1)));
      const { data, error } = await supabase.from('budget_items').update(clean).eq('id', id).select().single();
      if (error) throw error;

      if (patch.planned !== undefined || patch.committed !== undefined || patch.paid !== undefined || patch.label !== undefined) {
        await recordPropagation(supabase, {
          workspace_slug: data.workspace_slug,
          source_app: 'Budget',
          field_label: data.label,
          new_value: `${data.committed} € engagés`,
          affected_apps: ['Budget & enveloppes', 'Simulateur financier', 'Indicateurs', 'AIME'],
          summary: `Poste « ${data.label} » mis à jour (${Number(data.committed).toLocaleString('fr-FR')} € engagés, ${Number(data.planned).toLocaleString('fr-FR')} € prévus). Les indicateurs sont recalculés.`,
        });
      }
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const id = req.body?.id || req.query.id;
      if (!id) return res.status(400).json({ error: 'id requis' });
      const { error } = await supabase.from('budget_items').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('budget-items API error:', err);
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
