import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';

export interface HeroSlideEntry {
  id: string;
  originalName?: string;
  label?: string;
  localFile: string;
  poster?: string;
  expectedBytes?: number;
  localReady?: boolean;
  verifiedBytes?: number;
  posterExtractedFromVideo?: boolean;
  /** Mot d’appui du volet (Comprendre, Relier, Agir), affiché au-dessus de la phrase. */
  eyebrow?: string;
  title: string;
  subtitle: string;
}

interface HeroVideoManifest {
  mode: 'local' | 'partial-local' | 'pending-local';
  localFilesAvailable?: boolean;
  localFilesVerified?: boolean;
  videos: HeroSlideEntry[];
}

const SLOW_RATE = 0.5;
const DEFAULT_POSTER = '/images/hero-wedding.webp';

// Ordre impératif des vidéos : Attire Muse -> Portrait Photographer -> Ceremony Vows.
// Textes des trois volets fixés par le propriétaire (2027-01-02) : Comprendre, Relier, Agir.
export const FALLBACK_MANIFEST: HeroVideoManifest = {
  mode: 'local',
  localFilesAvailable: true,
  localFilesVerified: true,
  videos: [
    {
      id: '1LFjsSuCBp9Nq0B4BM_AOYJfCxYzvfU9L',
      originalName: 'wedding-attire-muse - 97c3dea366.mp4',
      label: 'Wedding Attire Muse',
      localFile: '/videos/hero-1.mp4',
      poster: '/images/hero-poster-1.jpg',
      expectedBytes: 2571980,
      localReady: true,
      verifiedBytes: 2571980,
      posterExtractedFromVideo: true,
      eyebrow: 'Comprendre',
      title: 'Et si aimer commençait par comprendre ?',
      subtitle: 'Comprendre les personnes, leurs histoires, leurs besoins et ce qui les relie.',
    },
    {
      id: '1lBejkctoewKfCz0thPWMqC9vW28in90v',
      originalName: 'wedding-portrait-photographer - 2b406b5311.mp4',
      label: 'Wedding Portrait Photographer',
      localFile: '/videos/hero-2.mp4',
      poster: '/images/hero-poster-2.jpg',
      expectedBytes: 2552433,
      localReady: true,
      verifiedBytes: 2552433,
      posterExtractedFromVideo: true,
      eyebrow: 'Relier',
      title: 'Et si chaque intention pouvait devenir un projet partagé ?',
      subtitle: 'Relier les personnes, les compétences et les idées pour construire ensemble.',
    },
    {
      id: '1c1lIXUrnYrDB8fJh6QTxMvTLSB-WFggd',
      originalName: 'wedding-ceremony-vows - e1d3d95a48.mp4',
      label: 'Wedding Ceremony Vows',
      localFile: '/videos/hero-3.mp4',
      poster: '/images/hero-poster-3.jpg',
      expectedBytes: 2626127,
      localReady: true,
      verifiedBytes: 2626127,
      posterExtractedFromVideo: true,
      eyebrow: 'Agir',
      title: 'Et si la technologie nous aidait à faire vivre l’essentiel ?',
      subtitle: 'Transformer les intentions en actions concrètes, coordonnées et accessibles.',
    },
  ],
};

export function HeroVideos({ showSlideCopy = true, onActiveSlideChange }: { showSlideCopy?: boolean; onActiveSlideChange?: (slide: HeroSlideEntry, index: number) => void } = {}) {
  const { accessibility } = useWorkspace();
  const [manifest, setManifest] = useState<HeroVideoManifest>(FALLBACK_MANIFEST);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const reduceMotion = prefersReducedMotion || Boolean(accessibility?.reduceMotion);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(() => {
    if (accessibility?.reduceMotion) return false;
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return true;
  });
  const [progressPct, setProgressPct] = useState(0);
  const [videoError, setVideoError] = useState<boolean[]>([false, false, false]);
  const [playingOnce, setPlayingOnce] = useState<boolean[]>([false, false, false]);
  const [posterError, setPosterError] = useState<boolean[]>([false, false, false]);
  const [announce, setAnnounce] = useState('');

  const videoRefs = useRef<Array<HTMLVideoElement | null>>([null, null, null]);
  const activeIndexRef = useRef(0);
  const isPlayingRef = useRef(false);
  const reduceMotionRef = useRef(reduceMotion);
  const lastRenderedIndexRef = useRef(-1);

  activeIndexRef.current = activeIndex;
  isPlayingRef.current = isPlaying;
  reduceMotionRef.current = reduceMotion;

  useEffect(() => {
    let cancelled = false;
    fetch('/videos/manifest.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: HeroVideoManifest | null) => {
        if (cancelled || !data || !Array.isArray(data.videos) || data.videos.length < 3) return;
        const mode: HeroVideoManifest['mode'] =
          data.mode === 'local' ? 'local' : data.mode === 'partial-local' ? 'partial-local' : 'pending-local';
        setManifest({
          mode,
          localFilesAvailable: Boolean(data.localFilesAvailable),
          localFilesVerified: Boolean(data.localFilesVerified),
          videos: data.videos.slice(0, 3),
        });
      })
      .catch(() => { /* conserver le manifeste par défaut */ });
    return () => { cancelled = true; };
  }, []);

  const allLocalVideos = manifest.mode === 'local' && Boolean(manifest.localFilesAvailable && manifest.localFilesVerified);
  const slideHasVideo = useCallback((slide: HeroSlideEntry, i: number) => {
    if (allLocalVideos) return true;
    return Boolean(slide.localReady) && !videoError[i];
  }, [allLocalVideos, videoError]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      setIsPlaying(false);
      videoRefs.current.forEach((v) => v?.pause());
    }
  }, [reduceMotion]);

  const slides = manifest.videos.slice(0, 3);
  const activeHasVideo = Boolean(slides[activeIndex] && slideHasVideo(slides[activeIndex], activeIndex));

  // Remonte le volet actif au parent (surimpression centrale du Hero : eyebrow, phrase, sous-titre).
  useEffect(() => {
    const slide = slides[activeIndex];
    if (slide) onActiveSlideChange?.(slide, activeIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, manifest]);

  const goToSlide = useCallback((target: number, reason: 'ended' | 'manual' | 'control') => {
    const n = ((target % 3) + 3) % 3;
    videoRefs.current.forEach((v) => {
      if (!v) return;
      v.pause();
      try { v.currentTime = 0; } catch { /* non prêt */ }
      v.playbackRate = SLOW_RATE;
    });
    setProgressPct(0);
    setActiveIndex(n);
    activeIndexRef.current = n;

    if (reason === 'manual' || reason === 'control') {
      setAnnounce(`Volet ${n + 1} sur 3 : ${manifest.videos[n]?.title || ''}`);
    }

    if (reduceMotionRef.current) {
      setIsPlaying(false);
      return;
    }

    // Enchaînement automatique : on lance la lecture si la slide cible possède une vraie vidéo locale ;
    // si la slide cible est une photographie d’attente (MP4 non fourni), on s’y arrête sans timer arbitraire.
    const targetSlide = manifest.videos[n];
    const targetHasVideo = Boolean(targetSlide && (allLocalVideos || targetSlide.localReady) && !videoError[n]);
    setIsPlaying(targetHasVideo);
  }, [manifest.videos, allLocalVideos, videoError]);

  // Pilotage de l’élément <video> actif uniquement (présent seulement sur les slides à vidéo locale prête).
  useEffect(() => {
    const indexChanged = lastRenderedIndexRef.current !== activeIndex;
    lastRenderedIndexRef.current = activeIndex;

    videoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i !== activeIndex || !activeHasVideo) {
        v.pause();
        return;
      }
      v.playbackRate = SLOW_RATE;
      v.defaultPlaybackRate = SLOW_RATE;
      v.muted = true;
      if (indexChanged) {
        try { v.currentTime = 0; } catch { /* ignore */ }
        setProgressPct(0);
      }
      if (isPlaying) {
        const p = v.play();
        if (p && typeof p.catch === 'function') p.catch(() => setIsPlaying(false));
      } else {
        v.pause();
      }
    });

    if (!activeHasVideo && isPlaying) {
      setIsPlaying(false);
    }
  }, [activeIndex, isPlaying, reduceMotion, activeHasVideo]);

  useEffect(() => () => {
    videoRefs.current.forEach((v) => v?.pause());
  }, []);

  const handlePrev = () => goToSlide(activeIndexRef.current - 1, 'manual');
  const handleNext = () => goToSlide(activeIndexRef.current + 1, 'manual');

  const handleTogglePlay = () => {
    const activeVideo = videoRefs.current[activeIndexRef.current];
    if (!activeVideo || !activeHasVideo) return;
    if (isPlayingRef.current && !activeVideo.paused) {
      activeVideo.pause();
      setIsPlaying(false);
      setAnnounce('Lecture en pause');
      return;
    }
    setIsPlaying(true);
    isPlayingRef.current = true;
    activeVideo.playbackRate = SLOW_RATE;
    activeVideo.muted = true;
    activeVideo.play().catch(() => setIsPlaying(false));
    setAnnounce('Lecture de la vidéo');
  };

  const handleEnded = (i: number) => {
    if (i !== activeIndexRef.current) return;
    if (!slides[i] || !slideHasVideo(slides[i], i)) return;
    if (reduceMotionRef.current) {
      setIsPlaying(false);
      setProgressPct(100);
      return;
    }
    // Transition réelle à la fin de la vidéo -> slide suivante dans l’ordre (1→2→3→1)
    goToSlide((activeIndexRef.current + 1) % 3, 'ended');
  };

  return (
    <div className="w-full bg-black" data-testid="hero-video-sequence" data-manifest-mode={manifest.mode}>
      <style>{`
        /* Hauteur = viewport − barre fixe de 44px (section pt-11), vh en repli puis svh.
           Le plancher de 480px garantit que le bloc titre/compte à rebours/CTA tient
           entre la barre du haut et les commandes vidéo sur les écrans courts :
           le hero dépasse alors légèrement le viewport au lieu de couper son bas. */
        .hero-video-fixed-stage { height: calc(100vh - 44px); height: calc(100svh - 44px); min-height: 480px; }
        .hero-caption-fade { animation: heroCapFade 560ms ease-out both; }
        @keyframes heroCapFade { from { opacity: 0; } to { opacity: 1; } }
        .hero-overlay-text-shadow { text-shadow: 0 2px 24px rgba(0,0,0,0.6), 0 1px 5px rgba(0,0,0,0.55); }
      `}</style>

      {/* UN SEUL conteneur vidéo pleine largeur et pleine hauteur d’écran — vidéos en plein cadre, sans bloc blanc ni visuel fixe */}
      <div
        className="hero-video-fixed-stage relative w-full overflow-hidden bg-black"
        data-testid="hero-single-stage"
        data-video-embedded-slots={slides.map((s, i) => (slideHasVideo(s, i) ? i + 1 : null)).filter(Boolean).join(',')}
      >
        {slides.map((slide, i) => {
          const isActive = i === activeIndex;
          const hasVid = slideHasVideo(slide, i);
          return (
            <div
              key={slide.localFile + '-' + i}
              className="absolute inset-0 h-full w-full"
              style={{
                opacity: isActive ? 1 : 0,
                transition: reduceMotion ? 'none' : 'opacity 650ms ease-in-out',
                pointerEvents: isActive ? 'auto' : 'none',
                zIndex: isActive ? 2 : 1,
              }}
              aria-hidden={!isActive}
              aria-label={`${slide.title} ${slide.subtitle}`}
              data-slide-index={i}
              data-slide-title={slide.title}
              data-slide-subtitle={slide.subtitle}
              data-has-local-video={hasVid ? 'yes' : 'no'}
              data-testid={`hero-slide-layer-${i + 1}`}
            >
              {hasVid ? (
                <video
                  ref={(el) => { videoRefs.current[i] = el; }}
                  src={slide.localFile}
                  poster={playingOnce[i] ? undefined : (posterError[i] || !slide.poster ? DEFAULT_POSTER : slide.poster)}
                  muted
                  playsInline
                  preload="auto"
                  className="block h-full w-full object-cover object-center"
                  data-slide-video={i + 1}
                  aria-label={`${slide.title} — ${slide.subtitle}`}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    v.muted = true;
                    v.defaultPlaybackRate = SLOW_RATE;
                    v.playbackRate = SLOW_RATE;
                  }}
                  onPlaying={(e) => {
                    e.currentTarget.playbackRate = SLOW_RATE;
                    setPlayingOnce((prev) => prev.map((v0, idx) => (idx === i ? true : v0)));
                  }}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    if (i === activeIndexRef.current && v.duration > 0 && Number.isFinite(v.duration)) {
                      setProgressPct(Math.min(100, Math.max(0, (v.currentTime / v.duration) * 100)));
                    }
                  }}
                  onEnded={() => handleEnded(i)}
                  onError={() => {
                    setVideoError((prev) => prev.map((f, idx) => (idx === i ? true : f)));
                    if (i === activeIndexRef.current) setIsPlaying(false);
                  }}
                />
              ) : (
                <img
                  src={slide.poster || DEFAULT_POSTER}
                  alt={`${slide.title} ${slide.subtitle}`}
                  className="block h-full w-full object-cover object-center"
                  onError={(e) => {
                    if (e.currentTarget.getAttribute('src') !== DEFAULT_POSTER) e.currentTarget.src = DEFAULT_POSTER;
                  }}
                  data-slide-photo={i + 1}
                />
              )}

              {/* Textes propres à chaque slide, posés directement sur la vidéo sans bloc blanc */}
              <div hidden={!showSlideCopy} className="pointer-events-none absolute inset-x-0 bottom-24 z-10 flex justify-center px-5 sm:bottom-28 sm:px-10">
                <div
                  className={`mx-auto max-w-4xl bg-transparent text-center ${reduceMotion ? '' : 'hero-caption-fade'}`}
                  data-slide-caption-index={i + 1}
                  data-testid={isActive ? 'hero-slide-caption' : 'hero-slide-caption-layer'}
                  style={{ backgroundColor: 'transparent' }}
                >
                  {slide.eyebrow&&<p className="hero-overlay-text-shadow mb-2 text-[12px] font-semibold uppercase tracking-[0.22em] text-white/90">{slide.eyebrow}</p>}
                  <h2 className="hero-overlay-text-shadow sf-title text-[25px] leading-tight text-white sm:text-[38px] lg:text-[46px]">{slide.title}</h2>
                  <p className="hero-overlay-text-shadow mt-3 text-[15px] font-medium leading-relaxed text-white sm:text-[20px]">{slide.subtitle}</p>
                  {!hasVid && (
                    <p className="hero-overlay-text-shadow mt-2 text-[12px] text-white/85" data-testid={isActive ? 'hero-photo-mode-label' : undefined}>Photographie d’illustration — vidéo de ce volet en attente</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Commandes et progression superposées en bas de la vidéo (aucune bande blanche sous la vidéo) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-3 px-4 pb-4 pt-6 sm:px-8" data-testid="hero-video-controls" style={{ background: 'transparent', paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
          <div className="mx-auto flex w-full max-w-md items-center gap-2" role="group" aria-label="Progression des trois vidéos">
            {slides.map((s, i) => {
              const fill = i < activeIndex ? 100 : i === activeIndex ? (activeHasVideo ? progressPct : 100) : 0;
              return (
                <div
                  key={s.localFile}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"
                  role="progressbar"
                  aria-label={`Progression vidéo ${i + 1}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(fill)}
                  data-testid={`hero-progress-bar-${i + 1}`}
                >
                  <div
                    className="h-full rounded-full bg-white"
                    style={{ width: `${fill}%`, transition: reduceMotion ? 'none' : 'width 120ms linear' }}
                  />
                </div>
              );
            })}
          </div>

          <div className="pointer-events-auto flex items-center justify-center gap-2.5" role="group" aria-label="Commandes des vidéos">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={activeHasVideo ? 'Vidéo précédente' : 'Volet précédent'}
              title={activeHasVideo ? 'Vidéo précédente' : 'Volet précédent'}
              className="icon-only inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition hover:bg-black/50 focus-visible:ring-2 focus-visible:ring-white"
              data-testid="hero-video-prev"
            >
              <ChevronLeft size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={!activeHasVideo}
              aria-label={activeHasVideo ? (isPlaying ? 'Mettre la vidéo en pause' : 'Lire la vidéo') : 'Lecture indisponible pour ce volet'}
              aria-pressed={isPlaying}
              title={activeHasVideo ? (isPlaying ? 'Pause' : 'Lecture') : 'Lecture indisponible'}
              className="icon-only inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0071e3]/90 text-white backdrop-blur-md transition hover:bg-[#0071e3] focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-45"
              data-testid="hero-video-toggle-play"
            >
              {isPlaying ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={activeHasVideo ? 'Vidéo suivante' : 'Volet suivant'}
              title={activeHasVideo ? 'Vidéo suivante' : 'Volet suivant'}
              className="icon-only inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition hover:bg-black/50 focus-visible:ring-2 focus-visible:ring-white"
              data-testid="hero-video-next"
            >
              <ChevronRight size={19} aria-hidden="true" />
            </button>
          </div>
        </div>
        <span className="sr-only" aria-live="polite">{announce}</span>
      </div>
    </div>
  );
}
