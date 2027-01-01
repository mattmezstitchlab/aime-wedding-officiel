import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BatteryCharging,
  ChevronRight,
  Grid3X3,
  Loader2,
  Maximize2,
  Plus,
  Search,
  SlidersHorizontal,
  Compass,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import type { AppId } from '../types';
import { ALL_APP_IDS, APP_META, DESKTOP_TOP_APPS, DOCK_APPS, getAppLabel, getFolders } from '../lib/appCatalog';
import { daysUntil, downloadCsv, eur } from '../lib/format';
import { AppIcon, FolderIcon } from './AppIcon';
import { AimeOrbVisual } from './AimeAssistant';
import { BudgetApp } from './apps/BudgetApp';
import { ContactsApp } from './apps/ContactsApp';
import { TasksApp } from './apps/TasksApp';
import { VendorsApp } from './apps/VendorsApp';
import { CausalityApp } from './apps/CausalityApp';
import { WebsiteApp } from './apps/WebsiteApp';
import { AlbumApp } from './apps/AlbumApp';
import { AccessibilityPanel } from './apps/AccessibilityPanel';
import { OverviewApp } from './apps/OverviewApp';
import { SeatingChart } from './SeatingChart';
import { AimeFullApp } from './AimeAssistant';
import { FeedbackModal } from './FeedbackModal';
import { SpatialOverview } from './SpatialDesktop';

interface OSDesktopProps {
  embedded?: boolean;
}

const TOUR_STEPS: { appId: AppId; title: string; body: string }[] = [
  {
    appId: 'overview',
    title: '1. Votre bureau vous ressemble',
    body: 'Comme sur iOS ou Mac, vos outils sont rangés par rôle dans des dossiers et un dock. Tout ce que vous voyez ici est connecté à une vraie base de données.',
  },
  {
    appId: 'budget',
    title: '2. Les budgets, enfin simples',
    body: 'Prévu, engagé, réglé : trois mots, zéro confusion. Onglet « Financement simulé » : simulez une mensualité, un apport ou un différé et comparez vos scénarios, sans souscription.',
  },
  {
    appId: 'causality',
    title: '3. La causalité intelligente',
    body: 'Changez la date, le lieu ou le nombre d’invités une seule fois. Cliquez sur « Propager » : le brief traiteur, les invitations et le rétroplanning suivent instantanément.',
  },
  {
    appId: 'vendors',
    title: '4. Prestataires sans friction',
    body: 'Chaque brief contient déjà la bonne date, le bon lieu et le bon effectif. Marquez un pro « Réserver » : son devis s’ajoute au budget engagé automatiquement.',
  },
  {
    appId: 'accessibility',
    title: '5. Pour toutes les générations',
    body: 'Testez la taille du texte, le contraste renforcé ou ma voix. Puis ouvrez « Vue invité » dans Invitations : vos proches répondent sans créer de compte.',
  },
];

function resetDock(dock: HTMLElement) {
  dock.style.removeProperty('--dock-side');
  dock.querySelectorAll<HTMLElement>('.dock-row > *').forEach(item => {
    item.style.removeProperty('--dock-transform');
  });
}

function handleDockMove(e: React.PointerEvent<HTMLDivElement>) {
  const dock = e.currentTarget;
  if (e.pointerType === 'touch' || dock.hasAttribute('data-compact') ||
      dock.closest('.a11y-reduce-motion') || !window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;

  const row = dock.firstElementChild as HTMLElement;
  const x = e.clientX - row.getBoundingClientRect().left;
  let extra = 0;
  // offsetLeft et offsetWidth ignorent les transformations de l’image précédente.
  const layout = Array.from(row.children, node => {
    const item = node as HTMLElement;
    const width = item.offsetWidth;
    const dist = Math.abs(x - (item.offsetLeft + width / 2));
    const weight = item.tagName === 'BUTTON' ? Math.max(0, 1 - dist / 110) : 0;
    const growth = (width + 4) * .42 * weight;
    const center = extra + growth / 2;
    extra += growth;
    return { item, weight, center };
  });
  dock.style.setProperty('--dock-side', extra / 2 + 'px');
  for (const { item, weight, center } of layout) {
    item.style.setProperty('--dock-transform',
      `translate(${center - extra / 2}px, ${-9 * weight}px) scale(${1 + .42 * weight})`);
  }
}


interface DeskOffset { dx: number; dy: number }

function loadDeskPositionsForMode(m: string): Record<string, DeskOffset> {
  try {
    const all = JSON.parse(localStorage.getItem('aime_desk_positions') || '{}');
    return (all && typeof all[m] === 'object' && all[m]) || {};
  } catch {
    return {};
  }
}

function DraggableDesktopItem({
  itemKey, offsets, setOffsets, onPersist, areaRef, dockClearance, children,
}: {
  itemKey: string;
  offsets: Record<string, DeskOffset>;
  setOffsets: (next: Record<string, DeskOffset>) => void;
  onPersist: () => void;
  areaRef: React.RefObject<HTMLDivElement | null>;
  dockClearance: number;
  children: React.ReactNode;
}) {
  const offsetsRef = useRef(offsets);
  offsetsRef.current = offsets;
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number; startX: number; startY: number; baseLeft: number; baseTop: number; w: number; h: number;
    dx: number; dy: number; curDx: number; curDy: number; moved: boolean; captured: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  const removeWindowListeners = () => {
    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }
  };

  useEffect(() => () => {
    removeWindowListeners();
    const st = dragRef.current;
    const el = wrapRef.current;
    if (st && el && st.captured) {
      try { if (el.hasPointerCapture?.(st.pointerId)) el.releasePointerCapture(st.pointerId); } catch { /* ignore */ }
    }
  }, []);

  const resolveDragEl = () => (document.querySelector(`[data-drag-key="${itemKey}"]`) as HTMLElement | null) || wrapRef.current;
  const releasePointerCaptureSafe = (pointerId: number) => {
    const el = resolveDragEl();
    if (!el) return;
    try { if (el.hasPointerCapture?.(pointerId)) el.releasePointerCapture(pointerId); } catch { /* déjà libérée */ }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // Nouvelle pression : on repart d’un état propre, JAMAIS de capture immédiate.
    removeWindowListeners();
    dragRef.current = null;
    suppressClickUntilRef.current = 0;

    const cur = offsetsRef.current[itemKey] || { dx: 0, dy: 0 };
    const r = e.currentTarget.getBoundingClientRect();
    const st = {
      pointerId: e.pointerId,
      startX: e.clientX, startY: e.clientY,
      baseLeft: r.left - cur.dx, baseTop: r.top - cur.dy,
      w: r.width, h: r.height,
      dx: cur.dx, dy: cur.dy, curDx: cur.dx, curDy: cur.dy,
      moved: false, captured: false,
    };
    dragRef.current = st;

    // Suivi sur window AVANT le seuil (sans capturer le pointeur pour ne pas voler le clic au bouton enfant).
    const onWinMove = (ev: PointerEvent) => {
      if (dragRef.current !== st || ev.pointerId !== st.pointerId) return;
      if (!st.moved) {
        if (Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY) < 6) return;
        // Franchissement du seuil de 6 px : on commence le déplacement et on capture à CE moment-là seulement.
        st.moved = true;
        setIsDragging(true);
        const el = resolveDragEl();
        if (el) {
          try { el.setPointerCapture(ev.pointerId); st.captured = true; } catch { st.captured = false; }
        }
      }
      let nextDx = st.dx + (ev.clientX - st.startX);
      let nextDy = st.dy + (ev.clientY - st.startY);
      const area = areaRef.current?.getBoundingClientRect();
      if (area) {
        const minDx = area.left + 6 - st.baseLeft;
        const maxDx = area.right - 6 - st.w - st.baseLeft;
        const minDy = area.top + 6 - st.baseTop;
        const maxDy = area.bottom - dockClearance - st.h - st.baseTop;
        nextDx = Math.min(Math.max(nextDx, minDx), Math.max(minDx, maxDx));
        nextDy = Math.min(Math.max(nextDy, minDy), Math.max(minDy, maxDy));
      }
      st.curDx = Math.round(nextDx); st.curDy = Math.round(nextDy);
      const merged = { ...offsetsRef.current, [itemKey]: { dx: st.curDx, dy: st.curDy } };
      offsetsRef.current = merged;
      setOffsets(merged);
    };

    const finishGesture = (ev: PointerEvent, cancelled: boolean) => {
      if (dragRef.current !== st || ev.pointerId !== st.pointerId) return;
      dragRef.current = null;
      setIsDragging(false);
      removeWindowListeners();
      if (st.captured || st.moved) releasePointerCaptureSafe(ev.pointerId);
      st.captured = false;
      if (st.moved) {
        // Un déplacement (ou annulation d’un déplacement) ne doit JAMAIS ouvrir le dossier ni l’application.
        suppressClickUntilRef.current = performance.now() + 450;
        onPersist();
      }
      // Si !st.moved : aucune capture n’a eu lieu -> le clic natif sur le bouton enfant se produit immédiatement.
      void cancelled;
    };

    const onWinUp = (ev: PointerEvent) => finishGesture(ev, false);
    const onWinCancel = (ev: PointerEvent) => finishGesture(ev, true);

    window.addEventListener('pointermove', onWinMove, { passive: true });
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinCancel);
    cleanupListenersRef.current = () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinCancel);
    };
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && dragRef.current?.moved) {
      const st = dragRef.current;
      dragRef.current = null;
      setIsDragging(false);
      removeWindowListeners();
      releasePointerCaptureSafe(st.pointerId);
      st.captured = false;
      suppressClickUntilRef.current = performance.now() + 450;
      const reset = { ...offsetsRef.current, [itemKey]: { dx: st.dx, dy: st.dy } };
      offsetsRef.current = reset;
      setOffsets(reset);
    }
  };

  const off = offsets[itemKey] || { dx: 0, dy: 0 };
  return (
    <div
      ref={wrapRef}
      data-drag-key={itemKey}
      className={`relative touch-none select-none ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
      style={{ zIndex: isDragging ? 30 : (off.dx || off.dy ? 12 : undefined), transform: off.dx || off.dy ? `translate(${off.dx}px, ${off.dy}px)` : undefined }}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onClickCapture={(e) => {
        // Ne neutraliser que le clic généré par le pointeur à la fin d’un glisser (jamais les clics clavier detail=0, jamais un clic ultérieur).
        if (suppressClickUntilRef.current && e.detail > 0) {
          suppressClickUntilRef.current = 0;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {children}
    </div>
  );
}

export function OSDesktop({ embedded = false }: OSDesktopProps) {
  const navigate = useNavigate();
  const returnParams = new URLSearchParams(window.location.search);
  const cadranParams = new URLSearchParams();
  if (returnParams.get('from') === 'cadran') {
    if (returnParams.get('view') === 'public') cadranParams.set('view', 'public');
    const tool = returnParams.get('tool');
    if (tool && /^([0-9]|1[01])$/.test(tool)) cadranParams.set('tool', tool);
  }
  const cadranHref = `/cadran${cadranParams.size ? '?' + cadranParams : ''}`;
  const {
    mode, workspaceSlug, workspace, switchWorkspace, loading, error, refresh,
    budgetItems, contacts, tasks, vendors, reportContext, aimeContext, guidance,
    accessibility, updateAccessibility, setNewWorkspaceModalOpen, setAimeOpen,
    pendingApp, creditFocusNonce, notify, setEmbeddedOsWindowInView,
    isDemoSandbox, resetLocalDemo,
  } = useWorkspace();

  const [spatial, setSpatial] = useState(!embedded);
  const [contactIntent, setContactIntent] = useState(false);
  const [openApps, setOpenApps] = useState<AppId[]>([]);
  const [activeApp, setActiveApp] = useState<AppId | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [folderOpen, setFolderOpen] = useState<string | null>(null);
  const [launchpadOpen, setLaunchpadOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightQuery, setSpotlightQuery] = useState('');
  const [controlCenterOpen, setControlCenterOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  const dockRef = useRef<HTMLDivElement>(null);
  const dockTouchRef = useRef<{ x: number; moved: boolean }>({ x: 0, moved: false });

  // Mesurer la rangée au repos, sans inclure le zoom ni les ombres.
  React.useLayoutEffect(() => {
    const dock = dockRef.current;
    const row = dock?.firstElementChild as HTMLElement | null;
    const area = dock?.parentElement;
    if (!dock || !row || !area) return;
    const update = () => {
      resetDock(dock);
      // Garder de la place pour la loupe, les bords et les marges latérales.
      const space = area.clientWidth - row.offsetWidth;
      dock.toggleAttribute('data-compact', space < 12);
      // Laisser 220 px de chaque côté pour la capsule AIME et la loupe.
      dock.toggleAttribute('data-near-guide', space < 440);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(row);
    observer.observe(area);
    return () => observer.disconnect();
  }, [maximized, accessibility.reduceMotion]);

  const folders = useMemo(() => getFolders(mode), [mode]);

  const openApp = useCallback(
    (appId: AppId, customContext?: string, intent?: 'reminder') => {
      setContactIntent(appId === 'contacts' && intent === 'reminder');
      setOpenApps((prev) => (prev.includes(appId) ? prev : [...prev, appId]));
      setActiveApp(appId);
      setFolderOpen(null);
      setLaunchpadOpen(false);
      setSpotlightOpen(false);
      setControlCenterOpen(false);
      setMenuOpen(null);
      reportContext(customContext || getAppLabel(appId, mode), `app-${appId}`, APP_META[appId].description, appId);
    },
    [mode, reportContext]
  );

  const closeWindow = (appId: AppId) => {
    setOpenApps((prev) => {
      const next = prev.filter((a) => a !== appId);
      if (activeApp === appId) setActiveApp(next[next.length - 1] || null);
      return next;
    });
    if (activeApp === appId) setMaximized(false);
  };

  // Pending app requests from outside (hero CTA, global AIME, sections)
  useEffect(() => {
    if (pendingApp) openApp(pendingApp.appId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingApp?.nonce]);

  // URL ?app= on full desktop route — otherwise start on the clean desktop with folders visible
  useEffect(() => {
    if (embedded) return;
    const param = new URLSearchParams(window.location.search).get('app') as AppId | null;
    if (param && ALL_APP_IDS.includes(param)) openApp(param);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedded]);

  // Track whether an embedded OS window is currently covering the on-page desktop
  useEffect(() => {
    if (!embedded) return;
    let inView = false;
    const update = () => setEmbeddedOsWindowInView(inView && Boolean(activeApp));
    const el = rootRef.current;
    const obs = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? false;
      update();
    }, { threshold: 0.25 });
    if (el) obs.observe(el);
    update();
    return () => {
      obs.disconnect();
      setEmbeddedOsWindowInView(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedded, activeApp]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const workspaceAreaRef = useRef<HTMLDivElement | null>(null);
  const [areaSize, setAreaSize] = useState({ w: 1200, h: 700 });

  useEffect(() => {
    const el = workspaceAreaRef.current;
    if (!el) return;
    const measure = () => setAreaSize({ w: el.clientWidth || 1200, h: el.clientHeight || 700 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const compactChrome = areaSize.w < 700 || areaSize.h < 640;
  const [browserOnline, setBrowserOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const onUp = () => setBrowserOnline(true);
    const onDown = () => setBrowserOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => { window.removeEventListener('online', onUp); window.removeEventListener('offline', onDown); };
  }, []);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [widgetVis, setWidgetVis] = useState<{ date: boolean; budget: boolean; rsvp: boolean }>(() => {
    try { const s = JSON.parse(localStorage.getItem('aime_desk_widgets') || '{}'); return { date: s.date !== false, budget: s.budget !== false, rsvp: s.rsvp !== false }; } catch { return { date: true, budget: true, rsvp: true }; }
  });
  const [deskOffsets, setDeskOffsets] = useState<Record<string, DeskOffset>>(() => loadDeskPositionsForMode('wedding'));
  const deskOffsetsRef = useRef(deskOffsets);
  deskOffsetsRef.current = deskOffsets;
  const modeRefDesk = useRef(mode);
  modeRefDesk.current = mode;
  useEffect(() => { setDeskOffsets(loadDeskPositionsForMode(mode)); }, [mode]);
  const updateDeskOffsets = useCallback((next: Record<string, DeskOffset>) => { deskOffsetsRef.current = next; setDeskOffsets(next); }, []);
  const persistDeskOffsets = useCallback(() => {
    try {
      const all = JSON.parse(localStorage.getItem('aime_desk_positions') || '{}');
      all[modeRefDesk.current] = deskOffsetsRef.current;
      localStorage.setItem('aime_desk_positions', JSON.stringify(all));
    } catch { /* stockage plein */ }
  }, []);
  const updateWidgetVis = (k: 'date' | 'budget' | 'rsvp', v: boolean) => {
    setWidgetVis((prev) => {
      const next = { ...prev, [k]: v };
      try { localStorage.setItem('aime_desk_widgets', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const resetDeskLayout = () => {
    updateDeskOffsets({});
    const allTrue = { date: true, budget: true, rsvp: true };
    setWidgetVis(allTrue);
    try {
      localStorage.setItem('aime_desk_widgets', JSON.stringify(allTrue));
      const all = JSON.parse(localStorage.getItem('aime_desk_positions') || '{}');
      all[mode] = {};
      localStorage.setItem('aime_desk_positions', JSON.stringify(all));
    } catch { /* ignore */ }
  };
  const dockClearancePx = compactChrome ? 108 : 116;
  const dragProps = { offsets: deskOffsets, setOffsets: updateDeskOffsets, onPersist: persistDeskOffsets, areaRef: workspaceAreaRef, dockClearance: dockClearancePx };

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setFolderOpen(null);
        setLaunchpadOpen(false);
        setSpotlightOpen(false);
        setControlCenterOpen(false);
        setMenuOpen(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const badges: Partial<Record<AppId, number | string | null>> = {
    budget: budgetItems.filter((b) => Number(b.committed) > Number(b.planned)).length || null,
    contacts: contacts.filter((c) => c.attendance === 'pending').length || null,
    planning: tasks.filter((t) => t.status === 'todo' && t.priority === 'high').length || null,
  };

  const startTour = () => {
    setTourStep(0);
    openApp(TOUR_STEPS[0].appId);
  };

  const advanceTour = (dir: 1 | -1) => {
    if (tourStep === null) return;
    const next = tourStep + dir;
    if (next < 0 || next >= TOUR_STEPS.length) {
      setTourStep(null);
      notify('Visite terminée. Le bureau est à vous !', 'success');
      return;
    }
    setTourStep(next);
    openApp(TOUR_STEPS[next].appId);
  };

  const renderApp = (appId: AppId) => {
    switch (appId) {
      case 'overview':
        return <OverviewApp onOpenApp={(id) => openApp(id)} />;
      case 'budget':
        return <BudgetApp focusCreditNonce={creditFocusNonce} />;
      case 'seating':
        return <div className="rounded-[24px] bg-white/60 p-4"><SeatingChart /></div>;
      case 'planning':
        return <TasksApp variant="planning" />;
      case 'logistics':
        return <TasksApp variant="logistics" />;
      case 'vendors':
        return <VendorsApp initialTab="list" />;
      case 'briefs':
        return <VendorsApp initialTab="briefs" />;
      case 'contracts':
        return <VendorsApp initialTab="contracts" />;
      case 'contacts':
        return <ContactsApp key={contactIntent ? 'reminder' : 'contacts'} initialReminder={contactIntent} />;
      case 'website':
        return <WebsiteApp />;
      case 'album':
        return <AlbumApp />;
      case 'accessibility':
        return <AccessibilityPanel />;
      case 'causality':
        return <CausalityApp />;
      case 'aime':
        return <AimeFullApp />;
      default:
        return null;
    }
  };

  const dockExtraApps = spatial ? [] : openApps.filter((a) => !DOCK_APPS.includes(a) && a !== 'aime' && a !== 'accessibility');

  const spotlightResults = useMemo(() => {
    const q = spotlightQuery.trim().toLowerCase();
    const apps = ALL_APP_IDS.filter((id) => !q || `${getAppLabel(id, mode)} ${APP_META[id].description}`.toLowerCase().includes(q)).slice(0, 6);
    const people = q ? contacts.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 3) : [];
    return { apps, people };
  }, [spotlightQuery, mode, contacts]);

  const activeFolder = folders.find((f) => f.id === folderOpen);
  const showOverview = () => { setActiveApp(null); setFolderOpen(null); setMaximized(false); setMenuOpen(null); setLaunchpadOpen(false); reportContext('Vue d’ensemble', 'app-overview', APP_META.overview.description, 'overview'); };
  const showRole = (id: string) => { setActiveApp(null); setFolderOpen(id); setMenuOpen(null); setLaunchpadOpen(false); setMaximized(false); };
  const togglePresentation = () => { setSpatial(v => !v); setMaximized(false); setMenuOpen(null); setControlCenterOpen(false); setFolderOpen(null); };
  const spatialNavigation = <nav aria-label="Navigation du bureau" className="spatial-nav"><button type="button" aria-current={!activeFolder && (!activeApp || activeApp === 'overview') ? 'page' : undefined} onClick={showOverview}>Vue d’ensemble</button>{folders.map(f => <button key={f.id} type="button" aria-current={activeFolder?.id === f.id ? 'page' : undefined} onClick={() => showRole(f.id)}>{f.label}</button>)}</nav>;

  const wallpaperStyle = {
    backgroundColor: '#1e6fd9',
    backgroundImage: "url('/images/os-wallpaper.jpg')",
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };

  const menuBtnClass = 'rounded-md px-2.5 py-1 text-[12px] font-medium text-[#1d1d1f] hover:bg-black/[0.06]';
  const dropdownClass = 'absolute top-8 left-0 z-50 w-60 rounded-2xl border border-white/80 bg-white/95 p-1.5 shadow-xl backdrop-blur-2xl';
  const dropItemClass = 'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[12.5px] text-[#1d1d1f] hover:bg-[#0071e3] hover:text-white';

  return (
    <div
      ref={rootRef}
      className={`relative flex w-full flex-col overflow-hidden select-none ${embedded ? 'h-[700px] rounded-none sm:h-[780px]' : 'h-dvh rounded-none'}`}
      style={wallpaperStyle}
      onMouseDown={(e) => {
        // Close popovers when clicking bare wallpaper
        const el = e.target as HTMLElement;
        if (el.dataset.wallpaper === 'true') {
          setFolderOpen(null);
          setControlCenterOpen(false);
          setMenuOpen(null);
        }
      }}
    >
      {/* macOS / iOS top menu bar */}
      <div className={`relative z-50 flex ${spatial ? "h-12" : "h-9"} shrink-0 items-center justify-between border-b border-black/[0.07] bg-white px-2.5 sm:px-4`}>
        <div className="flex min-w-0 items-center gap-0.5 sm:gap-2">
          <button
            type="button"
            onClick={() => { setActiveApp(null); setMaximized(false); setFolderOpen(null); setMenuOpen(null); reportContext('Bureau AIME®', 'brand-home'); }}
            className="rounded-md px-2 text-[14px] font-bold tracking-tight text-[#1d1d1f]"
            aria-label="Bureau AIME®" 
          >
            AIME<sup className="ml-0.5 text-[9px] font-semibold text-[#0071e3]">®</sup>
          </button>
          {!embedded && (
            <button type="button" onClick={() => navigate(cadranHref)} data-testid="os-return-cadran" aria-label="Retour au cadran"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#131217] px-2 py-1 text-[11px] font-semibold text-white focus-visible:ring-2 focus-visible:ring-[#0071e3]">
              <ArrowLeft size={12} /> <span className="hidden sm:inline">Retour au </span>cadran
            </button>
          )}
          <span
            data-testid="os-source-badge"
            className={`shrink-0 rounded-full px-1.5 min-[380px]:px-2 py-0.5 text-[10px] font-semibold ${isDemoSandbox ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}
            title={isDemoSandbox ? 'Démonstration locale — mariage fictif Camille & Gabriel, aucune donnée réelle' : 'Espace personnel connecté à Supabase'}
          >
            {isDemoSandbox ? 'Démonstration' : 'Perso'}
          </span>
          {spatial && <div className="hidden lg:block">{spatialNavigation}</div>}
          <span className={`hidden max-w-[150px] truncate text-[12px] font-semibold text-[#1d1d1f] ${spatial ? "" : "sm:inline"}`}>
            {activeApp ? getAppLabel(activeApp, mode).split(' & ')[0] : 'Bureau'}
          </span>

          <div className={`relative hidden ${spatial ? "" : "md:block"}`}>
            <button type="button" onClick={() => setMenuOpen(menuOpen === 'file' ? null : 'file')} className={menuBtnClass}>Fichier</button>
            {menuOpen === 'file' && (
              <div className={dropdownClass}>
                {isDemoSandbox && (
                  <button type="button" className={dropItemClass} onClick={() => { setMenuOpen(null); resetLocalDemo(); }}>Réinitialiser la Démonstration</button>
                )}
                {!isDemoSandbox && (
                  <button type="button" className={dropItemClass} onClick={() => { setMenuOpen(null); setNewWorkspaceModalOpen(true); }}>Nouvel espace…</button>
                )}
                <button type="button" className={dropItemClass} onClick={() => openApp('contacts')}>Ouvrir Invitations</button>
                <button type="button" className={dropItemClass} onClick={() => openApp('budget')}>Ouvrir Budget</button>
                <button
                  type="button"
                  className={dropItemClass}
                  onClick={() => {
                    setMenuOpen(null);
                    downloadCsv('export-budget.csv', ['Poste', 'Prévu', 'Engagé', 'Payé'], budgetItems.map((b) => [b.label, b.planned, b.committed, b.paid]));
                  }}
                >
                  Exporter le budget (CSV)
                </button>
                <button type="button" className={dropItemClass} onClick={() => { setMenuOpen(null); navigate('/bureau'); }}>Ouvrir en plein écran</button>
              </div>
            )}
          </div>

          <div className="relative hidden md:block">
            <button type="button" onClick={() => setMenuOpen(menuOpen === 'view' ? null : 'view')} className={menuBtnClass}>{spatial ? "Options" : "Présentation"}</button>
            {menuOpen === 'view' && (
              <div className={dropdownClass}>
                <button type="button" className={dropItemClass} onClick={togglePresentation}>{spatial ? "Affichage à fenêtres" : "Affichage spatial"}</button>
                <button type="button" className={dropItemClass} onClick={() => { setMenuOpen(null); startTour(); }}>Visite guidée avec AIME</button>
                <button type="button" className={dropItemClass} onClick={() => { setMenuOpen(null); setLaunchpadOpen(true); }}>Launchpad (toutes les apps)</button>

                <button type="button" className={dropItemClass} onClick={() => { updateAccessibility({ reduceMotion: !accessibility.reduceMotion }); setMenuOpen(null); }}>
                  Animations réduites {accessibility.reduceMotion ? '✓' : ''}
                </button>
                <button type="button" className={dropItemClass} onClick={() => { updateAccessibility({ voiceGuide: !accessibility.voiceGuide }); setMenuOpen(null); }}>
                  Voix d’AIME {accessibility.voiceGuide ? '✓' : ''}
                </button>
              </div>
            )}
          </div>

          <div className={`relative hidden ${spatial ? "" : "lg:block"}`}>
            <button type="button" onClick={() => setMenuOpen(menuOpen === 'help' ? null : 'help')} className={menuBtnClass}>Aide</button>
            {menuOpen === 'help' && (
              <div className={dropdownClass}>
                <button type="button" className={dropItemClass} onClick={() => openApp('aime')}>Parler à AIME</button>
                <button type="button" className={dropItemClass} onClick={() => { setMenuOpen(null); setSpotlightOpen(true); }}>Recherche Spotlight <span className="opacity-60">⌘K</span></button>
                <button type="button" className={dropItemClass} onClick={() => openApp('accessibility')}>Réglages d’accessibilité</button>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">

          <button
            type="button"
            onClick={startTour}
            className={`hidden items-center gap-1 rounded-full bg-[#f5f5f7] px-2.5 py-1 text-[11px] font-semibold text-[#0071e3] hover:bg-blue-50 ${spatial ? "" : "sm:inline-flex"}`}
            aria-label="Lancer la visite guidée"
          >
            <Compass size={12} /> Visite guidée
          </button>
          <button type="button" onClick={() => setSpotlightOpen(true)} className="icon-only rounded-full p-1 text-[#1d1d1f] hover:bg-black/5" aria-label="Recherche Spotlight">
            <Search size={14} />
          </button>
          <button type="button" onClick={() => setControlCenterOpen((v) => !v)} className="icon-only rounded-full p-1 text-[#1d1d1f] hover:bg-black/5" aria-label="Centre de contrôle">
            <SlidersHorizontal size={14} />
          </button>
          <span className="hidden items-center gap-1.5 text-[12px] font-medium text-[#1d1d1f] sm:flex">
            {!spatial && now.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
            <strong className="font-semibold">{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</strong>
          </span>
        </div>
      </div>

      {spatial && <div className="relative z-40 shrink-0 border-b border-black/5 bg-white px-3 lg:hidden">{spatialNavigation}</div>}
      {/* Desktop workspace area */}
      <div ref={workspaceAreaRef} data-wallpaper="true" data-testid="os-desktop-wallpaper" className="relative flex-1 overflow-hidden">
        {spatial && <div className="spatial-viewport os-scroll" key={activeApp || folderOpen || 'overview'}>
          <div className="spatial-inner">
            {activeFolder ? <>
              <div className="spatial-tool-head"><h1 className="spatial-tool-title">{activeFolder.label}</h1><button type="button" className="spatial-back" onClick={showOverview}><ArrowLeft size={17} /> Vue d’ensemble</button></div>
              <div className="spatial-role-grid">{activeFolder.apps.map(id => <button type="button" key={id} className="spatial-card spatial-role-card" onClick={() => openApp(id)}><AppIcon appId={id} size={48} showLabel={false} /><span><strong>{APP_META[id].shortLabel}</strong></span></button>)}</div>
            </> : !activeApp || activeApp === 'overview' ? <SpatialOverview onOpenApp={openApp} onReminder={() => openApp('contacts', undefined, 'reminder')} /> :
              <section data-testid="spatial-tool"><div className="spatial-tool-head"><h1 className="spatial-tool-title">{getAppLabel(activeApp, mode)}</h1><button type="button" className="spatial-back" onClick={showOverview}><ArrowLeft size={17} /> Vue d’ensemble</button></div><div className="spatial-tool-body">{renderApp(activeApp)}</div></section>}
          </div>
        </div>}
        {/* Bureau classique : dossiers, applications, widgets personnalisables, dock et guide AIME — sans cadran */}
        {!spatial && (
        <div
          data-wallpaper="true"
          className={`absolute inset-0 z-[10] flex flex-col overflow-hidden px-3 pt-3 sm:px-5 ${activeApp || tourStep !== null ? 'pointer-events-none' : ''} transition-opacity duration-200 ${activeApp ? 'opacity-35' : 'opacity-100'}`}
          style={{ paddingBottom: dockClearancePx }}
          inert={activeApp !== null || tourStep !== null}
          aria-hidden={activeApp !== null || tourStep !== null}
        >
          <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 sm:gap-5">
            {/* Dossiers par rôle et applications essentielles */}
            <div className="flex flex-wrap items-start gap-x-2.5 gap-y-2 sm:gap-x-4">
              {folders.map((f) => (
                <DraggableDesktopItem key={f.id} itemKey={`folder:${f.id}`} {...dragProps}>
                  <button
                    type="button"
                    onClick={() => {
                      setFolderOpen(folderOpen === f.id ? null : f.id);
                      setCustomizeOpen(false);
                      reportContext(`Dossier ${f.label}`, `folder-${f.id}`, f.apps.map((a) => APP_META[a].shortLabel).join(', '));
                    }}
                    className="rounded-2xl p-1 transition hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                    aria-label={`Ouvrir le dossier ${f.label}`}
                    data-aime-label={`Dossier ${f.label}`}
                  >
                    <FolderIcon folder={f} size={compactChrome ? 48 : 58} />
                  </button>
                </DraggableDesktopItem>
              ))}
              {DESKTOP_TOP_APPS.map((appId) => (
                <DraggableDesktopItem key={appId} itemKey={`app:${appId}`} {...dragProps}>
                  <button
                    type="button"
                    onClick={() => openApp(appId)}
                    className="rounded-2xl p-1 focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                    aria-label={`Ouvrir ${APP_META[appId].label}`}
                    data-aime-label={APP_META[appId].label}
                  >
                    <AppIcon appId={appId} size={compactChrome ? 48 : 58} badge={appId === 'aime' ? null : badges[appId]} />
                  </button>
                </DraggableDesktopItem>
              ))}
            </div>

            {/* Widgets personnalisables et commande d’organisation */}
            <div className="flex max-w-full flex-wrap items-center justify-end gap-2" aria-label="Widgets du bureau">
              {widgetVis.date && (
                <DraggableDesktopItem itemKey="widget:date" {...dragProps}>
                  <button type="button" onClick={() => openApp('overview')} className="flex items-center gap-2 rounded-2xl bg-[#f5f5f7] px-3 py-2 text-left ring-1 ring-black/[0.05] transition hover:bg-[#ececf0]" data-aime-label="Widget date et compte à rebours">
                    <span className="text-[17px] font-bold leading-none text-[#1d1d1f]">{workspace?.event_date ? workspace.event_date.slice(8, 10) : '—'}</span>
                    <span className="text-[12px] font-semibold text-[#ff5a5f]">{(() => { const d = daysUntil(workspace?.event_date || ''); return d !== null && d >= 0 ? `J-${d}` : 'Date'; })()}</span>
                  </button>
                </DraggableDesktopItem>
              )}
              {widgetVis.budget && (
                <DraggableDesktopItem itemKey="widget:budget" {...dragProps}>
                  <button type="button" onClick={() => openApp('budget')} className="rounded-2xl bg-[#f5f5f7] px-3 py-2 text-left ring-1 ring-black/[0.05] transition hover:bg-[#ececf0]" data-aime-label="Widget budget en direct">
                    <span className="block text-[10.5px] font-semibold text-emerald-700">Budget</span>
                    <span className="block text-[14px] font-bold text-[#1d1d1f]">{eur(Number(workspace?.budget_total || 0))}</span>
                  </button>
                </DraggableDesktopItem>
              )}
              {widgetVis.rsvp && (
                <DraggableDesktopItem itemKey="widget:rsvp" {...dragProps}>
                  <button type="button" onClick={() => openApp('contacts')} className="rounded-2xl bg-[#f5f5f7] px-3 py-2 text-left ring-1 ring-black/[0.05] transition hover:bg-[#ececf0]" data-aime-label="Widget RSVP en direct">
                    <span className="block text-[10.5px] font-semibold text-rose-600">Confirmés</span>
                    <span className="block text-[14px] font-bold text-[#1d1d1f]">{contacts.filter((c) => c.attendance === 'confirmed').length}<span className="font-normal text-[#6e6e73]">/{contacts.length}</span></span>
                  </button>
                </DraggableDesktopItem>
              )}
              <button
                type="button"
                onClick={() => setCustomizeOpen((v) => !v)}
                aria-expanded={customizeOpen}
                aria-label="Personnaliser le bureau"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-[12px] font-semibold text-[#1d1d1f] shadow-sm ring-1 ring-black/10 transition hover:bg-[#f5f5f7]"
                data-testid="open-customizer"
              >
                <SlidersHorizontal size={13} /> Personnaliser
              </button>
            </div>
          </div>

          {/* Espace central libre et personnalisable — aucun cadran, aucune barre superposée */}
          <div className="pointer-events-none relative flex min-h-0 flex-1 items-end justify-center pb-1" data-testid="os-free-center">
            <p className="pointer-events-none rounded-full bg-white/85 px-3 py-1 text-center text-[12px] text-[#1d1d1f] backdrop-blur-sm">
              Espace central libre · touchez un dossier pour commencer, ou « Personnaliser » pour organiser icônes et widgets.
            </p>
          </div>
        </div>

        )}
        {/* Panneau de personnalisation du bureau */}
        {!spatial && customizeOpen && !activeApp && (
          <div className="absolute top-14 right-3 z-30 w-[300px] max-w-[calc(100%-24px)] rounded-[26px] border border-black/10 bg-white p-4 shadow-xl" role="dialog" aria-label="Personnaliser le bureau" data-testid="customize-popover">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#1d1d1f]">Personnaliser le bureau</h3>
              <button type="button" onClick={() => setCustomizeOpen(false)} className="icon-only rounded-full p-1 hover:bg-[#f5f5f7]" aria-label="Fermer la personnalisation"><X size={15} /></button>
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#6e6e73]">Cochez les widgets affichés, ou déplacez directement les icônes et les widgets à la souris ou au doigt.</p>
            <div className="mt-3 space-y-2">
              {([
                ['date', 'Compte à rebours / date'],
                ['budget', 'Budget du mariage'],
                ['rsvp', 'Confirmations RSVP'],
              ] as const).map(([k, lbl]) => (
                <label key={k} className="flex items-center justify-between rounded-xl bg-[#f5f5f7] px-3 py-2 text-[13px] font-medium text-[#1d1d1f]">
                  <span>{lbl}</span>
                  <input type="checkbox" checked={widgetVis[k]} onChange={(e) => updateWidgetVis(k, e.target.checked)} className="h-4 w-4 accent-[#0071e3]" aria-label={lbl} />
                </label>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={resetDeskLayout} className="rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0071e3] ring-1 ring-[#0071e3]/30">Réinitialiser la disposition</button>
              {isDemoSandbox && (
                <button type="button" onClick={() => { resetLocalDemo(); setCustomizeOpen(false); }} className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-[12px] font-medium text-[#1d1d1f]">Données démo initiales</button>
              )}
            </div>
          </div>
        )}

        {/* Loading overlay */}
        {loading && !workspace && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-white/40 backdrop-blur-md">
            <Loader2 size={30} className="animate-spin text-[#0071e3]" />
            <p className="mt-3 text-[14px] font-medium text-[#1d1d1f]">Synchronisation de votre bureau…</p>
          </div>
        )}

        {/* Error overlay */}
        {error && !workspace && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-white/60 p-4 backdrop-blur-md">
            <div className="max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl" role="alert">
              <p className="text-[16px] font-semibold text-[#1d1d1f]">Connexion impossible</p>
              <p className="mt-2 text-[13px] leading-relaxed text-[#6e6e73]">{error}</p>
              <p className="mt-1.5 text-[11.5px] text-[#86868b]">Vos données enregistrées ne sont pas supprimées.</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => { void refresh(false); }}
                  disabled={loading}
                  data-testid="retry-connection"
                  className="apple-pill inline-flex items-center gap-2 px-5 py-2.5 text-[13px] disabled:opacity-60"
                >
                  {loading && <Loader2 size={14} className="animate-spin" />}
                  {loading ? 'Connexion…' : 'Réessayer'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = mode === 'universal' ? 'studio-lumiere' : 'mariage-camille-leo';
                    switchWorkspace(target);
                    if (target === workspaceSlug) void refresh(false);
                  }}
                  disabled={loading}
                  className="rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[12.5px] font-medium text-[#0071e3] hover:bg-blue-50 disabled:opacity-60"
                >
                  Ouvrir l’espace principal
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active App Window */}
        {!spatial && activeApp && (
          <motion.div
            key={activeApp}
            initial={accessibility.reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={accessibility.reduceMotion ? { duration: 0.05 } : { type: 'spring', stiffness: 420, damping: 32 }}
            className={`liquid-window absolute z-20 flex flex-col overflow-hidden rounded-[22px] ${
              maximized ? 'inset-0' : 'inset-1.5 sm:inset-3 bottom-[100px] sm:bottom-[112px] mx-auto max-w-[1120px]'
            }`}
          >
            {/* Window title bar */}
            <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] bg-white/90 px-3 sm:px-4">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => closeWindow(activeApp)} className="icon-only h-3 w-3 rounded-full bg-[#ff5f57] ring-1 ring-black/10" aria-label="Fermer la fenêtre" title="Fermer" />
                <button type="button" onClick={() => { setActiveApp(null); }} className="icon-only h-3 w-3 rounded-full bg-[#febc2e] ring-1 ring-black/10" aria-label="Réduire la fenêtre dans le dock" title="Réduire dans le dock" />
                <button type="button" onClick={() => setMaximized((m) => !m)} className="icon-only h-3 w-3 rounded-full bg-[#28c840] ring-1 ring-black/10" aria-label={maximized ? 'Restaurer la fenêtre' : 'Agrandir la fenêtre'} title={maximized ? 'Restaurer' : 'Agrandir'} />
              </div>
              <div className="flex min-w-0 items-center gap-2">
                <AppIcon appId={activeApp} size={22} showLabel={false} />
                <p className="truncate text-[12.5px] font-semibold text-[#1d1d1f]">{getAppLabel(activeApp, mode)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                {embedded && (
                  <button type="button" onClick={() => navigate(`/bureau?app=${activeApp}`)} className="icon-only hidden rounded-lg px-2 py-1 text-[11px] text-[#0071e3] hover:bg-blue-50 sm:block">
                    Plein écran
                  </button>
                )}
                {maximized && (
                  <button type="button" onClick={() => setMaximized(false)} className="icon-only text-[11px] text-[#6e6e73]">Quitter</button>
                )}
              </div>
            </div>

            {/* Open apps switcher tabs */}
            {openApps.length > 1 && (
              <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-black/[0.05] bg-[#f5f5f7] px-3 py-1.5">
                {openApps.map((id) => (
                  <div key={id} className={`flex shrink-0 items-center rounded-full text-[11px] font-medium transition ${id === activeApp ? 'bg-white text-[#1d1d1f] shadow-sm ring-1 ring-black/5' : 'text-[#6e6e73] hover:bg-white/60'}`}>
                    <button type="button" onClick={() => openApp(id)} className="py-1 pr-1.5 pl-2.5">
                      {APP_META[id].shortLabel}
                    </button>
                    <button type="button" onClick={() => closeWindow(id)} className="icon-only rounded-full py-1 pr-2 text-[#86868b] hover:text-red-500" aria-label={`Fermer ${APP_META[id].shortLabel}`}>
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Window body */}
            <div className="os-scroll relative flex-1 overflow-y-auto bg-[#f5f5f7]/95 p-3.5 sm:p-5">
              {loading && (
                <div className="pointer-events-none absolute top-2 right-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10.5px] font-medium text-[#0071e3] shadow-sm">
                  <Loader2 size={11} className="animate-spin" /> Synchronisation…
                </div>
              )}
              {renderApp(activeApp)}
            </div>

          </motion.div>
        )}

        {/* Folder expanded popover (iOS style) */}
        {!spatial && activeFolder && !activeApp && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/10 p-4 backdrop-blur-[3px]" onClick={() => setFolderOpen(null)}>
            <div className="soft-in liquid-glass relative w-full max-w-[420px] rounded-[36px] p-6 sm:p-8" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Dossier ${activeFolder.label}`}>
              <button type="button" onClick={() => setFolderOpen(null)} className="icon-only absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-[#1d1d1f] hover:bg-black/10" aria-label="Fermer le dossier">
                <X size={16} />
              </button>
              <div className="flex items-center gap-2.5">
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: activeFolder.color }} />
                <h3 className="sf-title text-[24px] text-[#1d1d1f]">{activeFolder.label}</h3>
              </div>
              <p className="mt-1 text-[12px] text-[#6e6e73]">{activeFolder.apps.length} applications rangées par usage · synchronisées</p>
              <div className="mt-6 grid grid-cols-4 gap-3">
                {activeFolder.apps.map((appId) => (
                  <button
                    key={appId}
                    type="button"
                    onClick={() => openApp(appId)}
                    className="rounded-2xl py-2 transition hover:bg-white/50"
                    aria-label={`Ouvrir ${getAppLabel(appId, mode)}`}
                    data-aime-label={APP_META[appId].label}
                  >
                    <AppIcon appId={appId} size={56} badge={badges[appId]} labelOverride={APP_META[appId].shortLabel} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Launchpad */}
        {launchpadOpen && (
          <div role="dialog" aria-modal="true" aria-label="Launchpad" className="absolute inset-0 z-30 overflow-y-auto bg-white/75 p-5 backdrop-blur-2xl sm:p-8" onClick={(e) => { if (e.target === e.currentTarget) setLaunchpadOpen(false); }}>
            <div className="mx-auto max-w-4xl">
              <div className="flex items-center justify-between gap-3">
                <div className="relative mx-auto w-full max-w-xs">
                  <Search size={14} className="absolute top-1/2 left-3 -translate-y-1/2 text-[#6e6e73]" />
                  <input
                    type="search"
                    placeholder="Rechercher une app…"
                    value={spotlightQuery}
                    onChange={(e) => setSpotlightQuery(e.target.value)}
                    className="w-full rounded-xl bg-white/80 py-2 pr-3 pl-8 text-[13px] shadow-sm ring-1 ring-black/10 outline-none focus:ring-[#0071e3]"
                    aria-label="Rechercher une application"
                  />
                </div>
                <button type="button" onClick={() => setLaunchpadOpen(false)} className="rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-[#1d1d1f] shadow-sm ring-1 ring-black/10" aria-label="Fermer le Launchpad">Fermer</button>
                <button type="button" onClick={() => setLaunchpadOpen(false)} className="icon-only rounded-full bg-white p-2 shadow" aria-label="Fermer le Launchpad">
                  <X size={18} />
                </button>
              </div>
              <div className="mt-8 grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-5 md:grid-cols-7">
                {ALL_APP_IDS.filter((id) => !spotlightQuery || getAppLabel(id, mode).toLowerCase().includes(spotlightQuery.toLowerCase())).map((id) => (
                  <button key={id} type="button" onClick={() => openApp(id)} className="flex justify-center rounded-2xl p-1 hover:bg-white/50">
                    <AppIcon appId={id} size={62} labelOverride={APP_META[id].shortLabel} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

<FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} surface="bureau" contextLabel={activeApp ? `Bureau — ${getAppLabel(activeApp, mode)}` : 'Bureau classique'} />

        {/* Spotlight */}
        {spotlightOpen && (
          <div className="absolute inset-0 z-40 flex items-start justify-center bg-black/15 pt-14 backdrop-blur-[4px]" onClick={() => setSpotlightOpen(false)}>
            <div className="soft-in w-[calc(100%-32px)] max-w-lg overflow-hidden rounded-[24px] border border-white/80 bg-white/95 shadow-2xl backdrop-blur-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Recherche Spotlight">
              <div className="flex items-center gap-3 border-b border-black/8 px-4 py-3.5">
                <Search size={20} className="text-[#6e6e73]" />
                <input
                  autoFocus
                  type="text"
                  value={spotlightQuery}
                  onChange={(e) => setSpotlightQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (spotlightResults.apps[0]) openApp(spotlightResults.apps[0]);
                      else if (spotlightResults.people[0]) openApp('contacts', spotlightResults.people[0].name);
                    }
                  }}
                  placeholder="Spotlight : budget, RSVP, traiteur, Mamie…"
                  aria-label="Rechercher une application ou un contact"
                  className="flex-1 bg-transparent text-[16px] text-[#1d1d1f] outline-none placeholder:text-[#86868b]"
                />
                <kbd className="rounded bg-black/5 px-2 py-1 text-[10px] text-[#6e6e73]">Échap</kbd>
              </div>
              <div className="max-h-72 overflow-y-auto p-2">
                {spotlightResults.apps.map((id) => (
                  <button key={id} type="button" onClick={() => openApp(id)} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-[#0071e3] hover:text-white group">
                    <div className="flex items-center gap-3">
                      <AppIcon appId={id} size={30} showLabel={false} />
                      <div>
                        <p className="text-[13.5px] font-semibold">{getAppLabel(id, mode)}</p>
                        <p className="text-[11px] text-[#6e6e73] group-hover:text-white/80">{APP_META[id].description}</p>
                      </div>
                    </div>
                    <ChevronRight size={15} />
                  </button>
                ))}
                {spotlightResults.people.map((c) => (
                  <button key={c.id} type="button" onClick={() => openApp('contacts', c.name)} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] hover:bg-[#0071e3] hover:text-white group">
                    <span>{c.name} <span className="text-[11px] text-[#6e6e73] group-hover:text-white/80">· {c.group_name}</span></span>
                    <span className="text-[10.5px] text-[#0071e3] group-hover:text-white">Ouvrir dans Contacts</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Control Center */}
        {controlCenterOpen && (
          <div className="soft-in absolute top-2 right-2 z-40 w-[300px] max-w-[calc(100%-16px)] rounded-[28px] border border-white/80 bg-white/90 p-4 shadow-2xl backdrop-blur-2xl">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-semibold text-[#1d1d1f]">Centre de contrôle</p>
              <button type="button" onClick={() => setControlCenterOpen(false)} className="icon-only rounded-full p-1 hover:bg-black/5" aria-label="Fermer le centre de contrôle"><X size={14} /></button>
            </div>
            <button type="button" className="mt-3 w-full rounded-xl bg-[#f5f5f7] p-2.5 text-[13px] font-semibold" onClick={togglePresentation}>{spatial ? "Affichage à fenêtres" : "Affichage spatial"}</button>
            <div className="mt-3 rounded-2xl bg-[#f5f5f7] p-3">
              <p className="text-[10.5px] font-semibold text-[#6e6e73] uppercase">Espace actif</p>
              <select
                value={workspace?.slug || ''}
                onChange={(e) => switchWorkspace(e.target.value)}
                className="mt-1.5 w-full rounded-xl bg-white px-2.5 py-2 text-[12px] font-medium text-[#1d1d1f] ring-1 ring-black/10 outline-none"
                aria-label="Choisir un espace de travail"
              >
                <option value={workspace?.slug || ''}>{workspace?.name || 'Camille & Gabriel'}</option>
              </select>
              <button
                type="button"
                onClick={() => { setControlCenterOpen(false); setNewWorkspaceModalOpen(true); }}
                className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl bg-white py-2 text-[11.5px] font-semibold text-[#0071e3] ring-1 ring-[#0071e3]/20 hover:bg-blue-50"
              >
                <Plus size={13} /> Créer un nouvel espace
              </button>
              <button
                type="button"
                onClick={() => { setControlCenterOpen(false); setFeedbackOpen(true); }}
                className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl bg-white py-2 text-[11.5px] font-semibold text-[#1d1d1f] ring-1 ring-black/10 hover:bg-[#f5f5f7]"
                data-testid="os-open-feedback"
              >
                Envoyer une remarque / un problème
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateAccessibility({ fontScale: accessibility.fontScale >= 1.2 ? 1 : accessibility.fontScale === 1 ? 1.1 : 1.2 })}
                className={`rounded-2xl p-3 text-left text-[11.5px] font-semibold transition ${accessibility.fontScale > 1 ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}
              >
                Taille texte<br /><span className="text-[10.5px] font-normal opacity-80">{Math.round(accessibility.fontScale * 100)} %</span>
              </button>
              <button
                type="button"
                onClick={() => updateAccessibility({ highContrast: !accessibility.highContrast })}
                className={`rounded-2xl p-3 text-left text-[11.5px] font-semibold transition ${accessibility.highContrast ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}
              >
                Contraste<br /><span className="text-[10.5px] font-normal opacity-80">{accessibility.highContrast ? 'Renforcé' : 'Standard'}</span>
              </button>
              <button
                type="button"
                onClick={() => updateAccessibility({ voiceGuide: !accessibility.voiceGuide })}
                className={`rounded-2xl p-3 text-left text-[11.5px] font-semibold transition ${accessibility.voiceGuide ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}
              >
                Voix AIME<br /><span className="text-[10.5px] font-normal opacity-80">{accessibility.voiceGuide ? 'Activée' : 'Coupée'}</span>
              </button>
              <button
                type="button"
                onClick={() => updateAccessibility({ reduceMotion: !accessibility.reduceMotion })}
                className={`rounded-2xl p-3 text-left text-[11.5px] font-semibold transition ${accessibility.reduceMotion ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}
              >
                Animations<br /><span className="text-[10.5px] font-normal opacity-80">{accessibility.reduceMotion ? 'Réduites' : 'Fluides'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Guided tour overlay */}
        {tourStep !== null && (
          <div className="soft-in liquid-glass absolute bottom-28 left-3 z-40 w-[calc(100%-24px)] max-w-sm rounded-[26px] p-4 sm:left-5 sm:bottom-28 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AimeOrbVisual size={28} active />
                <span className="text-[11px] font-bold tracking-wide text-[#7c3aed] uppercase">Visite guidée AIME</span>
              </div>
              <button type="button" onClick={() => setTourStep(null)} className="icon-only text-[#6e6e73] hover:text-[#1d1d1f]" aria-label="Quitter la visite"><X size={15} /></button>
            </div>
            <h4 className="mt-2.5 text-[15px] font-semibold text-[#1d1d1f]">{TOUR_STEPS[tourStep].title}</h4>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#424245]">{TOUR_STEPS[tourStep].body}</p>
            <div className="mt-3.5 flex items-center justify-between">
              <div className="flex gap-1">
                {TOUR_STEPS.map((_, i) => (
                  <span key={i} className={`h-1.5 rounded-full transition-all ${i === tourStep ? 'w-5 bg-[#0071e3]' : 'w-1.5 bg-black/15'}`} />
                ))}
              </div>
              <button type="button" onClick={() => advanceTour(1)} className="apple-pill inline-flex items-center gap-1 px-3.5 py-1.5 text-[12px]">
                {tourStep === TOUR_STEPS.length - 1 ? 'Terminer' : 'Suivant'} <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}

        {/* Dock */}
        {!maximized && (
          <div className="pointer-events-none absolute right-0 bottom-2.5 left-0 z-30 flex justify-center px-2 sm:bottom-3">
            <div
              ref={dockRef}
              onPointerMove={handleDockMove}
              onPointerLeave={e => resetDock(e.currentTarget)}
              onPointerCancel={e => resetDock(e.currentTarget)}
              onTouchStart={(e) => { const t = e.touches[0]; dockTouchRef.current = { x: t ? t.clientX : 0, moved: false }; }}
              onTouchMove={(e) => { const t = e.touches[0]; if (t && Math.abs(t.clientX - dockTouchRef.current.x) > 8) dockTouchRef.current.moved = true; }}
              onClickCapture={(e) => {
                if (dockTouchRef.current.moved) {
                  e.preventDefault();
                  e.stopPropagation();
                  dockTouchRef.current.moved = false;
                }
              }}
              className="os-dock pointer-events-auto min-w-0 max-w-full rounded-[26px] border border-[#d2d2d7] bg-[#f5f5f7] shadow-[0_14px_38px_rgba(18,40,60,0.10)] no-scrollbar"
              aria-label="Dock"
            >
              <div className="dock-row relative flex w-max items-end gap-1.5 px-2.5 pt-4 pb-2.5 sm:gap-2.5 sm:px-3.5 sm:pt-4 sm:pb-3">
              {/* Launchpad icon */}
              <button
                type="button"
                onClick={() => { setActiveApp(null); setLaunchpadOpen(true); }}
                className="group relative flex shrink-0 flex-col items-center"
                aria-label="Launchpad : toutes les applications"
                title="Toutes les applications"
              >
                <span className="squircle-icon flex h-11 w-11 items-center justify-center bg-[#6e6e73] text-white sm:h-12 sm:w-12">
                  <Grid3X3 size={24} strokeWidth={2} />
                </span>
              </button>

              {DOCK_APPS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (spatial && id === 'overview') showOverview();
                    else if (activeApp === id) setActiveApp(null);
                    else openApp(id);
                  }}
                  className="group relative flex shrink-0 flex-col items-center"
                  aria-label={`Ouvrir ${APP_META[id].label}`}
                  title={getAppLabel(id, mode)}
                  data-aime-label={`Dock : ${getAppLabel(id, mode)}`}
                >
                  <span className="pointer-events-none absolute -top-9 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-[#1d1d1f] opacity-0 shadow-md ring-1 ring-black/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                    {getAppLabel(id, mode).split(' & ')[0]}
                  </span>
                  <AppIcon appId={id} size={48} showLabel={false} badge={badges[id]} />
                  {(activeApp === id || openApps.includes(id)) && (
                    <span className={`absolute -bottom-1.5 h-1 w-1 rounded-full ${activeApp === id ? 'bg-[#0071e3]' : 'bg-black/35'}`} />
                  )}
                </button>
              ))}

              {dockExtraApps.length > 0 && (
                <>
                  <span className="mx-0.5 h-9 w-px shrink-0 self-center bg-black/15" />
                  {dockExtraApps.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => (activeApp === id ? setActiveApp(null) : openApp(id))}
                      className="shrink-0"
                      aria-label={`Ouvrir ${APP_META[id].label}`}
                    >
                      <AppIcon appId={id} size={46} showLabel={false} />
                    </button>
                  ))}
                </>
              )}

              <span className="mx-0.5 h-9 w-px shrink-0 self-center bg-black/15" />

              <button
                type="button"
                onClick={() => (activeApp === 'accessibility' ? setActiveApp(null) : openApp('accessibility'))}
                className="shrink-0"
                aria-label="Ouvrir Accessibilité"
                title="Accessibilité"
              >
                <AppIcon appId="accessibility" size={48} showLabel={false} />
              </button>
              </div>
            </div>
          </div>
        )}

        {/* Decorative status icons bottom left */}
        <div className={`pointer-events-none absolute bottom-2 left-3 z-30 hidden items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#424245] ring-1 ring-black/[0.07] ${spatial ? "" : "lg:flex"}`}>
          <Wifi size={12} /> <BatteryCharging size={14} /> <span data-testid="os-sync-status">{isDemoSandbox ? 'Démonstration locale' : (error || !browserOnline) ? 'Connexion indisponible' : loading ? 'Connexion…' : workspace ? 'Chiffré et synchronisé' : 'Non synchronisé'}</span>
        </div>
        {vendors.length > 0 && <span className="sr-only">{vendors.length} prestataires synchronisés</span>}
      </div>
    </div>
  );
}
