import React from 'react';
import { ArrowRight } from 'lucide-react';
import { HeroVideos } from './HeroVideos';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useLaunch } from '../../contexts/LaunchContext';

export function HeroSection() {
  const { requestOpenApp, enterLocalDemo } = useWorkspace();
  const { launch, now } = useLaunch();

  const beforeOpening = launch.timePeriod === 'prelaunch' && !launch.previewMode;
  const chapterReached = launch.timePeriod === 'chapter' && !launch.previewMode;
  const targetMs = beforeOpening ? launch.milestoneMs.open : launch.milestoneMs.chapter;
  const targetLabel = beforeOpening
    ? 'Ouverture le 1er janvier à 00 h 00'
    : chapterReached
    ? 'Rendez-vous du 18 janvier à 13 h 13 ouvert'
    : launch.timePeriod === 'phase3' || launch.phaseOverride === '3'
    ? 'Rendez-vous aujourd’hui à 13 h 13'
    : 'Rendez-vous du 18 janvier à 13 h 13';

  const diff = Math.max(0, targetMs - now);
  const totalSec = Math.floor(diff / 1000);
  const units = [
    { v: Math.floor(totalSec / 86400), l: 'j' },
    { v: Math.floor((totalSec % 86400) / 3600), l: 'h' },
    { v: Math.floor((totalSec % 3600) / 60), l: 'min' },
    { v: totalSec % 60, l: 's' },
  ];

  const openBureauDemo = () => {
    enterLocalDemo();
    requestOpenApp('overview');
  };

  return (
    <section id="top" className="bg-white pt-11">
      {/* Titre accessible aux lecteurs d’écran / SEO uniquement — le bloc texte répétitif de l’intro est supprimé visuellement */}
      <h1 className="sr-only">Et si aimer commençait par comprendre ?</h1>

      {/* Slider vidéo remonté tout en haut du site (directement sous l’en-tête unifié), pleine largeur et pleine hauteur */}
      <div className="relative w-full bg-black">
        <HeroVideos />

        {/* Boutons conservés, posés proprement sur le haut du slider vidéo (aucun bloc de texte répétitif) */}
        <div className="pointer-events-none absolute inset-x-0 top-4 z-30 flex flex-wrap items-center justify-center gap-3 px-4 sm:top-6" data-testid="hero-buttons-row">
          <button
            type="button"
            onClick={openBureauDemo}
            className="apple-pill pointer-events-auto px-6 py-3 text-[15px] shadow-lg sm:text-[16px]"
            data-testid="cta-explorer"
          >
            Explorer le bureau
          </button>
          <a
            href="#participer"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white/95 px-6 py-3 text-[15px] font-semibold text-[#1d1d1f] shadow-lg backdrop-blur-md transition hover:bg-white sm:text-[16px]"
            data-testid="cta-participer"
          >
            Participer à l’expérimentation <ArrowRight size={16} className="text-[#0071e3]" />
          </a>
        </div>
      </div>

      {/* Un seul compte à rebours dynamique, compact et élégant, adapté à la phase — sous le slider vidéo */}
      <div className="mt-7 flex flex-col items-center px-4 text-center">
        <div
          className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[#1d1d1f] sm:px-5"
          role="timer"
          aria-label={targetLabel}
          data-testid="hero-countdown-compact"
        >
          <span className="text-[12px] font-semibold text-[#0071e3]">{targetLabel}</span>
          {!chapterReached ? (
            <span className="flex items-center gap-2 text-[14px] font-semibold tabular-nums sm:text-[15px]">
              {units.map((u) => (
                <span key={u.l} className="inline-flex items-baseline gap-0.5">
                  <span>{String(u.v).padStart(2, '0')}</span>
                  <span className="text-[11px] font-medium text-[#6e6e73]">{u.l}</span>
                </span>
              ))}
            </span>
          ) : (
            <span className="text-[12.5px] font-medium text-[#424245]">Le chapitre s’ouvre.</span>
          )}
        </div>
        <p className="mt-2.5 text-[12px] text-[#6e6e73]">Heure de Paris · sans publication automatique</p>
      </div>

      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-6 pt-12 pb-14 text-center sm:grid-cols-3 sm:pb-16" data-testid="hero-three-args">
        <div>
          <p className="sf-headline text-[36px] text-[#1d1d1f] sm:text-[44px]">0 ressaisie.</p>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[#6e6e73]">Une information saisie une fois se retrouve dans tous les outils du mariage.</p>
        </div>
        <div>
          <p className="sf-headline text-[36px] text-[#1d1d1f] sm:text-[44px]">3 espaces.</p>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[#6e6e73]">Mariés, Prestataires et Invités : chacun retrouve son espace clair.</p>
        </div>
        <div>
          <p className="sf-headline text-[36px] text-[#1d1d1f] sm:text-[44px]">1 intelligence.</p>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[#6e6e73]">Une guidance discrète au moment où vous en avez besoin.</p>
        </div>
      </div>
    </section>
  );
}
