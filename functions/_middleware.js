// Cloudflare Pages Functions middleware : /cadran accessible publiquement pour l’état collectif non personnel.
// Aucune donnée personnelle n’est servie dans le HTML statique : l’état connecté passe exclusivement par des API Bearer vérifiées.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const p = url.pathname;
  const isCadran = p === '/cadran' || p === '/cadran/' || p.startsWith('/cadran/');
  if (!isCadran) return context.next();

  const res = await context.next();
  const headers = new Headers(res.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Cache-Control', 'private, no-store');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
