import { editorials } from '../../lib/editorials';
import { UNIVERS } from '../../lib/universes';
import React from 'react';
import { ArrowRight } from 'lucide-react';
import { HeroVideos } from './HeroVideos';
import { useLaunch } from '../../contexts/LaunchContext';
export function HeroSection() {
  const { cockpit, now } = useLaunch();
  const h = cockpit.hero;
  const seconds = Math.max(0, Math.floor((Date.parse(h.target)-now)/1000));
  const parts = [[Math.floor(seconds/86400),'jours'],[Math.floor(seconds%86400/3600),'heures'],[Math.floor(seconds%3600/60),'min'],[seconds%60,'sec']] as const;
  const destination = editorials.find(page => page.href === h.href || '#' + page.id === h.href);
  const linkVisible = !destination || cockpit.sections[destination.section];
  const heroHref = destination?.href ?? h.href;
  return <section id="top" className="pt-11 bg-black"><div id="bureau" className="relative">
    <HeroVideos showSlideCopy={false}/>
    <div className="pointer-events-none absolute inset-0 z-[15] bg-black/35"/>
    <div className="pointer-events-none absolute inset-x-0 top-[42%] z-[25] -translate-y-1/2 px-5 text-center text-white">
      <h1 className="hero-overlay-text-shadow mx-auto max-w-4xl text-[clamp(29px,5vw,68px)] font-semibold leading-[1.05] tracking-tight">{h.title}</h1>
      {h.subtitle&&<p className="hero-overlay-text-shadow mx-auto mt-4 max-w-xl text-[clamp(14px,2vw,21px)]">{h.subtitle}</p>}
      {h.countdown&&<div role="timer" aria-label="Compte à rebours" className="mx-auto mt-7 flex max-w-md justify-center gap-3 sm:gap-6" data-testid="hero-countdown-compact">
        {seconds>0?parts.map(([v,l])=><div key={l} className="min-w-[48px] text-center"><div className="text-[clamp(27px,4vw,48px)] font-medium tabular-nums leading-none">{String(v).padStart(2,'0')}</div><div className="mt-1 text-[12px] text-white/90">{l}</div></div>):<p>{h.ended}</p>}
      </div>}
      {linkVisible&&h.cta&&<a href={heroHref} className="pointer-events-auto mt-7 inline-flex items-center gap-3 rounded-full bg-white px-6 py-3 text-[15px] font-semibold text-[#17171B] hover:bg-[#f5f5f7]">{h.cta}<ArrowRight size={17}/></a>}
    </div>
    <nav aria-label="Quatre univers" className="absolute inset-x-0 bottom-5 z-[26] flex flex-wrap justify-center gap-2 px-4 sm:bottom-8" data-testid="hero-universes">
      {UNIVERS.map((universe) => (
        <a key={universe.id} href={universe.href} className="rounded-full bg-white px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1d1d1f] hover:bg-[#f5f5f7]">
          {universe.label}
        </a>
      ))}
    </nav>
  </div></section>;
}