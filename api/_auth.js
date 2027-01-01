import crypto from 'node:crypto';
import supabase from './db-client.js';

const attempts = new Map();
const WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILS = 20;

function clientKey(req) {
  const fwd = req.headers?.['x-forwarded-for'] || req.headers?.['X-Forwarded-For'];
  return String(fwd || 'local').split(',')[0].trim() || 'local';
}

export function getBearerToken(req) {
  const raw = req.headers?.authorization || req.headers?.Authorization || '';
  if (!raw || !String(raw).startsWith('Bearer ')) return '';
  return String(raw).slice(7).trim();
}

export function isAdminTokenConfigured() {
  const t = String(process.env.ADMIN_API_TOKEN || '');
  return t.trim().length >= 16;
}

export function isAdminTokenValid(token) {
  const expected = String(process.env.ADMIN_API_TOKEN || '').trim();
  if (expected.length < 16 || !token) return false;
  const a = Buffer.from(String(token));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function verifySupabaseUser(token) {
  if (!token) return null;
  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) return null;
    return data.user;
  } catch {
    return null;
  }
}

export async function getRequestIdentity(req) {
  if (req.__aimeIdentity !== undefined) return req.__aimeIdentity;
  const token = getBearerToken(req);
  if (!token) {
    req.__aimeIdentity = null;
    return null;
  }
  if (isAdminTokenValid(token)) {
    req.__aimeIdentity = { kind: 'admin-token', label: 'admin-token' };
    return req.__aimeIdentity;
  }
  const user = await verifySupabaseUser(token);
  if (user) {
    req.__aimeIdentity = { kind: 'user', user, label: user.email || user.id };
    return req.__aimeIdentity;
  }
  req.__aimeIdentity = null;
  return null;
}

export async function requireAdmin(req, res) {
  const key = clientKey(req);
  const now = Date.now();
  const rec = attempts.get(key) || { fails: 0, since: now };
  if (now - rec.since > WINDOW_MS) {
    rec.fails = 0;
    rec.since = now;
  }
  if (rec.fails >= MAX_FAILS) {
    res.status(429).json({ error: 'Trop de tentatives d’accès administrateur. Patientez quelques minutes.' });
    return null;
  }

  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return null;
  }

  if (isAdminTokenValid(token)) {
    attempts.delete(key);
    return { kind: 'admin-token', label: 'admin-token', by: 'jeton serveur' };
  }

  // Session Supabase Auth vérifiée côté serveur + liste blanche launch_admin_users.
  const user = await verifySupabaseUser(token);
  if (user?.email_confirmed_at && user.email) {
    try {
      const { data: row, error } = await supabase
        .from('launch_admin_users')
        .select('user_id, role, email')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!error && row?.role === 'admin' && (!row.email || row.email.toLowerCase() === user.email.toLowerCase())) {
        attempts.delete(key);
        return { kind: 'user', userId: user.id, label: user.email || user.id, by: user.email || user.id };
      }
    } catch {
      // Table absente : refus ci-dessous
    }
  }

  attempts.set(key, { fails: rec.fails + 1, since: rec.since });
  res.status(403).json({ error: 'Accès refusé : jeton administrateur invalide ou compte non autorisé.' });
  return null;
}
