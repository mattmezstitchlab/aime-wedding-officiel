#!/usr/bin/env node
// Vérification hors réseau des routes serveur (authentification OTP, profils, permissions et isolation, retours, suppression).
// Utilise le VRAI client @supabase/supabase-js et les VRAIS handlers api/*.js avec une couche HTTP PostgREST/GoTrue simulée.
// N’écrit jamais dans la base Supabase de production et ne remplace pas le test de réception réelle d’e-mails.

import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://mock-local-supabase.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-local-only';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-local-only';
process.env.ADMIN_API_TOKEN = 'local-admin-token-32chars-minimum-123';
process.env.PUBLIC_SITE_URL = 'https://lemondeaime.com';
process.env.FULLSTACK_PROJECT_REF = '';
process.env.FULLSTACK_RESTORE_API_URL = '';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const apiImport = async (name) => (await import(pathToFileURL(path.join(ROOT, 'api', name + '.js')).href)).default;

export function createMockWorld() {
  const users = {
    'tok-user-a': { id: '11111111-1111-4111-8111-111111111111', email: 'alice@example.fr', email_confirmed_at: '2026-12-31T09:00:00Z', confirmed_at: '2026-12-31T09:00:00Z', user_metadata: {} },
    'tok-user-b': { id: '22222222-2222-4222-8222-222222222222', email: 'bob@example.fr', email_confirmed_at: '2026-12-31T09:00:00Z', confirmed_at: '2026-12-31T09:00:00Z', user_metadata: {} },
  };
  const tables = {
    launch_settings: [{ key: 'public', features: { demo: true, signups: false, weddings: false, invitations: false, contributions: true, releases: true }, dates: { openLocal: '2027-01-01T00:00', phase2EndLocal: '2027-01-17T23:59', chapterLocal: '2027-01-18T13:13', timezone: 'Europe/Paris' }, signups_verified: false, phase_override: 'auto' }],
    auth_otp_attempts: [], user_profiles: [], user_activity_events: [], account_deletion_requests: [],
    wedding_members: [
      { id: 1, workspace_slug: 'mariage-camille-leo', user_id: 'user-seed', role: 'owner' },
    ],
    workspaces: [
      { slug: 'mariage-camille-leo', mode: 'wedding', name: 'Demo DB', subtitle: '', event_date: '2027-06-19', location: 'P', headcount: 120, budget_total: 28000, currency: 'EUR', profile: { is_demo: true } },
    ],
    budget_items: [{ id: 1, workspace_slug: 'mariage-camille-leo', category: 'Traiteur', label: 'Traiteur', planned: 7000, committed: 0, paid: 0, quantity: 120, unit_cost: 58 }],
    contacts: [], tasks: [], vendors: [], loan_scenarios: [], propagation_events: [], media: [], aime_messages: [],
    launch_contributions: [], launch_releases: [], launch_admin_users: [],
  };
  const authLog = { otpCalls: [], verifyCalls: [], deletedUsers: [], getUserTokens: [] };
  let idSeq = 500;
  let otpBehavior = 'ok';
  const verifyCodes = { '123456': 'tok-user-a', '654321': 'tok-user-b' };

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (urlInput, options = {}) => {
    const u = new URL(String(urlInput));
    const h = new Headers(options.headers || {});
    const method = (options.method || 'GET').toUpperCase();
    const accept = h.get('accept') || '';
    const prefer = h.get('prefer') || '';
    const bodyObj = options.body && method !== 'GET' && method !== 'HEAD' ? JSON.parse(options.body) : null;

    // GoTrue Auth endpoints
    if (u.pathname === '/auth/v1/otp') {
      authLog.otpCalls.push({ body: bodyObj, url: u.toString() });
      if (otpBehavior === 'smtp_fail') return new Response(JSON.stringify({ message: 'Error sending magic link email via SMTP' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
      if (otpBehavior === 'rate_limit') return new Response(JSON.stringify({ message: 'email rate limit exceeded' }), { status: 429, headers: { 'Content-Type': 'application/json' } });
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.pathname === '/auth/v1/verify' && method === 'POST') {
      authLog.verifyCalls.push(bodyObj);
      const code = String(bodyObj?.token || '');
      if (verifyCodes[code]) {
        const user = users[verifyCodes[code]];
        return new Response(JSON.stringify({
          access_token: Object.keys(users).find((k) => users[k] === user), refresh_token: 'rt-' + user.id, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user,
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ code: 'otp_expired', error_code: 'otp_expired', message: 'Token has expired or is invalid' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.pathname.startsWith('/auth/v1/admin/users/') && method === 'DELETE') {
      const uid = u.pathname.split('/').pop();
      authLog.deletedUsers.push(uid);
      for (const k of Object.keys(users)) { if (users[k].id === uid) delete users[k]; }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.pathname.startsWith('/auth/v1/user')) {
      const tok = (h.get('authorization') || '').replace('Bearer ', '');
      authLog.getUserTokens.push(tok);
      const found = users[tok];
      if (found) return new Response(JSON.stringify(found), { status: 200, headers: { 'Content-Type': 'application/json' } });
      return new Response(JSON.stringify({ message: 'invalid JWT' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.pathname === '/auth/v1/logout') return new Response(null, { status: 204 });

    if (u.pathname.startsWith('/storage/v1/object/')) return new Response('{"Key":"ok"}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (!u.pathname.startsWith('/rest/v1/')) return new Response('{}', { status: 404, headers: { 'Content-Type': 'application/json' } });
    const table = u.pathname.slice('/rest/v1/'.length);
    if (!tables[table]) return new Response(JSON.stringify({ code: 'PGRST205', message: 'no table ' + table }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    const rows = tables[table];

    const filters = [];
    for (const [k, v] of u.searchParams.entries()) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(k)) continue;
      const m = v.match(/^(\w+)\.(.+)$/);
      if (m) filters.push([k, m[1], m[2]]);
    }
    const match = (list) => list.filter((r) => filters.every(([col, op, val]) => {
      if (col.startsWith('profile->>')) return op === 'eq' ? String(r.profile?.[col.split('>>')[1]] ?? '') === val : true;
      const c = r[col];
      if (op === 'eq') return String(c) === String(val);
      if (op === 'neq') return String(c) !== String(val);
      if (op === 'gt') return Number(c) > Number(val);
      if (op === 'gte') return String(c) >= String(val);
      if (op === 'like') return String(c).includes(val.replace(/%/g, ''));
      return true;
    }));
    const respond = (list, status = 200) => {
      const total = match(rows).length;
      const isObj = accept.includes('application/vnd.pgrst.object');
      const cr = total > 0 ? `0-${total - 1}/${total}` : `*/${total}`;
      return new Response(method === 'HEAD' || bodyObj === null && prefer.includes('return=minimal') ? null : JSON.stringify(isObj ? (list[0] ?? null) : list), { status, headers: { 'Content-Type': isObj ? 'application/vnd.pgrst.object+json' : 'application/json', 'Content-Range': cr } });
    };

    if (method === 'GET' || method === 'HEAD') {
      let list = match(rows).map((r) => ({ ...r }));
      for (const ord of u.searchParams.getAll('order')) {
        const [c, d] = ord.split('.');
        list.sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : 1) * (d === 'desc' ? -1 : 1));
      }
      const lim = u.searchParams.get('limit');
      if (lim) list = list.slice(0, Number(lim));
      return respond(list);
    }
    if (method === 'POST') {
      const arr = Array.isArray(bodyObj) ? bodyObj : [bodyObj];
      const isUpsert = prefer.includes('resolution=');
      const created = arr.map((it) => {
        if (isUpsert) {
          const keys = (u.searchParams.get('on_conflict') || 'id').split(',');
          const ex = rows.find((r) => keys.every((k) => String(r[k]) === String(it[k])));
          if (ex) {
            if (prefer.includes('ignore-duplicates')) return ex;
            Object.assign(ex, it);
            return ex;
          }
        }
        const row = { ...it };
        if (row.id === undefined && table !== 'user_profiles' && table !== 'launch_settings') row.id = ++idSeq;
        if (!row.created_at) row.created_at = new Date().toISOString();
        if (!row.updated_at && (table === 'user_profiles' || table === 'account_deletion_requests')) row.updated_at = row.created_at;
        rows.push(row);
        return row;
      });
      if (prefer.includes('return=minimal')) return new Response(null, { status: 201 });
      return respond(created, 201);
    }
    if (method === 'PATCH') {
      const m = match(rows);
      m.forEach((r) => Object.assign(r, bodyObj));
      return respond(m, 200);
    }
    if (method === 'DELETE') {
      const m = match(rows);
      tables[table] = rows.filter((r) => !m.includes(r));
      return respond(m, 200);
    }
    return new Response('{}', { status: 405 });
  };

  return {
    tables, users, verifyCodes, authLog,
    setOtpBehavior: (v) => { otpBehavior = v; },
    restore: () => { globalThis.fetch = origFetch; },
  };
}

export async function callHandler(handler, method, { body, query, token, headers } = {}) {
  const hdrs = { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(headers || {}) };
  const res = { statusCode: 200, body: undefined, headers: {}, setHeader(k, v) { this.headers[k] = v; }, getHeader(k) { return this.headers[k]; }, status(c) { this.statusCode = c; return this; }, json(d) { this.body = d; return this; }, end() {} };
  await handler({ method, body: body || {}, query: query || {}, headers: hdrs }, res);
  return res;
}

async function runAll() {
  const [authOtp, prof, fb, launchApi] = await Promise.all([apiImport('auth-otp'), apiImport('personal-profile'), apiImport('feedback'), apiImport('launch')]);
  const world = createMockWorld();
  let pass = 0, fail = 0;
  const check = (cond, label) => {
    if (cond) { pass++; console.log('  [OK]', label); }
    else { fail++; console.log('  [FAIL]', label); }
  };

  // A. /api/auth-otp : email valide, honeypot, lock serveur création, rate-limit SQL, SMTP honnêteté, redirect allowlist
  let r = await callHandler(authOtp, 'POST', { body: { email: 'bot@exemple.fr', mode: 'login', website: 'http://spam' } });
  check(r.statusCode === 200 && world.authLog.otpCalls.length === 0, 'Honeypot rempli -> succès trompeur générique sans envoi e-mail (bot bloqué)');

  r = await callHandler(authOtp, 'POST', { body: { email: 'pas-un-email', mode: 'login' } });
  check(r.statusCode === 400, 'E-mail invalide refusé (400)');

  r = await callHandler(authOtp, 'POST', { body: { email: 'nouveau@exemple.fr', mode: 'signup' } });
  check(r.statusCode === 403 && r.body.code === 'SIGNUPS_LOCKED' && world.authLog.otpCalls.length === 0, 'Création de compte bloquée côté serveur tant que signups/signups_verified non validés (403 SIGNUPS_LOCKED)');

  r = await callHandler(authOtp, 'POST', { body: { email: 'alice@example.fr', mode: 'login' }, headers: { origin: 'https://domaine-pirate.example' } });
  check(r.statusCode === 200 && world.authLog.otpCalls.length === 1, 'Connexion sans mot de passe d’un compte existant (shouldCreateUser=false) demandée au vrai endpoint Supabase Auth');
  const otpBody = world.authLog.otpCalls[0].body;
  const redirParam = world.authLog.otpCalls[0].url.includes('redirect_to=') ? decodeURIComponent(world.authLog.otpCalls[0].url.split('redirect_to=')[1].split('&')[0]) : (otpBody?.redirect_to || otpBody?.email_redirect_to || '');
  check(otpBody?.create_user === false, 'Appel GoTrue /otp passe bien create_user=false en mode connexion');
  check(!redirParam.includes('domaine-pirate') && (redirParam.includes('lemondeaime.com/espace-personnel') || redirParam === ''), `URL de redirection strictement allowlistée malgré Origin pirate (${redirParam || 'header param'})`);

  // Cooldown 45 s sur renvoi rapide (SQL)
  r = await callHandler(authOtp, 'POST', { body: { email: 'alice@example.fr', mode: 'login' } });
  check(r.statusCode === 429 && r.body.retryAfterSeconds >= 1 && r.body.retryAfterSeconds <= 45 && world.authLog.otpCalls.length === 1, 'Renvoi limité contre les abus : 429 avec retryAfterSeconds (<45s) et aucun second appel SMTP (cooldown SQL persisté)');

  // Ouvrir temporairement signups+verified dans le mock pour tester mode signup autorisé + redirection
  world.tables.launch_settings[0].features.signups = true;
  world.tables.launch_settings[0].signups_verified = true;
  r = await callHandler(authOtp, 'POST', { body: { email: 'nouveau@exemple.fr', mode: 'signup' } });
  check(r.statusCode === 200 && world.authLog.otpCalls.length === 2 && world.authLog.otpCalls[1].body?.create_user === true, 'Mode création autorisé uniquement quand signups ET signups_verified serveur sont vrais (create_user=true)');
  world.tables.launch_settings[0].features.signups = false;
  world.tables.launch_settings[0].signups_verified = false;

  // Mode 'auto' pour UNE seule saisie d’adresse : crée uniquement si le serveur autorise signups+verified
  for (const r of world.tables.auth_otp_attempts) r.created_at = new Date(Date.now() - 5 * 60_000).toISOString();
  r = await callHandler(authOtp, 'POST', { body: { email: 'charles@example.fr', mode: 'auto' } });
  check(r.statusCode === 200 && world.authLog.otpCalls[world.authLog.otpCalls.length - 1].body?.create_user === false, 'Mode auto avec inscriptions fermées -> create_user=false côté serveur');
  world.tables.launch_settings[0].features.signups = true;
  world.tables.launch_settings[0].signups_verified = true;
  for (const r of world.tables.auth_otp_attempts) r.created_at = new Date(Date.now() - 5 * 60_000).toISOString();
  r = await callHandler(authOtp, 'POST', { body: { email: 'charles@example.fr', mode: 'auto' } });
  check(r.statusCode === 200 && world.authLog.otpCalls[world.authLog.otpCalls.length - 1].body?.create_user === true, 'Mode auto après validation admin serveur -> create_user=true activé sans changement de code');
  world.tables.launch_settings[0].features.signups = false;
  world.tables.launch_settings[0].signups_verified = false;

  // SMTP failure must NOT pretend email sent
  world.setOtpBehavior('smtp_fail');
  r = await callHandler(authOtp, 'POST', { body: { email: 'bob@example.fr', mode: 'login' } });
  check(r.statusCode === 502 && !r.body.ok, 'Échec SMTP réel remonté en 502 explicite — jamais présenté comme e-mail envoyé');
  world.setOtpBehavior('ok');

  // B. /api/personal-profile : auto-création profil (ouverture signups validée dans ce sous-test)
  world.tables.launch_settings[0].features.signups = true;
  world.tables.launch_settings[0].signups_verified = true;
  check((await callHandler(prof, 'GET')).statusCode === 401, 'Profil personnel refusé sans jeton Bearer (401)');
  check((await callHandler(prof, 'GET', { token: 'bad-token' })).statusCode === 401, 'Profil refusé avec jeton invalide (401)');

  r = await callHandler(prof, 'GET', { token: 'tok-user-a' });
  const slugA = r.body?.personalWorkspaceSlug;
  check(r.statusCode === 200 && Boolean(slugA) && r.body.user.emailVerified === true && Boolean(r.body.profile?.created_at), 'Premier accès : profil créé automatiquement, espace personnel créé (non-démo), e-mail vérifié et dates de création retournées');

  r = await callHandler(prof, 'PUT', { token: 'tok-user-a', body: { display_name: 'Alice Persistée', preferences: { theme: 'white' }, folders_state: { widgets: { budget: false } } } });
  check(r.statusCode === 200 && r.body.profile.display_name === 'Alice Persistée', 'Profil éditable et sauvegarde des préférences / dossiers côté serveur');

  r = await callHandler(prof, 'GET', { token: 'tok-user-a' });
  check(r.body.personalWorkspaceSlug === slugA && r.body.profile.display_name === 'Alice Persistée' && r.body.profile.folders_state.widgets.budget === false && Array.isArray(r.body.history) && r.body.history.length >= 1, 'Reconnexion suivante : mêmes espace, nom affiché, préférences et historique retrouvés depuis la persistance');

  // Isolation User B + tentative de forger user_id dans body
  r = await callHandler(prof, 'GET', { token: 'tok-user-b' });
  const slugB = r.body?.personalWorkspaceSlug;
  check(Boolean(slugB) && slugB !== slugA, 'Second compte obtient son propre espace personnel distinct (isolation inter-comptes)');
  await callHandler(prof, 'PUT', { token: 'tok-user-b', body: { user_id: '11111111-1111-4111-8111-111111111111', display_name: 'Bob Ne Doit Pas Ecraser Alice', preferences: { hacke: true } } });
  r = await callHandler(prof, 'GET', { token: 'tok-user-a' });
  check(r.body.profile.display_name === 'Alice Persistée' && r.body.profile.preferences.theme === 'white', 'Le user_id du jeton fait foi : B ne peut ni lire ni modifier le profil de A en forgeant user_id');

  // Démo DB jamais supprimée par un delete compte
  r = await callHandler(prof, 'POST', { token: 'tok-user-a', body: { action: 'delete_account', confirm: 'NON' } });
  check(r.statusCode === 400 && !world.authLog.deletedUsers.length, 'Suppression refusée sans mot de confirmation exact SUPPRIMER');

  r = await callHandler(prof, 'POST', { token: 'tok-user-a', body: { action: 'delete_account', confirm: 'SUPPRIMER' } });
  check(r.statusCode === 200 && r.body.deleted === true && world.authLog.deletedUsers.includes('11111111-1111-4111-8111-111111111111'), 'Suppression autonome confirmée : appel réel auth.admin.deleteUser sur le user_id du jeton uniquement');
  check(!world.tables.user_profiles.some((p) => p.user_id === '11111111-1111-4111-8111-111111111111') && !world.tables.workspaces.some((w) => w.slug === slugA), 'Données profil et espace personnel supprimés en base de test');
  check(world.tables.workspaces.some((w) => w.slug === 'mariage-camille-leo') && world.tables.user_profiles.some((p) => p.user_id === '22222222-2222-4222-8222-222222222222'), 'Espace démo partagé et données de l’autre utilisateur préservés intacts après suppression de A');

  // C. /api/feedback : confidentialité par défaut, dates et contexte, abus limités, admin only, demandes de suppression publiques
  const beforeFb = world.tables.launch_contributions.length;
  r = await callHandler(fb, 'POST', { body: { type: 'idee', surface: 'bureau', context_label: 'Budget — bureau personnel', message: 'Idée de filtrer les dépenses par mois.', contact_email: 'marie@exemple.fr' }, headers: { 'x-forwarded-for': '203.0.113.10' } });
  check(r.statusCode === 201 && world.tables.launch_contributions.length === beforeFb + 1 && r.body.id && r.body.createdAt, 'Retour (idée / bureau) enregistré en base avec date (created_at) et contexte et référence');
  const rowFb = world.tables.launch_contributions[world.tables.launch_contributions.length - 1];
  check(rowFb.consent_public === false && rowFb.is_public === false && rowFb.category === 'retour-idee', 'Confidentialité par défaut : retour privé (is_public=false, consent_public=false), contexte non publié');

  r = await callHandler(fb, 'POST', { body: { type: 'probleme', surface: 'cadran', context_label: 'Rosace /cadran', message: 'Le bouton central ne répondait pas chez moi.', contact_email: 'marc@exemple.fr' }, headers: { 'x-forwarded-for': '203.0.113.11' } });
  check(r.statusCode === 201 && world.tables.launch_contributions[world.tables.launch_contributions.length - 1].kind === 'signalement', 'Signalement de problème depuis /cadran enregistré comme signalement jamais publiable publiquement');

  r = await callHandler(launchApi, 'POST', { body: {
    kind: 'contribution', category: 'bureau', title: 'Ensemble · Animer un atelier',
    message: 'Je peux préparer les instruments.', contact_email: 'atelier@example.org', consent_public: false, website: '',
  } });
  const proposal = world.tables.launch_contributions.at(-1);
  check(r.statusCode === 201 && proposal.id === r.body.id && proposal.status === 'pending'
    && !proposal.consent_public && !proposal.is_public, 'Ensemble · proposition privée en attente dans le cockpit');
  r = await callHandler(launchApi, 'GET');
  check(r.statusCode === 200 && r.body.community.suggestions.every(s => s.id !== proposal.id)
    && !JSON.stringify(r.body).includes('atelier@example.org'), 'Ensemble · aucun message ni e-mail dans le retour public');
  check(r.statusCode === 200 && r.body.community.suggestions.every((s) => s.id !== rowFb.id), 'API publique /api/launch n’expose pas les nouveaux retours non modérés');

  r = await callHandler(fb, 'POST', { body: { type: 'remarque', surface: 'bureau', message: 'IBAN FR7612345123456789012345678' } });
  check(r.statusCode === 400, 'Coordonnées bancaires rejetées dans les remarques');

  r = await callHandler(fb, 'GET');
  check(r.statusCode === 401 || r.statusCode === 403, 'Consultation admin des demandes/refus sans authentification refusée');
  r = await callHandler(fb, 'GET', { token: 'local-admin-token-32chars-minimum-123' });
  check(r.statusCode === 200 && Array.isArray(r.body.feedbackSummary) && r.body.feedbackSummary.length >= 2, 'Administrateur autorisé peut lister le résumé des retours avec statut et confidentialité');

  // Public deletion request form + anti-abuse + admin processing
  for (let i = 1; i <= 3; i++) {
    r = await callHandler(fb, 'POST', { body: { action: 'deletion_request', email: 'supp@exemple.fr', reason: 'Demande de suppression' }, headers: { 'x-forwarded-for': '198.51.100.7' } });
    if (i < 3) check(r.statusCode === 201, `Demande publique de suppression ${i} acceptée (table non publique)`);
  }
  r = await callHandler(fb, 'POST', { body: { action: 'deletion_request', email: 'supp@exemple.fr' }, headers: { 'x-forwarded-for': '198.51.100.8' } });
  check(r.statusCode === 429, 'Demande de suppression répétée abusivement limitée (429 après 3/h par adresse)');
  const delRow = world.tables.account_deletion_requests.find((d) => d.email === 'supp@exemple.fr');
  r = await callHandler(fb, 'PUT', { token: 'local-admin-token-32chars-minimum-123', body: { id: delRow.id } });
  check(r.statusCode === 200 && r.body.item.status === 'processed', 'Admin autorisé peut marquer la demande de suppression traitée');

  // D. Verrou anti-contournement direct Supabase Auth : un jeton obtenu directement auprès de Supabase Auth
  // (sans passer par /api/auth-otp) ne peut PAS créer de profil ni d’espace si signups serveur est fermé.
  world.tables.launch_settings[0].features.signups = false;
  world.tables.launch_settings[0].signups_verified = false;
  const directUuid = '33333333-3333-4333-8333-333333333333';
  world.users['tok-direct-auth'] = { id: directUuid, email: 'direct-auth@example.fr', email_confirmed_at: new Date().toISOString(), confirmed_at: new Date().toISOString(), user_metadata: {} };
  const profBeforeDirect = world.tables.user_profiles.length;
  r = await callHandler(prof, 'GET', { token: 'tok-direct-auth' });
  check(r.statusCode === 403 && r.body.code === 'SIGNUPS_LOCKED' && world.tables.user_profiles.length === profBeforeDirect, 'Jeton Supabase Auth direct non approuvé : création profil/espace refusée 403 SIGNUPS_LOCKED tant que signups=false');
  r = await callHandler(prof, 'PUT', { token: 'tok-direct-auth', body: { display_name: 'Tentative contournement' } });
  check(r.statusCode === 403 && r.body.code === 'SIGNUPS_LOCKED' && world.tables.user_profiles.length === profBeforeDirect, 'Même contournement en PUT refusé 403 (aucune ligne créée)');
  // Compte invité (membre ajouté manuellement à un mariage par l’admin) reste autorisé malgré inscriptions publiques fermées
  world.tables.wedding_members.push({ id: 999, workspace_slug: 'mariage-camille-leo', user_id: directUuid, role: 'viewer' });
  r = await callHandler(prof, 'GET', { token: 'tok-direct-auth' });
  check(r.statusCode === 200 && world.tables.user_profiles.length === profBeforeDirect + 1, 'Utilisateur invité préexistant (membre connu) autorisé même pendant le verrou de création');
  // Un membre invité peut aussi supprimer son propre compte pendant le verrou
  r = await callHandler(prof, 'POST', { token: 'tok-direct-auth', body: { action: 'delete_account', confirm: 'SUPPRIMER' } });
  check(r.statusCode === 200 && r.body.deleted === true, 'Utilisateur authentifié peut toujours supprimer son compte pendant le verrou');

  world.restore();

  // Cloudflare Pages : les liens directs et retours Magic Link gardent leur URL.
  const { onRequest } = await import('../functions/_middleware.js');
  const appPaths = ['/bureau', '/admin', '/connexion', '/espace-personnel?next=/cadran',
    '/cadran', '/cadran/', '/conditions', '/confidentialite', '/disponibilites',
    '/ensemble', '/ensemble/', '/causalite', '/causalite/', '/budget', '/budget/', '/accessibilite', '/accessibilite/', '/participer', '/participer/',
    '/mariage', '/famille', '/association', '/entreprise', '/architecture', '/memoire', '/intelligence'];
  for (const route of appPaths) {
    let fetchedPath = '';
    const res = await onRequest({
      request: new Request('https://aime-launch.pages.dev' + route),
      env: { ASSETS: { fetch: async req => {
        fetchedPath = new URL(req.url).pathname;
        return new Response('<html>shell</html>', { headers: { 'Content-Type': 'text/html' } });
      } } },
      next: () => { throw new Error('Route SPA mal routée'); },
    });
    check(res.status === 200 && !res.headers.get('Location') && fetchedPath === '/'
        && await res.text() === '<html>shell</html>', 'Route SPA directe conservée : ' + route);
    if (/^\/(admin|connexion|espace-personnel|cadran)/.test(route)) {
      check(res.headers.get('Cache-Control') === 'private, no-store', 'Cache privé : ' + route);
    }
  }
  for (const [route, method] of [['/api/auth-otp', 'POST'], ['/api/personal-profile', 'GET'],
    ['/videos/hero-1.mp4', 'GET'], ['/assets/index.js', 'GET'], ['/', 'GET'], ['/admin', 'POST']]) {
    const res = await onRequest({
      request: new Request('https://aime-launch.pages.dev' + route, { method }),
      env: { ASSETS: { fetch: () => { throw new Error('Interception incorrecte'); } } },
      next: () => new Response('next'),
    });
    check(await res.text() === 'next', 'Route API/asset inchangée : ' + method + ' ' + route);
  }
  console.log(`\nBILAN SERVEUR SÉCURITÉ (scripts/verify-server-security.mjs): ${pass} VALIDÉ local | ${fail} échecs`);
  if (fail > 0) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runAll();
}
