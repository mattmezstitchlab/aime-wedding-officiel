import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import supabase from './db-client.js';
import { setCors, handleOptions } from './_helpers.js';
import { getServerLaunchState } from './_launchServer.js';

// Limitation supplémentaire en mémoire par instance (filet de sécurité en plus du compteur SQL).
const memHits = new Map();

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function getClientIp(req) {
  const fwd = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(req.headers?.['x-real-ip'] || 'local');
}

const GENERIC_OK_MESSAGE = 'Si cette adresse peut se connecter, un lien magique et un code à 6 chiffres viennent d’être envoyés. Vérifiez votre boîte de réception ainsi que le dossier indésirables (spam).';

function cleanRedirectBase(req) {
  const primary = (process.env.PUBLIC_SITE_URL || process.env.SITE_URL || 'https://lemondeaime.com').replace(/\/+$/, '');
  const allowed = new Set([
    primary,
    'https://lemondeaime.com',
    'https://www.lemondeaime.com',
    'https://cadran.lemondeaime.com',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ]);
  const origin = String(req.headers?.origin || '').replace(/\/+$/, '');
  if (allowed.has(origin)) return origin;
  return primary || 'https://lemondeaime.com';
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' });

  const b = req.body || {};
  // Piège anti-robots invisible : un bot qui remplit le champ caché reçoit un succès générique sans envoi d’e-mail.
  if (b.website && String(b.website).trim()) {
    return res.status(200).json({ ok: true, cooldownSeconds: 45, message: GENERIC_OK_MESSAGE });
  }

  const email = String(b.email || '').trim().toLowerCase();
  const modeParam = b.mode === 'signup' ? 'signup' : b.mode === 'login' ? 'login' : 'auto';
  const { settings: launchSettings, state: launchState } = await getServerLaunchState();
  const serverCanCreate = Boolean(launchState.features.signups && launchSettings.signups_verified);
  if (!email || email.length > 254 || !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(email)) {
    return res.status(400).json({ error: 'Adresse e-mail invalide. Saisissez une adresse e-mail complète.' });
  }

  // Verrou serveur strict : aucune création de nouveau compte sans validation serveur des e-mails.
  if (modeParam === 'signup') {
    if (!serverCanCreate) {
      return res.status(403).json({
        error: 'Création de nouveau compte fermée : l’envoi et la réception réels des e-mails doivent être validés par l’administration avant ouverture.',
        code: 'SIGNUPS_LOCKED',
      });
    }
  }

  const emailHash = sha256(email);
  const ipHash = sha256(getClientIp(req));
  const now = Date.now();

  // Contrôle anti-abus (base de données + repli local borné).
  try {
    const since15m = new Date(now - 15 * 60_000).toISOString();
    const since1h = new Date(now - 60 * 60_000).toISOString();
    const { count: emailCount, error: cErr } = await supabase
      .from('auth_otp_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('email_hash', emailHash)
      .gte('created_at', since15m);
    if (cErr) throw cErr;

    if ((emailCount || 0) >= 5) {
      return res.status(429).json({ error: 'Trop de codes demandés pour cette adresse. Patientez 15 minutes avant un nouvel envoi.', retryAfterSeconds: 900 });
    }

    const { data: lastRows, error: lErr } = await supabase
      .from('auth_otp_attempts')
      .select('created_at')
      .eq('email_hash', emailHash)
      .order('created_at', { ascending: false })
      .limit(1);
    if (lErr) throw lErr;
    if (Array.isArray(lastRows) && lastRows.length > 0) {
      const elapsedSec = (now - Date.parse(lastRows[0].created_at)) / 1000;
      if (elapsedSec < 45) {
        const retryAfter = Math.max(5, Math.ceil(45 - elapsedSec));
        return res.status(429).json({ error: `Un e-mail vient d’être envoyé. Patientez ${retryAfter} secondes avant de demander un nouvel envoi.`, retryAfterSeconds: retryAfter });
      }
    }

    const { count: ipCount, error: ipErr } = await supabase
      .from('auth_otp_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .gte('created_at', since1h);
    if (!ipErr && (ipCount || 0) >= 30) {
      return res.status(429).json({ error: 'Trop de demandes depuis cette connexion. Réessayez dans une heure.', retryAfterSeconds: 3600 });
    }

    await supabase.from('auth_otp_attempts').insert({ email_hash: emailHash, ip_hash: ipHash });
  } catch (rateErr) {
    // Repli en mémoire si la table de comptage est momentanément indisponible : jamais d’envoi sans aucune limite.
    const arr = (memHits.get(emailHash) || []).filter((t) => now - t < 15 * 60_000);
    if (arr.length >= 5 || (arr.length && now - arr[arr.length - 1] < 45_000)) {
      return res.status(429).json({ error: 'Veuillez patienter avant un nouvel envoi de code.', retryAfterSeconds: 45 });
    }
    arr.push(now);
    memHits.set(emailHash, arr);
    if (!rateErr) console.warn('auth_otp_attempts insert warning');
  }

  const anonUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!anonUrl || !anonKey) {
    return res.status(503).json({ error: 'Service d’authentification non configuré sur le serveur (URL ou clé publique Supabase manquante).' });
  }

  const authClient = createClient(anonUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const emailRedirectTo = `${cleanRedirectBase(req)}/espace-personnel`;

  try {
    const { error } = await authClient.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: modeParam === 'auto' ? serverCanCreate : modeParam === 'signup', emailRedirectTo },
    });

    if (error) {
      const msg = String(error.message || '');
      if (error.status === 429 || /rate limit|too many/i.test(msg)) {
        return res.status(429).json({ error: 'Le service d’envoi limite le nombre d’e-mails (quota ou fréquence). Patientez quelques minutes avant un nouvel envoi.', retryAfterSeconds: 120 });
      }
      if (/signups not allowed|otp_disabled|email logins are disabled|signup is disabled|provider is not enabled/i.test(msg)) {
        return res.status(503).json({
          error: 'Connexion sans mot de passe désactivée dans Supabase Auth : activez « Email OTP » / « Magic Link » dans Supabase → Authentication → Providers → Email et configurez le SMTP.',
          code: 'OTP_PROVIDER_DISABLED',
        });
      }
      // Échec SMTP réel : on ne prétend jamais qu’un e-mail a été envoyé s’il a échoué.
      return res.status(502).json({ error: 'Échec de l’envoi de l’e-mail par le service SMTP configuré dans Supabase Auth. Vérifiez les paramètres SMTP et le domaine d’expédition.' });
    }

    return res.status(200).json({ ok: true, cooldownSeconds: 45, expiresHintMinutes: 10, message: GENERIC_OK_MESSAGE });
  } catch (err) {
    return res.status(502).json({ error: 'Le service d’authentification est injoignable (réseau ou Supabase Auth indisponible). Réessayez dans un instant.' });
  }
}
