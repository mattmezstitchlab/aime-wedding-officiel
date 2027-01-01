// Vercel Edge Middleware : /cadran sert un état collectif public sans données personnelles (noindex).
// Les données personnelles de l’état connecté sont chargées uniquement via des API exigeant un jeton Supabase valide.
export const config = {
  matcher: ['/cadran', '/cadran/:path*'],
};

export default async function middleware() {
  return undefined;
}
