#!/usr/bin/env node
// Vérifications de sécurité exécutables APRÈS déploiement sur un environnement de PRÉPRODUCTION.
// Ne lit et n’affiche aucune clé secrète. Par défaut : uniquement des requêtes de lecture (non destructif).
// Usage : BASE_URL=https://staging.example.com SUPABASE_URL=https://xxx.supabase.co SUPABASE_ANON_KEY=... node scripts/verify-supabase-security.mjs

const base = (process.env.BASE_URL || '').replace(/\/+$/, '');
const supaUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const anonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

if (!base || !supaUrl || !anonKey) {
  console.error('Variables requises : BASE_URL, SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL), SUPABASE_ANON_KEY.');
  process.exit(2);
}

let failures = 0;
const check = (ok, label, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} — ${label}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures++;
};

const launchRes = await fetch(`${base}/api/launch`, { cache: 'no-store' });
const launch = await launchRes.json().catch(() => null);
check(launchRes.ok && launch && typeof launch === 'object', 'GET /api/launch renvoie un JSON valide', `HTTP ${launchRes.status}`);
if (launch?.community) {
  const raw = JSON.stringify(launch.community);
  check(!raw.includes('contact_email') && !raw.includes('admin_note') && !raw.includes('"message"'), 'API publique ne renvoie ni e-mail, ni message brut, ni note admin');
  check(Number.isInteger(Number(launch.community.totalContributions)) && Number(launch.community.totalContributions) >= 0, 'Compteur public est un entier issu du serveur');
}

const adminRes = await fetch(`${base}/api/launch-admin`, { cache: 'no-store' });
const personalRes = await fetch(`${base}/api/personal-workspaces`, { cache: 'no-store' });
check(personalRes.status === 401, 'GET /api/personal-workspaces sans session utilisateur renvoie 401', `HTTP ${personalRes.status}`);
check(adminRes.status === 401 || adminRes.status === 403, 'GET /api/launch-admin sans jeton est refusé', `HTTP ${adminRes.status}`);

// Accès direct PostgREST avec la clé publique sur la table privée des contributions :
const direct = await fetch(`${supaUrl}/rest/v1/launch_contributions?select=*`, {
  headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
});
const directBody = await direct.text();
let leaked = false;
try {
  const parsed = JSON.parse(directBody);
  if (Array.isArray(parsed) && parsed.some((r) => r && (r.contact_email || r.message))) leaked = true;
} catch {
  // Corps non JSON (erreur)
}
check(direct.status === 401 || direct.status === 403 || !leaked, 'Accès direct PostgREST par clé publique ne fuite aucune contribution privée', `HTTP ${direct.status}`);

check(failures === 0, 'Bilan global vérifications sécurité préproduction');
process.exit(failures ? 1 : 0);
