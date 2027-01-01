import { readCockpit } from './_cockpit.js';
import { DEFAULT_COCKPIT } from '../src/lib/cockpitConfig.js';
import supabase from './db-client.js';
import { setCors, handleOptions } from './_helpers.js';
import { CATEGORIES } from '../src/lib/launchShared.js';
import { getServerLaunchState } from './_launchServer.js';

const submitRate = new Map();
const CATEGORY_VALUES = new Set(CATEGORIES.map((c) => c.value));
const KIND_VALUES = new Set(['contribution', 'suggestion', 'signalement']);
const BANK_PATTERN = /(\b\d[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}[ -]?\d{2}[ -]?\d{3}\b)|\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b|\b(iban|rib|cb\b|numéro de carte|carte bancaire)\b/i;

function ipKey(req) {
  const fwd = req.headers?.['x-forwarded-for'] || req.headers?.['X-Forwarded-For'];
  return String(fwd || 'local').split(',')[0].trim();
}

function allowSubmit(key) {
  const now = Date.now();
  const arr = (submitRate.get(key) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (arr.length >= 6) {
    submitRate.set(key, arr);
    return false;
  }
  arr.push(now);
  submitRate.set(key, arr);
  return true;
}

function sanitizePublicSuggestion(row) {
  return {
    id: row.id,
    kind: row.kind,
    category: row.category,
    title: row.title,
    public_summary: row.public_summary,
    author_label: row.author_label && row.author_label.trim() ? row.author_label : 'Anonyme',
    created_at: row.created_at,
    moderated_at: row.moderated_at || null,
  };
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  if (handleOptions(req, res)) return;

  try {
    if (req.method === 'GET') {
      const { settings, state } = await getServerLaunchState();

      const [countRes, suggRes, relRes] = await Promise.all([
        supabase.from('launch_contributions').select('id', { count: 'exact', head: true }),
        supabase
          .from('launch_contributions')
          .select('id,kind,category,title,public_summary,author_label,created_at,moderated_at')
          .eq('status', 'published')
          .eq('is_public', true)
          .eq('consent_public', true)
          .neq('kind', 'signalement')
          .order('moderated_at', { ascending: false })
          .limit(60),
        supabase
          .from('launch_releases')
          .select('id,version,title,summary,kind,status,published_at,sort_order')
          .eq('published', true)
          .order('sort_order', { ascending: true })
          .order('published_at', { ascending: false })
          .limit(100),
      ]);

      if (countRes.error) throw countRes.error;
      if (suggRes.error) throw suggRes.error;
      if (relRes.error) throw relRes.error;

      // Ne renvoyer que des résumés explicitement modérés, non vides, sans jamais exposer message/e-mail/notes.
      const suggestions = (suggRes.data || [])
        .filter((r) => r.public_summary && String(r.public_summary).trim().length > 0)
        .map(sanitizePublicSuggestion);

      return res.status(200).json({
        ok: true,
        ...state,
        cockpit: await readCockpit().catch(() => DEFAULT_COCKPIT),
        rawSettingsUpdatedAt: settings?.updated_at || null,
        community: {
          totalContributions: Number(countRes.count || 0),
          suggestions,
        },
        releases: relRes.data || [],
      });
    }

    if (req.method === 'POST') {
      const { state } = await getServerLaunchState();
      if (!state.features.contributions) {
        return res.status(403).json({
          error: 'Le formulaire de contribution et de signalement est actuellement fermé par la configuration serveur.',
          code: 'FEATURE_DISABLED',
          feature: 'contributions',
        });
      }

      if (!allowSubmit(ipKey(req))) {
        return res.status(429).json({ error: 'Trop de contributions rapprochées. Patientez quelques minutes avant de renvoyer le formulaire.' });
      }

      const b = req.body || {};
      // Piège à robots : succès silencieux sans insertion ni compteur.
      if (b.website && String(b.website).trim()) {
        return res.status(201).json({ ok: true, id: null, message: 'Merci pour votre message.' });
      }

      const kind = String(b.kind || 'contribution');
      const category = String(b.category || 'autre');
      const title = String(b.title || '').trim();
      const message = String(b.message || '').trim();
      const authorLabel = String(b.author_label || '').trim().slice(0, 60);
      const contactEmail = String(b.contact_email || '').trim().slice(0, 180);
      const consentPublic = b.consent_public === true;

      if (!KIND_VALUES.has(kind)) return res.status(400).json({ error: 'Type de retour invalide.' });
      if (!CATEGORY_VALUES.has(category)) return res.status(400).json({ error: 'Catégorie invalide.' });
      if (title.length < 3 || title.length > 140) return res.status(400).json({ error: 'Le titre doit contenir entre 3 et 140 caractères.' });
      if (message.length < 12 || message.length > 4000) return res.status(400).json({ error: 'Le message doit contenir entre 12 et 4000 caractères.' });
      if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return res.status(400).json({ error: 'L’adresse e-mail facultative n’est pas valide.' });
      }
      if (BANK_PATTERN.test(`${title} ${message}`)) {
        return res.status(400).json({ error: 'Ne partagez aucune coordonnée bancaire ni numéro de carte dans ce formulaire.' });
      }

      const row = {
        kind,
        category,
        title,
        message,
        author_label: authorLabel,
        contact_email: contactEmail,
        consent_public: consentPublic,
        status: 'pending', // modération obligatoire
        priority: kind === 'signalement' ? 'high' : 'normal',
        admin_note: '',
        is_public: false, // jamais public avant modération explicite
        public_summary: '',
      };

      const { data, error } = await supabase.from('launch_contributions').insert(row).select('id, created_at, status').single();
      if (error) throw error;

      return res.status(201).json({
        ok: true,
        id: data.id,
        created_at: data.created_at,
        status: data.status,
        message: kind === 'signalement'
          ? 'Signalement enregistré en privé. Il ne sera jamais publié et reste visible uniquement par l’équipe de modération.'
          : 'Merci ! Votre retour est enregistré en attente de modération. Rien n’est publié sans validation, et le compteur public est mis à jour depuis la base.',
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('launch API error:', err);
    return res.status(500).json({ error: err?.message || 'Erreur serveur lors du traitement.' });
  }
}
