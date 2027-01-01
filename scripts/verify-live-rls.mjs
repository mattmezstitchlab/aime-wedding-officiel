#!/usr/bin/env node
// Vérification RÉSEAU RÉEL de la protection PostgREST de la base Supabase cible (aucune modification laissée en base).
// Usage (sur une machine connectée à Internet, après exécution SQL 005) :
//   NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... node scripts/verify-live-rls.mjs
// ou simplement `node scripts/verify-live-rls.mjs` s’ils sont dans .env / variables d’environnement.
// Teste des INSERT sondes par clé publique anon : exige 401 ou 403 (permission denied / RLS). Si par exception un INSERT
// passait (201), il est immédiatement signalé comme ÉCHEC CRITIQUE avec sa ligne d’identifiant pour nettoyage.

import fs from 'node:fs';

function loadDotEnv() {
  try {
    const raw = fs.readFileSync('.env', 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
    }
  } catch { /* .env absent */ }
}
loadDotEnv();

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
if (!url || !anon) {
  console.error('URL Supabase ou clé publique anon absente (renseigner NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY).');
  process.exit(2);
}

const headers = { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' };
const tables = ['user_profiles', 'user_activity_events', 'auth_otp_attempts', 'account_deletion_requests', 'wedding_members', 'workspaces', 'contacts', 'budget_items', 'tasks'];
let failures = 0;

const probeBodies = {
  user_profiles: { user_id: '00000000-0000-0000-0000-000000000099', email: 'probe-rls@invalid' },
  user_activity_events: { user_id: '00000000-0000-0000-0000-000000000099', detail: 'probe' },
  auth_otp_attempts: { email_hash: 'probe-rls', ip_hash: 'probe-rls' },
  account_deletion_requests: { email: 'probe-rls@invalid' },
  wedding_members: { workspace_slug: 'probe-inexistant-rls', user_id: '00000000-0000-0000-0000-000000000099', role: 'viewer' },
  workspaces: { slug: 'probe-inexistant-rls', mode: 'wedding', name: 'probe' },
  contacts: { workspace_slug: 'probe-inexistant-rls', name: 'probe-rls' },
  budget_items: { workspace_slug: 'probe-inexistant-rls', label: 'probe-rls' },
  tasks: { workspace_slug: 'probe-inexistant-rls', title: 'probe-rls' },
};

for (const t of tables) {
  // 1. Lecture directe avec clé anon uniquement : doit être bloquée (401/403) ou renvoyer [] (aucune fuite de ligne)
  const g = await fetch(`${url}/rest/v1/${t}?select=*&limit=5`, { headers });
  const gBody = await g.text();
  let gRows = null;
  try { gRows = JSON.parse(gBody); } catch {}
  const readOk = g.status === 401 || g.status === 403 || (g.status === 200 && Array.isArray(gRows) && gRows.length === 0);

  // 2. INSERT direct par clé publique : DOIT être refusé en 401/403 (sinon la RLS n’est pas active !)
  const p = await fetch(`${url}/rest/v1/${t}`, { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(probeBodies[t]) });
  const writeBlocked = p.status === 401 || p.status === 403;
  if (!readOk || !writeBlocked) failures++;
  console.log(`${t.padEnd(26)} lecture=${g.status} ${readOk ? 'OK' : 'ÉCHEC'} | insert=${p.status} ${writeBlocked ? 'BLOQUÉ OK' : 'ÉCHEC CRITIQUE (RLS INACTIVE / PRIVILÈGE ACCORDÉ)'}`);
  if (p.status === 201 || p.status === 200 || p.status === 204) {
    console.error(`   ALERTE : une ligne sonde a pu être insérée dans ${t} — nettoyage automatique immédiat de la sonde puis suppression par le script.`);
    // Nettoyage automatique de la sonde uniquement (jamais de ligne préexistante : filtre sur les valeurs uniques de la sonde)
    const body = probeBodies[t];

    const keyCol = t === 'user_profiles' ? 'user_id' : t === 'account_deletion_requests' ? 'email' : t === 'auth_otp_attempts' ? 'email_hash' : t === 'workspaces' ? 'slug' : t === 'contacts' || t === 'budget_items' ? 'label' : t === 'tasks' ? 'title' : null;
    let qs = 'detail=eq.probe';
    if (t === 'contacts') qs = 'name=eq.' + encodeURIComponent(body.name);
    else if (keyCol && body[keyCol] !== undefined) qs = keyCol + '=eq.' + encodeURIComponent(body[keyCol]);
    try {
      const d = await fetch(`${url}/rest/v1/${t}?${qs}`, { method: 'DELETE', headers });
      console.log(`   Nettoyage de la sonde dans ${t} : HTTP ${d.status}`);
    } catch (e) { console.error('   Nettoyage automatique échoué :', e.message); }
  }
}

// Vérifier aussi la configuration Auth publique (disable_signup doit être true pendant le verrou)
try {
  const s = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anon } });
  const j = await s.json();
  console.log(`Auth settings publics : email=${j.external?.email}, disable_signup=${j.disable_signup} (recommandé true pendant le verrou), mailer_autoconfirm=${j.mailer_autoconfirm} (recommandé false pour vérifier les e-mails)`);
  if (j.disable_signup !== true) {
    console.log('NOTE : disable_signup=false au niveau Supabase Auth — le verrou applicatif serveur (/api/personal-profile) bloque la création de profil/espace, mais activez aussi « Allow new users to sign up » = OFF dans Supabase Dashboard → Authentication → Sign In / Providers pour verrouiller /auth/v1/signup direct.');
  }
} catch (e) {
  console.log('Lecture /auth/v1/settings non disponible :', e.message);
}

console.log(failures === 0 ? '\nRÉSULTAT RLS LIVE : VALIDE (toutes les lectures/écritures directes anon sont bloquées ou vides)' : `\nRÉSULTAT RLS LIVE : ÉCHEC (${failures} table(s) exposée(s))`);
process.exit(failures === 0 ? 0 : 1);
