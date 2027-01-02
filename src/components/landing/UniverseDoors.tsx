import React from 'react';
import { TRANSVERSAL, VITRINE_DEFS } from '../../lib/universes';

/**
 * Portes d’entrée de la vitrine. Aujourd’hui : le mariage seul
 * (voir VITRINE_UNIVERSES) — une grande porte centrée plutôt qu’une grille.
 * Les autres univers restent définis dans le moteur et leurs pages répondent,
 * mais ne sont plus proposés en vitrine.
 */
export function UniverseDoors() {
  const single = VITRINE_DEFS.length === 1 ? VITRINE_DEFS[0] : null;
  return (
    <section aria-labelledby="universes-title" className="bg-white" data-testid="universe-doors">
      <div className="mx-auto max-w-[1120px] px-6 pt-20 text-center sm:pt-28">
        <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-[#0064C8]">{single ? single.label : 'Quatre univers'}</p>
        <h2 id="universes-title" className="sf-headline mx-auto mt-4 max-w-4xl text-[40px] text-[#1d1d1f] sm:text-[64px]">{single ? single.title : 'Une architecture. Quatre réalités.'}</h2>
        <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-[#6e6e73] sm:text-[19px]">{single ? single.intro : 'Mariage, famille, association ou entreprise. Vous entrez par votre contexte. Le moteur — espaces, rôles, budget, mémoire — reste le même.'}</p>
      </div>
      <div className={`mx-auto mt-12 grid gap-4 px-4 sm:px-6 ${single ? 'max-w-[860px] grid-cols-1' : 'max-w-[1240px] sm:grid-cols-2 lg:grid-cols-4'}`}>
        {VITRINE_DEFS.map((universe) => (
          <a key={universe.id} href={universe.href} className="group relative flex min-h-[460px] flex-col justify-end overflow-hidden rounded-[28px] bg-[#16191e] text-white">
            <img src={universe.image} alt={universe.imageAlt} className="absolute inset-0 h-full w-full object-cover motion-safe:transition motion-safe:duration-700 motion-safe:group-hover:scale-[1.03]" style={{ objectPosition: universe.focus }} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10" />
            <div className="relative p-6">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em]">{universe.verb}</p>
              <h3 className="sf-headline mt-2 text-[34px]">{universe.label}</h3>
              <p className="mt-2 text-[15px] leading-snug text-white/90">{universe.promise}</p>
            </div>
          </a>
        ))}
      </div>
      <div className="mx-auto max-w-[1120px] px-6 py-14 text-center">
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#6e6e73]">Autres portes, sans concurrencer le mariage</p>
        <nav aria-label="Pages transversales" className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2">
          {TRANSVERSAL.map((item) => (
            <a key={item.href + item.label} href={item.href} className="text-[15px] text-[#1d1d1f] underline decoration-black/15 underline-offset-4 hover:decoration-black">{item.label}</a>
          ))}
        </nav>
      </div>
    </section>
  );
}
