export function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-RSVP-Public');
}

export function handleOptions(req, res) {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

// postgrest-js renvoie l’objet { error, status, statusText } : status est sur le résultat (0 = échec réseau/timeout).
export function isTransientSupabaseError(error, httpStatus) {
  const status = Number(httpStatus !== undefined && httpStatus !== null ? httpStatus : (error?.httpStatus ?? error?.status ?? 0));
  const code = String(error?.code || '');
  const msg = `${String(error?.message || '')} ${String(error?.details || '')} ${String(error?.hint || '')}`;
  if (status === 0) return true; // échec fetch / timeout / abort côté client HTTP
  return (
    status >= 500 ||
    status === 408 ||
    status === 429 ||
    ['PGRST002', 'PGRST001', '08000', '08003', '08006', '57014', '08001', '08004'].includes(code) ||
    /timeout|fetch failed|network|socket|schema cache|econnreset|econnrefused|service unavailable|bad gateway|gateway timeout|temporarily unavailable|terminating connection|aborterror/i.test(msg)
  );
}

export function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

// Calculs financiers partagés exactement avec le simulateur navigateur.
export { computeLoan } from '../src/lib/financeMath.js';

export const TRACKED_FIELDS = {
  name: 'Nom de l’événement',
  event_date: 'Date clé',
  location: 'Lieu',
  headcount: 'Nombre de participants',
  budget_total: 'Budget global',
  subtitle: 'Sous-titre',
};

export const FIELD_DESTINATIONS = {
  name: ['Site public', 'Invitations', 'Briefs prestataires', 'Contrats', 'AIME'],
  event_date: ['Rétroplanning', 'Calendrier .ics', 'Briefs prestataires', 'Site public', 'Invitations', 'Budget traiteur', 'AIME'],
  location: ['Site public', 'Invitations', 'Briefs prestataires', 'Logistique', 'Plan d’accès invités', 'AIME'],
  headcount: ['Budget traiteur', 'Plan de table', 'Site public', 'Briefs prestataires', 'Check-list matériel', 'Simulateur financier', 'Mensualités', 'AIME'],
  budget_total: ['Budget & enveloppes', 'Dépenses prévisionnelles', 'Réserve pour imprévus', 'Montant restant à financer', 'Fonds disponibles', 'Simulateur financier', 'Mensualités', 'Coût total du financement', 'Alertes dépassement', 'Tableau de bord', 'AIME'],
  subtitle: ['Site public', 'Invitations', 'En-tête du bureau', 'AIME'],
};

export async function recordPropagation(supabase, row) {
  const { error } = await supabase.from('propagation_events').insert({
    workspace_slug: row.workspace_slug,
    source_app: row.source_app || 'Bureau',
    field_key: row.field_key || null,
    field_label: row.field_label || null,
    old_value: row.old_value != null ? String(row.old_value) : null,
    new_value: row.new_value != null ? String(row.new_value) : null,
    affected_apps: row.affected_apps || [],
    summary: row.summary || 'Information mise à jour.',
  });
  if (error) console.error('Propagation log error:', error.message);
}
