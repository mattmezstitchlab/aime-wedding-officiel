import supabase from './db-client.js';
import { guardAppDataRequest } from './_launchServer.js';
import { setCors, handleOptions, num, computeLoan, recordPropagation } from './_helpers.js';

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;
  if (!(await guardAppDataRequest(req, res, 'loan_scenarios'))) return;

  try {
    if (req.method === 'GET') {
      let q = supabase.from('loan_scenarios').select('*').order('created_at', { ascending: false });
      if (req.query.workspace_slug) q = q.eq('workspace_slug', req.query.workspace_slug);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const principal = num(b.principal);
      if (!b.workspace_slug || principal <= 0) return res.status(400).json({ error: 'Un montant à financer positif est requis.' });
      const durationMonths = Math.min(120, Math.max(3, Math.round(num(b.duration_months, 24))));
      const annualRate = Math.max(0, Math.min(30, num(b.annual_rate, 5.5)));
      const insuranceMonthly = Math.max(0, num(b.insurance_monthly, 0));
      const deferralMonths = Math.min(24, Math.max(0, Math.round(num(b.deferral_months, 0))));
      const calc = computeLoan({ principal, annualRate, durationMonths, insuranceMonthly, deferralMonths });
      const row = {
        workspace_slug: b.workspace_slug,
        name: b.name || `Scénario ${durationMonths} mois`,
        principal,
        down_payment: Math.max(0, num(b.down_payment, 0)),
        annual_rate: annualRate,
        duration_months: durationMonths,
        deferral_months: deferralMonths,
        monthly_income: Math.max(0, num(b.monthly_income, 0)),
        insurance_monthly: insuranceMonthly,
        monthly_payment: calc.monthlyPayment,
        total_interest: calc.totalInterest,
        total_cost: calc.totalCost,
      };
      const { data, error } = await supabase.from('loan_scenarios').insert(row).select().single();
      if (error) throw error;
      await recordPropagation(supabase, {
        workspace_slug: row.workspace_slug,
        source_app: 'Simulation financière',
        field_label: row.name,
        new_value: `${row.monthly_payment.toLocaleString('fr-FR')} € / mois`,
        affected_apps: ['Budget & enveloppes', 'Financement', 'Scénarios comparés', 'AIME'],
        summary: `Simulation financière « ${row.name} » enregistrée : ${row.monthly_payment.toLocaleString('fr-FR')} €/mois sur ${row.duration_months} mois. Aucune souscription à un crédit.`,
      });
      return res.status(201).json(data);
    }

    if (req.method === 'DELETE') {
      const id = req.body?.id || req.query.id;
      if (!id) return res.status(400).json({ error: 'id requis' });
      const { error } = await supabase.from('loan_scenarios').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('loan-scenarios API error:', err);
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
