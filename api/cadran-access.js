import supabase from './db-client.js';
import { setCors, handleOptions } from './_helpers.js';
import {
  getPreviewSecret,
  hasValidPreviewAccess,
  isTeamPreviewCodeValid,
  mintPreviewToken,
} from '../src/lib/previewAuth.js';
import { getBearerToken, verifySupabaseUser } from './_auth.js';

const fails = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILS = 10;

function ipKey(req) {
  const fwd = req.headers?.['x-forwarded-for'] || req.headers?.['X-Forwarded-For'];
  return String(fwd || 'local').split(',')[0].trim();
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (handleOptions(req, res)) return;

  try {
    if (req.method === 'GET') {
      const ok = await hasValidPreviewAccess(
        req.headers?.cookie || req.headers?.Cookie || '',
        req.headers?.authorization || req.headers?.Authorization || '',
        process.env,
      );
      if (!ok) return res.status(401).json({ ok: false, error: 'Accès de prévisualisation réservé à l’équipe.' });
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'DELETE') {
      res.setHeader('Set-Cookie', 'aime_cadran_preview=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax');
      return res.status(200).json({ ok: true, message: 'Prévisualisation verrouillée.' });
    }

    if (req.method === 'POST') {
      const key = ipKey(req);
      const now = Date.now();
      const rec = fails.get(key) || { n: 0, since: now };
      if (now - rec.since > WINDOW_MS) { rec.n = 0; rec.since = now; }
      if (rec.n >= MAX_FAILS) {
        return res.status(429).json({ error: 'Trop de tentatives. Patientez quelques minutes avant de réessayer.' });
      }

      const secret = getPreviewSecret(process.env);
      if (!secret) {
        return res.status(503).json({ error: 'Prévisualisation non configurée côté serveur (secret serveur absent). Accès fermé par sécurité.' });
      }

      const code = String(req.body?.code || '').trim();
      let allowed = await isTeamPreviewCodeValid(code, process.env);
      let via = 'team-code';

      if (!allowed) {
        // Aussi accepté : une session Supabase Auth appartenant à un administrateur de lancement.
        const user = await verifySupabaseUser(getBearerToken(req));
        if (user) {
          try {
            const { data: adm } = await supabase.from('launch_admin_users').select('user_id').eq('user_id', String(user.id)).maybeSingle();
            if (adm) { allowed = true; via = `admin:${user.email || user.id}`; }
          } catch {
            // Table absente -> refus
          }
        }
      }

      if (!allowed) {
        fails.set(key, { n: rec.n + 1, since: rec.since });
        const teamConfigured = Boolean(String(process.env.CADRAN_PREVIEW_TOKEN || '').trim() || String(process.env.ADMIN_API_TOKEN || '').trim());
        return res.status(403).json({
          error: teamConfigured
            ? 'Code de prévisualisation incorrect ou droits insuffisants.'
            : 'Aucun code d’équipe n’est encore configuré côté serveur (variable CADRAN_PREVIEW_TOKEN à définir par l’hébergeur).',
        });
      }

      fails.delete(key);
      const token = await mintPreviewToken(secret, 8 * 3600);
      const proto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase();
      const secure = proto === 'https' || req.headers?.['x-forwarded-ssl'] === 'on' ? '; Secure' : '';
      res.setHeader('Set-Cookie', `aime_cadran_preview=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=28800; SameSite=Lax${secure}`);
      void via;
      return res.status(200).json({ ok: true, expiresInSec: 28800, message: 'Accès accordé à l’équipe (valable 8 heures sur cet appareil).' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('cadran-access error:', err);
    return res.status(500).json({ error: err?.message || 'Erreur serveur contrôle d’accès.' });
  }
}
