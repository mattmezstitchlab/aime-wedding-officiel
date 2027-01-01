// Les routes React doivent conserver leur URL lorsqu'on les ouvre/recharge.
// Le shell HTML est public et ne contient aucune donnée de compte.
// Les données privées restent exclusivement derrière les API Bearer vérifiées.
const appRoutes = new Set([
  '/bureau', '/admin', '/connexion', '/espace-personnel', '/cadran',
  '/ensemble', '/causalite', '/budget', '/accessibilite', '/participer',
  '/mariage', '/famille', '/association', '/entreprise',
  '/architecture', '/memoire', '/intelligence',
  '/confidentialite', '/conditions', '/disponibilites',
]);
const privateRoutes = new Set(['/admin', '/connexion', '/espace-personnel', '/cadran']);

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const isNavigation = context.request.method === 'GET' || context.request.method === 'HEAD';
  if (!isNavigation || !appRoutes.has(p)) return context.next();

  // Le chemin "joli" de index.html est / sur Pages ; fetch interne, pas de redirection client.
  const shellUrl = new URL('/', url.origin);
  const res = await context.env.ASSETS.fetch(new Request(shellUrl, {
    method: context.request.method,
  }));
  if (!privateRoutes.has(p)) return res;

  const headers = new Headers(res.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Cache-Control', 'private, no-store');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
