import { isUniverseId } from './universes.ts';

const PATHS = new Set([
  '/',
  '/mariage',
  '/famille',
  '/association',
  '/entreprise',
  '/cadran',
  '/bureau',
  '/budget',
  '/causalite',
  '/accessibilite',
  '/participer',
  '/ensemble',
  '/architecture',
  '/memoire',
  '/intelligence',
  '/espace-personnel',
]);

/** N’accepte qu’un chemin interne connu, pour ne pas ouvrir de redirection arbitraire. */
export function safeInternalNext(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null;
  let url: URL;
  try {
    url = new URL(raw, 'https://lemondeaime.local');
  } catch {
    return null;
  }
  if (url.origin !== 'https://lemondeaime.local') return null;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (!PATHS.has(path)) return null;
  const query = new URLSearchParams();
  if (url.searchParams.get('creer') === '1') query.set('creer', '1');
  const universe = url.searchParams.get('univers');
  if (isUniverseId(universe)) query.set('univers', universe);
  const serialized = query.toString();
  return path + (serialized ? `?${serialized}` : '');
}

export function spaceCreatorHref(universe?: string | null) {
  const query = new URLSearchParams();
  query.set('creer', '1');
  if (isUniverseId(universe)) query.set('univers', universe);
  return `/espace-personnel?${query.toString()}`;
}
