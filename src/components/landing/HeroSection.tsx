import { editorials } from '../../lib/editorials';
import React from 'react';
import { ArrowRight } from 'lucide-react';
import { HeroVideos } from './HeroVideos';
import { useLaunch } from '../../contexts/LaunchContext';
import { resolveCadranHref } from '../../lib/safeNext';
export function HeroSection() {
  const { cockpit, now } = useLaunch();
  const h = cockpit.hero;
  const seconds = Math.max(0, Math.floor((Date.parse(h.target)-now)/1000));
  const parts = [[Math.floor(seconds/86400),'jours'],[Math.floor(seconds%86400/3600),'heures'],[Math.floor(seconds%3600/60),'min'],[seconds%60,'sec']] as const;
  const destination = editorials.find(page => page.href === h.href || '#' + page.id === h.href);
  const linkVisible = !destination || cockpit.sections[destination.section];
  const heroHref = destination?.href ?? resolveCadranHref(h.href);
  return <section id="top" className="pt-11 bg-black"><div id="bureau" className="relative">
    <HeroVideos showSlideCopy={false}/>
    {/* Le voile s’arrête au-dessus des commandes vidéo (précédent / lecture / suivant) :
        il ne doit jamais recouvrir la progression ni les boutons. La réserve du bas
        suit la zone de commande, safe-area incluse. */}
    <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[calc(7rem+env(safe-area-inset-bottom))] z-[15] bg-black/35"/>
    {/* Zone de texte bornée : sous la barre de navigation fixe (44px + marge) et
        au-dessus des commandes vidéo. Centrée dans cet espace, jamais par-dessus
        le bas du hero. Volontairement sans overflow-hidden : sur un écran très
        court, le bloc déborde dans les réserves libres plutôt que d’être coupé. */}
    <div className="pointer-events-none absolute inset-x-0 top-16 bottom-[calc(8rem+env(safe-area-inset-bottom))] z-[25] flex items-center justify-center px-5 text-center text-white">
      <div>
      <h1 className="hero-overlay-text-shadow mx-auto max-w-4xl text-[clamp(29px,5vw,68px)] font-semibold leading-[1.05] tracking-tight">{h.title}</h1>
      {h.subtitle&&<p className="hero-overlay-text-shadow mx-auto mt-4 max-w-xl text-[clamp(14px,2vw,21px)]">{h.subtitle}</p>}
      {h.countdown&&<div role="timer" aria-label="Compte à rebours" className="mx-auto mt-7 flex max-w-md justify-center gap-3 sm:gap-6" data-testid="hero-countdown-compact">
        {seconds>0?parts.map(([v,l])=><div key={l} className="min-w-[48px] text-center"><div className="text-[clamp(27px,4vw,48px)] font-medium tabular-nums leading-none">{String(v).padStart(2,'0')}</div><div className="mt-1 text-[12px] text-white/90">{l}</div></div>):<p>{h.ended}</p>}
      </div>}
      {linkVisible&&h.cta&&<a href={heroHref} className="pointer-events-auto mt-7 inline-flex items-center gap-3 rounded-full bg-white px-6 py-3 text-[15px] font-semibold text-[#17171B] hover:bg-[#f5f5f7]">{h.cta}<ArrowRight size={17}/></a>}
      </div>
    </div>
    {/* Aucune navigation des quatre univers en bas du hero : elle recouvrait les
        commandes vidéo (z-26 contre z-20). Les univers restent dans la barre de
        navigation principale et dans les portes juste sous le hero. */}
  </div></section>;
}
