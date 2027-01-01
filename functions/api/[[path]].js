// Adaptateur Cloudflare Pages Functions vers les handlers (req, res) de api/*.js.
// Couvre les 18 routes publiques de api/*.js (vérifié par script). Les modules internes (_*.js, db-client.js, db-wake.js) ne sont jamais routés.
const LOADERS = {
  'aime': () => import('../../api/aime.js'),
  'auth-otp': () => import('../../api/auth-otp.js'),
  'budget-items': () => import('../../api/budget-items.js'),
  'cadran-access': () => import('../../api/cadran-access.js'),
  'contacts': () => import('../../api/contacts.js'),
  'feedback': () => import('../../api/feedback.js'),
  'hero-videos-status': () => import('../../api/hero-videos-status.js'),
  'launch': () => import('../../api/launch.js'),
  'launch-admin': () => import('../../api/launch-admin.js'),
  'loan-scenarios': () => import('../../api/loan-scenarios.js'),
  'media': () => import('../../api/media.js'),
  'personal-profile': () => import('../../api/personal-profile.js'),
  'personal-workspaces': () => import('../../api/personal-workspaces.js'),
  'tasks': () => import('../../api/tasks.js'),
  'upload': () => import('../../api/upload.js'),
  'vendors': () => import('../../api/vendors.js'),
  'workspace': () => import('../../api/workspace.js'),
  'workspaces': () => import('../../api/workspaces.js'),
};

const ENV_KEYS = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'ADMIN_API_TOKEN',
  'PUBLIC_SITE_URL',
  'SITE_URL',
  'VITE_PUBLIC_SITE_URL',
  'CADRAN_PREVIEW_TOKEN',
  'FULLSTACK_PROJECT_REF',
  'FULLSTACK_RESTORE_API_URL',
];

function hydrateEnv(env = {}) {
  if (typeof globalThis.process === 'undefined') globalThis.process = { env: {} };
  if (!globalThis.process.env) globalThis.process.env = {};
  for (const k of ENV_KEYS) {
    if (env[k] !== undefined && env[k] !== null) {
      globalThis.process.env[k] = String(env[k]);
    }
  }
  // Alias courants pour compatibilité avec api/db-client.js et api/auth-otp.js
  if (!globalThis.process.env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_URL) globalThis.process.env.NEXT_PUBLIC_SUPABASE_URL = String(env.SUPABASE_URL);
  if (!globalThis.process.env.NEXT_PUBLIC_SUPABASE_URL && env.VITE_SUPABASE_URL) globalThis.process.env.NEXT_PUBLIC_SUPABASE_URL = String(env.VITE_SUPABASE_URL);
  if (!globalThis.process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && env.SUPABASE_ANON_KEY) globalThis.process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = String(env.SUPABASE_ANON_KEY);
  if (!globalThis.process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && env.VITE_SUPABASE_ANON_KEY) globalThis.process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = String(env.VITE_SUPABASE_ANON_KEY);
}

function makeResShim(resolveOnce, state) {
  const headers = {};
  const finish = (statusCode, bodyObjOrText, isJson) => {
    if (state.settled) return;
    state.settled = true;
    const outHeaders = new Headers();
    for (const [k, v] of Object.entries(headers)) {
      if (Array.isArray(v)) v.forEach((val) => outHeaders.append(k, String(val)));
      else outHeaders.set(k, String(v));
    }
    let body = bodyObjOrText;
    if (isJson) {
      body = JSON.stringify(bodyObjOrText);
      if (!outHeaders.has('Content-Type')) outHeaders.set('Content-Type', 'application/json; charset=utf-8');
    }
    if (!outHeaders.has('Access-Control-Allow-Origin')) outHeaders.set('Access-Control-Allow-Origin', '*');
    if (!outHeaders.has('Cache-Control')) outHeaders.set('Cache-Control', 'no-store');
    resolveOnce(new Response(body === undefined || body === null ? null : body, { status: statusCode || 200, headers: outHeaders }));
  };
  const shim = {
    statusCode: 200,
    setHeader(k, v) {
      if (String(k).toLowerCase() === 'set-cookie' && headers['Set-Cookie']) {
        headers['Set-Cookie'] = Array.isArray(headers['Set-Cookie']) ? [...headers['Set-Cookie'], v] : [headers['Set-Cookie'], v];
      } else {
        headers[String(k)] = v;
      }
      return shim;
    },
    getHeader(k) { return headers[String(k)]; },
    removeHeader(k) { delete headers[String(k)]; return shim; },
    status(code) { shim.statusCode = code; return shim; },
    json(data) { finish(shim.statusCode || 200, data, true); return shim; },
    send(data) { finish(shim.statusCode || 200, data, typeof data !== 'string'); return shim; },
    end(data) { finish(shim.statusCode || 200, data ?? null, typeof data === 'object' && data !== null); return shim; },
  };
  return shim;
}

export async function handleApiRequest(request, env = {}) {
  hydrateEnv(env);

  const url = new URL(request.url);
  const clean = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  if (clean === 'api' || clean === 'api/') {
    return new Response(JSON.stringify({ error: 'Précisez une route API.' }), { status: 404, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
  }
  let name = clean.startsWith('api/') ? clean.slice(4).split('/')[0] : clean.split('/')[0];

  if (!name || name.startsWith('_') || name.includes('.') || !(name in LOADERS)) {
    return new Response(JSON.stringify({ error: 'Route API inconnue' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
    });
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-RSVP-Public',
      },
    });
  }

  const mod = await LOADERS[name]();
  const handler = mod.default;

  let body = {};
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    try { body = await request.json(); } catch { body = {}; }
  }

  const req = {
    method: request.method,
    url: request.url,
    query: Object.fromEntries(url.searchParams.entries()),
    headers: Object.fromEntries(request.headers.entries()),
    body,
  };

  return new Promise((resolve) => {
    const state = { settled: false };
    const res = makeResShim(resolve, state);
    Promise.resolve()
      .then(() => handler(req, res))
      .then(() => {
        if (!state.settled) {
          state.settled = true;
          resolve(new Response(JSON.stringify({ ok: true }), { status: res.statusCode || 200, headers: { 'Content-Type': 'application/json' } }));
        }
      })
      .catch((err) => {
        if (!state.settled) {
          state.settled = true;
          resolve(new Response(JSON.stringify({ error: err?.message || 'Erreur interne API' }), { status: 500, headers: { 'Content-Type': 'application/json' } }));
        }
      });
  });
}

export async function onRequest(context) {
  return handleApiRequest(context.request, context.env || {});
}

export default {
  async fetch(request, env) {
    return handleApiRequest(request, env || {});
  },
};
