import { VITRINE_UNIVERSES, isUniverseId } from './universes.ts';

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

export const CADRAN_SUBDOMAIN_URL = 'https://cadran.lemondeaime.com/cadran';

const PRODUCTION_HOSTS = new Set(['lemondeaime.com', 'www.lemondeaime.com', 'cadran.lemondeaime.com']);

/**
 * Destination du cadran selon l’hôte courant.
 * En production, l’adresse sous-domaine historique est conservée à l’identique.
 * Hors production (prévisualisation, localhost, pages.dev…), le lien reste sur
 * l’hôte courant via la route interne /cadran : la prévisualisation ne quitte
 * donc plus le site testé vers le domaine de production.
 */
export function cadranHref(): string {
  if (typeof window !== 'undefined' && PRODUCTION_HOSTS.has(window.location.hostname)) {
    return CADRAN_SUBDOMAIN_URL;
  }
  return '/cadran';
}

/** Accueil du site : domaine principal en production, racine de l’hôte courant en prévisualisation. */
export function siteHomeHref(): string {
  if (typeof window !== 'undefined' && PRODUCTION_HOSTS.has(window.location.hostname)) {
    return 'https://lemondeaime.com/';
  }
  return '/';
}

/** Ramène l’URL historique de la configuration du cockpit vers la destination adaptée à l’hôte. */
export function resolveCadranHref(href: string): string {
  return href === CADRAN_SUBDOMAIN_URL ? cadranHref() : href;
}

export function spaceCreatorHref(universe?: string | null) {
  const query = new URLSearchParams();
  query.set('creer', '1');
  // Vitrine mariage seul : l’univers demandé n’est présélectionné que s’il est en vitrine.
  if (isUniverseId(universe) && VITRINE_UNIVERSES.includes(universe)) query.set('univers', universe);
  return `/espace-personnel?${query.toString()}`;
}
