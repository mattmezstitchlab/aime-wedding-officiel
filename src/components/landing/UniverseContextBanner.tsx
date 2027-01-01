import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { isUniverseId, universeById } from '../../lib/universes';

export function UniverseContextBanner() {
  const [params] = useSearchParams();
  const id = params.get('univers');
  if (!isUniverseId(id)) return null;
  const universe = universeById(id);
  return (
    <aside className="mx-auto mb-6 max-w-6xl rounded-[24px] bg-[#f5f5f7] px-6 py-5 text-[15px] leading-relaxed text-[#1d1d1f]" data-testid="universe-context-banner">
      <p className="text-[12px] font-semibold uppercase tracking-[.14em] text-[#0064C8]">{universe.label} · {universe.verb}</p>
      <p className="mt-2">{universe.budgetNote}</p>
      <p className="mt-2 text-[#515159]">Indicateurs de lecture : {universe.indicators.join(' · ')}. Le calcul reste celui du moteur commun. Rien n’est écrit dans un espace réel depuis cette page publique.</p>
    </aside>
  );
}
