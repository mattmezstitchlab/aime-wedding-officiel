import supabase from './db-client.js';
import { guardAppDataRequest } from './_launchServer.js';
import { setCors, handleOptions, num, recordPropagation } from './_helpers.js';

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;
  if (!(await guardAppDataRequest(req, res, 'vendors'))) return;

  try {
    if (req.method === 'GET') {
      let q = supabase.from('vendors').select('*').order('id', { ascending: true });
      if (req.query.workspace_slug) q = q.eq('workspace_slug', req.query.workspace_slug);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.workspace_slug || !b.name || !String(b.name).trim()) {
        return res.status(400).json({ error: 'Le nom du prestataire ou partenaire est requis.' });
      }
      const row = {
        workspace_slug: b.workspace_slug,
        name: String(b.name).trim(),
        category: b.category || 'Autres',
        contact_name: b.contact_name || '',
        email: b.email || '',
        phone: b.phone || '',
        quoted_amount: Math.max(0, num(b.quoted_amount)),
        status: b.status || 'shortlist',
        budget_category: b.budget_category || b.category || '',
        notes: b.notes || '',
        next_action: b.next_action || 'Envoyer le brief automatique',
      };
      const { data, error } = await supabase.from('vendors').insert(row).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, ...patch } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id requis' });
      const { data: before } = await supabase.from('vendors').select('*').eq('id', id).maybeSingle();
      const allowed = {};
      for (const k of ['name', 'category', 'contact_name', 'email', 'phone', 'quoted_amount', 'status', 'budget_category', 'notes', 'next_action']) {
        if (patch[k] !== undefined) allowed[k] = patch[k];
      }
      if (allowed.quoted_amount !== undefined) allowed.quoted_amount = Math.max(0, num(allowed.quoted_amount));
      const { data, error } = await supabase.from('vendors').update(allowed).eq('id', id).select().single();
      if (error) throw error;

      const becameBooked = before && before.status !== 'booked' && data.status === 'booked';
      const becameUnbooked = before && before.status === 'booked' && data.status !== 'booked';

      if (becameBooked || becameUnbooked) {
        const { data: budgetRows } = await supabase
          .from('budget_items')
          .select('*')
          .eq('workspace_slug', data.workspace_slug);
        const match = (budgetRows || []).find((bi) =>
          (data.budget_category && bi.category.toLowerCase() === data.budget_category.toLowerCase()) ||
          bi.category.toLowerCase() === data.category.toLowerCase() ||
          bi.label.toLowerCase().includes(data.category.toLowerCase().split(' ')[0])
        ) || (budgetRows || [])[0];

        if (match) {
          const delta = becameBooked ? num(data.quoted_amount) : -num(data.quoted_amount);
          const newCommitted = Math.max(num(match.committed) + delta, num(match.paid));
          await supabase.from('budget_items').update({
            committed: Math.round(newCommitted * 100) / 100,
            updated_at: new Date().toISOString(),
          }).eq('id', match.id);
        }

        await recordPropagation(supabase, {
          workspace_slug: data.workspace_slug,
          source_app: 'Prestataires',
          field_label: data.name,
          old_value: before.status,
          new_value: data.status === 'booked' ? 'Réservé' : 'Non réservé',
          affected_apps: ['Budget & enveloppes', 'Contrats', 'Planning', 'Brief prestataire', 'AIME'],
          summary: becameBooked
            ? `« ${data.name} » confirmé : ${num(data.quoted_amount).toLocaleString('fr-FR')} € ajoutés automatiquement au poste budgétaire correspondant.`
            : `« ${data.name} » libéré de l’engagement : le budget engagé a été ajusté.`,
        });
      }

      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const id = req.body?.id || req.query.id;
      if (!id) return res.status(400).json({ error: 'id requis' });
      const { error } = await supabase.from('vendors').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('vendors API error:', err);
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
