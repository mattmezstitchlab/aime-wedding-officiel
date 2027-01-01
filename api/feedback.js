import supabase from './db-client.js';
import { setCors, handleOptions } from './_helpers.js';
import { requireAdmin } from './_auth.js';

const TYPES = {
  remarque: { label: 'Remarque', kind: 'contribution' },
  probleme: { label: 'Problème', kind: 'signalement' },
  suggestion: { label: 'Suggestion', kind: 'suggestion' },
  idee: { label: 'Idée', kind: 'suggestion' },
  appreciation: { label: 'Appréciation', kind: 'contribution' },
};

const memIpHits = new Map();

export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  if (handleOptions(req, res)) return;

  // Lecture admin réservée aux administrateurs autorisés : retours de contexte et demandes de suppression
  if (req.method === 'GET') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const { data: delRequests, error: dErr } = await supabase
      .from('account_deletion_requests')
      .select('id, email, user_id, reason, status, created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    const { data: fbRows } = await supabase
      .from('launch_contributions')
      .select('id, category, status, is_public, created_at')
      .like('category', 'retour-%')
      .order('created_at', { ascending: false })
      .limit(100);
    if (dErr) return res.status(500).json({ error: dErr.message });
    return res.status(200).json({
      deletionRequests: delRequests || [],
      feedbackSummary: (fbRows || []).map((r) => ({ id: r.id, category: r.category, status: r.status, isPublic: r.is_public, createdAt: r.created_at })),
    });
  }

  // Marquer une demande de suppression traitée (admin uniquement, sans suppression arbitraire en un clic)
  if (req.method === 'PUT') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const id = Number(req.body?.id);
    if (!id) return res.status(400).json({ error: 'Identifiant requis.' });
    const { data, error } = await supabase
      .from('account_deletion_requests')
      .update({ status: 'processed', updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id, status')
      .single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true, item: data });
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' });

  const b = req.body || {};
  // Honeypot anti-robots
  if (b.website && String(b.website).trim()) {
    return res.status(200).json({ ok: true, message: 'Votre message a bien été pris en compte.' });
  }

  const ip = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim() || 'local';

  // Demande publique de suppression par e-mail (sans jamais confirmer si un compte existe)
  if (b.action === 'deletion_request') {
    const email = String(b.email || '').trim().toLowerCase();
    const reason = String(b.reason || '').slice(0, 500).trim();
    if (!email || email.length > 254 || !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    try {
      const since = new Date(Date.now() - 60 * 60_000).toISOString();
      const { count } = await supabase
        .from('account_deletion_requests')
        .select('id', { count: 'exact', head: true })
        .eq('email', email)
        .gte('created_at', since);
      if ((count || 0) >= 3) {
        return res.status(429).json({ error: 'Plusieurs demandes ont déjà été enregistrées pour cette adresse dans la dernière heure.' });
      }
    } catch { /* continue avec limitation mémoire */ }
    const now = Date.now();
    const prev = (memIpHits.get('del:' + ip) || []).filter((t) => now - t < 60 * 60_000);
    if (prev.length >= 6) return res.status(429).json({ error: 'Trop de demandes depuis cette connexion. Réessayez plus tard.' });
    prev.push(now);
    memIpHits.set('del:' + ip, prev);

    const { error } = await supabase.from('account_deletion_requests').insert({ email, reason, status: 'pending' });
    if (error) return res.status(500).json({ error: 'Enregistrement impossible pour le moment. Réessayez plus tard.' });
    return res.status(201).json({ ok: true, message: 'Votre demande de suppression a été transmise à l’administration autorisée. Si un compte correspond à cette adresse, ses données seront supprimées après vérification de l’identité.' });
  }

  // Remarques, problèmes, suggestions, idées et appréciations (bureau, cadran ou site)
  const type = String(b.type || 'remarque');
  const surface = ['bureau', 'cadran', 'site'].includes(b.surface) ? b.surface : 'site';
  const contextLabel = String(b.context_label || surface).slice(0, 160).trim();
  const message = String(b.message || '').trim();
  const contactEmail = String(b.contact_email || '').trim().toLowerCase().slice(0, 254);

  if (!TYPES[type]) return res.status(400).json({ error: 'Type de retour non reconnu (remarque, problème, suggestion, idée ou appréciation).' });
  if (message.length < 5 || message.length > 2000) return res.status(400).json({ error: 'Votre message doit contenir entre 5 et 2 000 caractères.' });
  if (/\b\d{13,19}\b|\bFR\d{25}\b/i.test(message)) return res.status(400).json({ error: 'N’indiquez aucune coordonnée bancaire.' });
  if (contactEmail && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(contactEmail)) return res.status(400).json({ error: 'Adresse e-mail de contact invalide.' });

  const now = Date.now();
  const prev = (memIpHits.get('fb:' + ip) || []).filter((t) => now - t < 15 * 60_000);
  if (prev.length >= 10) return res.status(429).json({ error: 'Trop de retours envoyés depuis cette connexion. Réessayez dans 15 minutes.' });
  prev.push(now);
  memIpHits.set('fb:' + ip, prev);

  if (contactEmail) {
    try {
      const { count } = await supabase
        .from('launch_contributions')
        .select('id', { count: 'exact', head: true })
        .eq('contact_email', contactEmail)
        .gte('created_at', new Date(now - 15 * 60_000).toISOString());
      if ((count || 0) >= 8) return res.status(429).json({ error: 'Trop de retours envoyés récemment. Merci de patienter un quart d’heure.' });
    } catch { /* limitation mémoire déjà appliquée */ }
  }

  const info = TYPES[type];
  const row = {
    kind: info.kind,
    category: `retour-${type}`,
    title: `[${surface.toUpperCase()}] ${info.label} — ${contextLabel}`.slice(0, 120),
    message: `Surface : ${surface}\nContexte : ${contextLabel}\n\n${message}`,
    author_label: String(b.author_label || 'Utilisateur').slice(0, 80),
    contact_email: contactEmail,
    consent_public: false,
    is_public: false,
    status: 'pending',
    priority: type === 'probleme' ? 'high' : 'normal',
  };

  const { data, error } = await supabase.from('launch_contributions').insert(row).select('id, created_at, status').single();
  if (error) return res.status(500).json({ error: 'Votre retour n’a pas pu être enregistré. Réessayez dans un instant.' });

  return res.status(201).json({
    ok: true,
    id: data.id,
    createdAt: data.created_at,
    message: 'Merci ! Votre retour est enregistré avec sa date et son contexte, et consultable uniquement par un administrateur autorisé.',
  });
}
