// Authentification de prévisualisation d’équipe basée sur Web Crypto (Node 20+, Vercel Edge, Cloudflare Workers).
// Aucun secret de repli codé en dur : sans secret serveur configuré, l’accès est refusé (fail-closed).

const enc = new TextEncoder();
const dec = new TextDecoder();

function bytesToB64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function b64UrlToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export function getPreviewSecret(envLike = {}) {
  return String(envLike.CADRAN_SIGNING_SECRET || envLike.SUPABASE_SERVICE_ROLE_KEY || envLike.ADMIN_API_TOKEN || '').trim();
}

export function getCookieValue(cookieHeader, name) {
  if (!cookieHeader) return '';
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      try { return decodeURIComponent(part.slice(idx + 1).trim()); } catch { return part.slice(idx + 1).trim(); }
    }
  }
  return '';
}

export async function mintPreviewToken(secret, ttlSeconds = 28800, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret) throw new Error('Secret serveur de prévisualisation non configuré.');
  const payload = bytesToB64Url(enc.encode(`${nowSec}.${Math.floor(nowSec) + ttlSeconds}`));
  const key = await hmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(payload)));
  return `${payload}.${bytesToB64Url(sig)}`;
}

export async function verifyPreviewToken(secret, token, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret || !token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  let decoded = '';
  try { decoded = dec.decode(b64UrlToBytes(parts[0])); } catch { return false; }
  const m = decoded.match(/^(\d+)\.(\d+)$/);
  if (!m) return false;
  if (Number(m[2]) <= nowSec) return false; // expiré
  try {
    const key = await hmacKey(secret);
    return await crypto.subtle.verify('HMAC', key, b64UrlToBytes(parts[1]), enc.encode(parts[0]));
  } catch {
    return false;
  }
}

async function safeStringEqual(a, b) {
  if (!a || !b) return false;
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(String(a))),
    crypto.subtle.digest('SHA-256', enc.encode(String(b))),
  ]);
  const ua = new Uint8Array(ha);
  const ub = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) diff |= ua[i] ^ ub[i];
  return diff === 0 && String(a).length === String(b).length;
}

export async function isTeamPreviewCodeValid(code, envLike = {}) {
  const clean = String(code || '').trim();
  if (clean.length < 6) return false;
  const teamCode = String(envLike.CADRAN_PREVIEW_TOKEN || '').trim();
  if (teamCode.length >= 6 && (await safeStringEqual(clean, teamCode))) return true;
  const adminToken = String(envLike.ADMIN_API_TOKEN || '').trim();
  if (adminToken.length >= 16 && (await safeStringEqual(clean, adminToken))) return true;
  return false;
}

export async function hasValidPreviewAccess(cookieHeader, authHeader, envLike = {}) {
  const secret = getPreviewSecret(envLike);
  if (!secret) return false;
  let token = getCookieValue(cookieHeader, 'aime_cadran_preview');
  if (!token && authHeader && String(authHeader).startsWith('Bearer ')) token = String(authHeader).slice(7).trim();
  return verifyPreviewToken(secret, token);
}

export function previewGateHtml() {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Prévisualisation réservée — AIME®</title>
<style>
  @font-face{font-family:'Outfit';src:url('/fonts/outfit-latin.woff2') format('woff2');font-weight:100 900;font-display:swap}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fff;color:#1d1d1f;font-family:'Outfit',sans-serif;padding:24px;box-sizing:border-box}
  main{max-width:420px;width:100%;background:#f5f5f7;border-radius:28px;padding:32px;box-sizing:border-box}
  .pill{display:inline-block;background:#fff;color:#0071e3;font-size:12px;font-weight:600;padding:5px 12px;border-radius:999px}
  h1{font-size:26px;letter-spacing:-0.02em;margin:16px 0 10px}
  p{font-size:14px;line-height:1.5;color:#6e6e73;margin:0 0 20px}
  label{display:block;font-size:12px;font-weight:600;margin-bottom:6px}
  input{width:100%;box-sizing:border-box;border:1px solid rgba(0,0,0,.12);border-radius:14px;padding:12px 14px;font-size:15px;background:#fff}
  button{margin-top:14px;width:100%;border:0;border-radius:999px;background:#0071e3;color:#fff;font-size:15px;font-weight:600;padding:12px;cursor:pointer}
  a{display:inline-block;margin-top:14px;font-size:13px;color:#0071e3;text-decoration:none}
  #err{color:#b91c1c;font-size:13px;margin-top:12px;min-height:18px}
</style>
</head>
<body>
<main>
  <span class="pill">Accès équipe uniquement</span>
  <h1>Prévisualisation du cadran AIME®</h1>
  <p>Cette expérience est isolée du bureau public. Elle n’est pas publiée et reste réservée à la validation de l’équipe. Saisissez le code de prévisualisation serveur.</p>
  <form id="f">
    <label for="c">Code de prévisualisation</label>
    <input id="c" type="password" autocomplete="off" required />
    <button type="submit" id="b">Ouvrir l’aperçu réservé</button>
    <div id="err" role="alert"></div>
  </form>
  <a href="/">Retour au site public AIME® Wedding</a>
</main>
<script>
document.getElementById('f').addEventListener('submit', async function(e){
  e.preventDefault();
  var b = document.getElementById('b'), err = document.getElementById('err');
  err.textContent = ''; b.disabled = true;
  try {
    var r = await fetch('/api/cadran-access', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: document.getElementById('c').value }) });
    var j = await r.json().catch(function(){ return {}; });
    if (r.ok) { window.location.reload(); return; }
    err.textContent = j.error || ('Accès refusé (HTTP ' + r.status + ')');
  } catch (ex) {
    err.textContent = 'Serveur de contrôle injoignable. Aucun accès accordé.';
  }
  b.disabled = false;
});
</script>
</body>
</html>`;
}
