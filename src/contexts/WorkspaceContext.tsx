import { editorials } from '../lib/editorials';
import { PUBLIC_UNIVERSE_ROUTES, isUniverseId, setActiveUniverse, type UniverseId } from '../lib/universes';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type {
  AccessibilitySettings,
  AimeAction,
  AimeContext,
  AimeMessage,
  AppId,
  BudgetItem,
  Contact,
  LoanScenario,
  MediaItem,
  PropagationEvent,
  PropagationResult,
  TaskItem,
  ToastItem,
  Vendor,
  Workspace,
  WorkspaceMode,
} from '../types';
import { getContextualGuidance, getSuggestedPrompts } from '../lib/aimeGuidance';
import {
  LOCAL_DEMO_UNIVERSAL_SLUG,
  LOCAL_DEMO_WEDDING_SLUG,
  getPersonalToken,
  isLocalDemoMode,
  isWorkspaceApiPath,
  localDemoApiFetch,
  resetLocalDemoStore,
  setLocalDemoMode,
} from '../lib/localDemoStore';

const CANONICAL_SLUGS: Record<WorkspaceMode, string> = {
  wedding: 'mariage-camille-leo',
  universal: 'studio-lumiere',
};

const PUBLIC_EDITORIAL_ROUTES = new Set(['/', ...editorials.map(page => page.href), ...PUBLIC_UNIVERSE_ROUTES]);
export const isPublicEditorialRoute = (pathname: string) => PUBLIC_EDITORIAL_ROUTES.has(pathname.toLowerCase().replace(/\/+$/, '') || '/');

const DEFAULT_A11Y: AccessibilitySettings = {
  fontScale: 1,
  highContrast: false,
  reduceMotion: false,
  voiceGuide: false,
  simplified: false,
  largeTargets: false,
};

export class ApiRequestError extends Error {
  status: number;
  retriable: boolean;
  constructor(message: string, status: number, retriable: boolean) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.retriable = retriable;
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function humanizeNetworkMessage(raw: string): string {
  if (/Cannot read|is null|is undefined|Unexpected token|JSON\.parse|Failed to fetch|NetworkError/i.test(raw)) {
    return 'Connexion au serveur impossible : la réponse du serveur est invalide ou le réseau est indisponible. Cliquez sur Réessayer pour relancer la connexion.';
  }
  return raw;
}

async function apiFetch(url: string, init?: RequestInit, options?: { retries?: number }): Promise<unknown> {
  const isWsApi = isWorkspaceApiPath(url);
  // Mode DÉMONSTRATION locale : aucune requête réseau vers les API d’espace, tout est calculé en mémoire locale.
  if (isWsApi && isLocalDemoMode()) {
    try {
      return await localDemoApiFetch(url, init);
    } catch (err) {
      throw new ApiRequestError(err instanceof Error ? err.message : 'Erreur dans le bac à sable local.', 400, false);
    }
  }
  const method = (init?.method || 'GET').toUpperCase();
  // Ne jamais répéter automatiquement une mutation (POST/PUT) pour éviter tout doublon d’écriture.
  const maxAttempts = method === 'GET' ? Math.max(1, (options?.retries ?? 2) + 1) : 1;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const base = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
      const finalUrl = base && url.startsWith('/') ? `${base}${url}` : url;
      const res = await fetch(finalUrl, {
        ...init,
        method,
        cache: method === 'GET' ? 'no-store' : init?.cache,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(isWsApi && getPersonalToken() ? { Authorization: `Bearer ${getPersonalToken()}` } : {}),
          ...(init?.headers || {}),
        },
      });
      const text = await res.text();
      let payload: unknown = null;
      if (text && text.trim()) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = null;
        }
      }

      if (!res.ok) {
        const serverMsg = payload && typeof payload === 'object' ? (payload as { error?: unknown }).error : null;
        const detail = typeof serverMsg === 'string' && serverMsg.trim() ? serverMsg : '';
        const friendly = res.status >= 500 || res.status === 429
          ? `Le serveur est momentanément indisponible (${res.status}) — la base de données se réveille peut-être.${detail ? ` (${detail.slice(0, 90)})` : ''} Vous pouvez réessayer dans un instant.`
          : detail || `Erreur de connexion (HTTP ${res.status}).`;
        const retriable = res.status >= 500 || res.status === 408 || res.status === 429;
        throw new ApiRequestError(humanizeNetworkMessage(friendly), res.status, retriable);
      }

      // Garde-fou principal : un 200 vide, HTML ou "null" n’est jamais renvoyé tel quel à l’appelant.
      if (payload === null || typeof payload !== 'object') {
        throw new ApiRequestError('Le serveur a répondu sans données JSON valides (réponse vide ou non JSON).', res.status || 502, true);
      }

      return payload;
    } catch (err) {
      const normalized = err instanceof ApiRequestError
        ? err
        : new ApiRequestError(
            err instanceof Error ? humanizeNetworkMessage(err.message) : 'Connexion au serveur impossible.',
            0,
            true
          );
      lastError = normalized;
      const shouldRetry = method === 'GET' && normalized.retriable && attempt < maxAttempts;
      if (!shouldRetry) break;
      await sleep(700 * attempt);
    }
  }

  throw lastError || new Error('Connexion au serveur impossible.');
}

export interface WorkspaceBundle {
  workspace: Workspace | null;
  budgetItems: BudgetItem[];
  contacts: Contact[];
  tasks: TaskItem[];
  vendors: Vendor[];
  loanScenarios: LoanScenario[];
  events: PropagationEvent[];
  media: MediaItem[];
  messages: AimeMessage[];
}

async function fetchWorkspaceBundle(slug: string, options?: { retries?: number; publicRsvp?: boolean }): Promise<WorkspaceBundle> {
  const pub = options?.publicRsvp ? '&publicRsvp=1' : '';
  const raw = (await apiFetch(`/api/workspace?slug=${encodeURIComponent(slug)}&_ts=${Date.now()}${pub}`, undefined, options)) as Record<string, unknown>;
  if (!raw || typeof raw !== 'object' || !('workspace' in raw)) {
    throw new ApiRequestError('Données de l’espace incomplètes dans la réponse du serveur.', 502, true);
  }
  const workspace = (raw.workspace && typeof raw.workspace === 'object') ? (raw.workspace as Workspace) : null;
  return {
    workspace,
    budgetItems: Array.isArray(raw.budgetItems) ? (raw.budgetItems as BudgetItem[]) : [],
    contacts: Array.isArray(raw.contacts) ? (raw.contacts as Contact[]) : [],
    tasks: Array.isArray(raw.tasks) ? (raw.tasks as TaskItem[]) : [],
    vendors: Array.isArray(raw.vendors) ? (raw.vendors as Vendor[]) : [],
    loanScenarios: Array.isArray(raw.loanScenarios) ? (raw.loanScenarios as LoanScenario[]) : [],
    events: Array.isArray(raw.events) ? (raw.events as PropagationEvent[]) : [],
    media: Array.isArray(raw.media) ? (raw.media as MediaItem[]) : [],
    messages: Array.isArray(raw.messages) ? (raw.messages as AimeMessage[]) : [],
  };
}

interface CreateWorkspaceInput {
  name: string;
  subtitle?: string;
  mode: WorkspaceMode;
  event_date?: string;
  location?: string;
  headcount?: number;
  budget_total?: number;
  owner_name?: string;
  universe?: UniverseId;
  preferred_role?: string;
}

interface WorkspaceContextValue {
  mode: WorkspaceMode;
  dataSource: 'local-demo' | 'personal';
  isDemoSandbox: boolean;
  enterLocalDemo: () => void;
  enterPersonalWorkspace: (slug: string) => void;
  resetLocalDemo: () => void;
  workspaceSlug: string;
  workspace: Workspace | null;
  workspacesList: Workspace[];
  budgetItems: BudgetItem[];
  contacts: Contact[];
  tasks: TaskItem[];
  vendors: Vendor[];
  loanScenarios: LoanScenario[];
  events: PropagationEvent[];
  media: MediaItem[];
  messages: AimeMessage[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: (silent?: boolean) => Promise<void>;
  switchMode: (mode: WorkspaceMode) => void;
  switchWorkspace: (slug: string) => void;
  createWorkspace: (input: CreateWorkspaceInput) => Promise<Workspace>;
  lastPropagation: PropagationResult | null;
  updateWorkspace: (patch: Partial<Workspace>, sourceApp?: string) => Promise<PropagationResult | null>;
  addBudgetItem: (item: Partial<BudgetItem>) => Promise<void>;
  updateBudgetItem: (id: number, patch: Partial<BudgetItem>) => Promise<void>;
  deleteBudgetItem: (id: number) => Promise<void>;
  addContact: (item: Partial<Contact>) => Promise<void>;
  updateContact: (id: number, patch: Partial<Contact>) => Promise<void>;
  deleteContact: (id: number) => Promise<void>;
  addTask: (item: Partial<TaskItem> | { items: Partial<TaskItem>[] }) => Promise<void>;
  updateTask: (id: number, patch: Partial<TaskItem>) => Promise<void>;
  deleteTask: (id: number) => Promise<void>;
  addVendor: (item: Partial<Vendor>) => Promise<void>;
  updateVendor: (id: number, patch: Partial<Vendor>) => Promise<void>;
  deleteVendor: (id: number) => Promise<void>;
  saveLoanScenario: (scenario: Partial<LoanScenario>) => Promise<void>;
  deleteLoanScenario: (id: number) => Promise<void>;
  addMedia: (item: Partial<MediaItem>) => Promise<void>;
  uploadPhoto: (file: File) => Promise<string>;
  deleteMedia: (id: number) => Promise<void>;

  aimeContext: AimeContext;
  guidance: string;
  suggestedPrompts: string[];
  aimeOpen: boolean;
  setAimeOpen: (open: boolean) => void;
  embeddedOsWindowInView: boolean;
  setEmbeddedOsWindowInView: (v: boolean) => void;
  aimeSending: boolean;
  sendAimeMessage: (text: string, options?: Record<string, unknown>) => Promise<void>;
  clearAimeMessages: () => Promise<void>;
  runAimeAction: (action: AimeAction) => void;
  reportContext: (label: string, key?: string, detail?: string, appId?: AppId) => void;

  accessibility: AccessibilitySettings;
  updateAccessibility: (patch: Partial<AccessibilitySettings>) => void;
  speak: (text: string) => void;

  pendingApp: { appId: AppId; nonce: number } | null;
  requestOpenApp: (appId: AppId) => void;
  creditFocusNonce: number;
  openCreditSimulator: () => void;

  publicInviteSlug: string | null;
  openPublicInvite: (slug?: string) => void;
  closePublicInvite: () => void;

  newWorkspaceModalOpen: boolean;
  setNewWorkspaceModalOpen: (open: boolean) => void;
  creatorUniverse: UniverseId | null;
  openWorkspaceCreator: (universe?: UniverseId | null) => void;

  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem['type']) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  const initialParams = new URLSearchParams(window.location.search);
  const [dataSource, setDataSource] = useState<'local-demo' | 'personal'>(() =>
    !isPublicEditorialRoute(window.location.pathname) && initialParams.has('espace') ? 'personal' : 'local-demo'
  );
  setLocalDemoMode(dataSource === 'local-demo');
  const [workspaceSlug, setWorkspaceSlug] = useState<string>(() => {
    if (isPublicEditorialRoute(window.location.pathname) || dataSource === 'local-demo') return LOCAL_DEMO_WEDDING_SLUG;
    return initialParams.get('espace') || initialParams.get('ws') || localStorage.getItem('un_active_slug') || CANONICAL_SLUGS.wedding;
  });
  const [mode, setMode] = useState<WorkspaceMode>('wedding');
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspacesList, setWorkspacesList] = useState<Workspace[]>([]);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loanScenarios, setLoanScenarios] = useState<LoanScenario[]>([]);
  const [events, setEvents] = useState<PropagationEvent[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [messages, setMessages] = useState<AimeMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastPropagation, setLastPropagation] = useState<PropagationResult | null>(null);

  const [aimeContext, setAimeContext] = useState<AimeContext>({
    key: 'welcome',
    label: 'Bureau AIME®',
    updatedAt: Date.now(),
  });
  const [aimeOpen, setAimeOpen] = useState(false);
  const [embeddedOsWindowInView, setEmbeddedOsWindowInView] = useState(false);
  const [aimeSending, setAimeSending] = useState(false);

  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('un_a11y') || '{}');
      return { ...DEFAULT_A11Y, ...saved };
    } catch {
      return DEFAULT_A11Y;
    }
  });

  const [pendingApp, setPendingApp] = useState<{ appId: AppId; nonce: number } | null>(null);
  const [creditFocusNonce, setCreditFocusNonce] = useState(0);
  const [publicInviteSlug, setPublicInviteSlug] = useState<string | null>(() => {
    return new URLSearchParams(window.location.search).get('invite');
  });
  const [newWorkspaceModalOpen, setNewWorkspaceModalOpenState] = useState(false);
  const [creatorUniverse, setCreatorUniverse] = useState<UniverseId | null>(null);
  const setNewWorkspaceModalOpen = useCallback((open: boolean) => {
    if (!open) setCreatorUniverse(null);
    setNewWorkspaceModalOpenState(open);
  }, []);
  const openWorkspaceCreator = useCallback((universe?: UniverseId | null) => {
    setCreatorUniverse(universe && isUniverseId(universe) ? universe : null);
    setNewWorkspaceModalOpenState(true);
  }, []);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Ne jamais laisser les données d’un espace personnel dans le contexte après
  // un changement de mode : les réponses réseau en cours ne sont pas assez.
  const clearWorkspaceBundle = useCallback(() => {
    setWorkspace(null);
    setWorkspacesList([]);
    setBudgetItems([]);
    setContacts([]);
    setTasks([]);
    setVendors([]);
    setLoanScenarios([]);
    setEvents([]);
    setMedia([]);
    setMessages([]);
    setLoading(true);
    setRefreshing(false);
    setError(null);
    setLastPropagation(null);
    setAimeOpen(false);
    setAimeSending(false);
    setPendingApp(null);
    setNewWorkspaceModalOpen(false);
    setToasts([]);
  }, []);

  const a11yRef = useRef(accessibility);
  a11yRef.current = accessibility;
  const slugRef = useRef(workspaceSlug);
  slugRef.current = workspaceSlug;
  const lastClickRef = useRef<{ label: string; at: number }>({ label: '', at: 0 });

  const notify = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const speak = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.replace(/[*#]/g, '').slice(0, 420));
      utterance.lang = 'fr-FR';
      utterance.rate = 1.04;
      const voices = window.speechSynthesis.getVoices();
      const frVoice = voices.find((v) => v.lang.startsWith('fr') && /Audrey|Amelie|Thomas|Marie|Google/.test(v.name)) || voices.find((v) => v.lang.startsWith('fr'));
      if (frVoice) utterance.voice = frVoice;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Speech synthesis may be blocked until user gesture.
    }
  }, []);

  const fetchWorkspacesList = useCallback(async () => {
    try {
      const list = (await apiFetch('/api/workspaces')) as Workspace[];
      setWorkspacesList(Array.isArray(list) ? list : []);
    } catch {
      // Non-blocking; main aggregate handles error surface.
    }
  }, []);

  const modeRef = useRef(mode);
  modeRef.current = mode;

  const applyBundle = useCallback((data: WorkspaceBundle) => {
    setWorkspace(data.workspace);
    setMode(data.workspace!.mode);
    setBudgetItems(data.budgetItems);
    setContacts(data.contacts);
    setTasks(data.tasks);
    setVendors(data.vendors);
    setLoanScenarios(data.loanScenarios);
    setEvents(data.events);
    setMedia(data.media);
    setMessages(data.messages);
  }, []);

  const refresh = useCallback(async (silent = false) => {
    const targetSlug = slugRef.current;
    if (!silent) {
      setLoading(true);
      setError(null); // L’écran d’erreur disparaît immédiatement au clic sur Réessayer.
    } else {
      setRefreshing(true);
    }
    try {
      let data = await fetchWorkspaceBundle(targetSlug);
      if (!data.workspace) {
        // Slug local obsolète : basculer vers un espace existant sans supprimer ni toucher aux données.
        const preferred = isLocalDemoMode()
          ? (modeRef.current === 'universal' ? LOCAL_DEMO_UNIVERSAL_SLUG : LOCAL_DEMO_WEDDING_SLUG)
          : (modeRef.current === 'universal' ? CANONICAL_SLUGS.universal : CANONICAL_SLUGS.wedding);
        const pool = isLocalDemoMode() ? [LOCAL_DEMO_WEDDING_SLUG, LOCAL_DEMO_UNIVERSAL_SLUG] : [preferred, CANONICAL_SLUGS.wedding, CANONICAL_SLUGS.universal];
        const fallbacks = Array.from(new Set(pool)).filter((s) => s !== targetSlug);
        let foundSlug: string | null = null;
        for (const candidate of fallbacks) {
          const alt = await fetchWorkspaceBundle(candidate, { retries: 0 });
          if (alt.workspace) {
            foundSlug = candidate;
            data = alt;
            break;
          }
        }
        if (foundSlug) {
          if (slugRef.current !== targetSlug) return;
          slugRef.current = foundSlug;
          localStorage.setItem('un_active_slug', foundSlug);
          setWorkspaceSlug(foundSlug);
          notify('L’espace mémorisé sur cet appareil est introuvable ; l’espace principal existant est ouvert (aucune donnée supprimée).', 'info');
          return;
        }
        throw new Error('Aucun espace de travail existant trouvé dans la base. Vérifiez la base puis cliquez sur Réessayer.');
      }
      if (slugRef.current !== targetSlug) return;
      applyBundle(data);
      setError(null);
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : 'Impossible de charger les données.';
      const message = humanizeNetworkMessage(rawMessage);
      if (slugRef.current === targetSlug) setError(message);
    } finally {
      if (slugRef.current === targetSlug) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [applyBundle, notify]);

  useEffect(() => {
    if (dataSource === 'personal') localStorage.setItem('un_active_slug', workspaceSlug);
    setLastPropagation(null);
    setAimeContext({
      key: 'welcome',
      label: 'Bureau AIME®',
      updatedAt: Date.now(),
    });
    void refresh(false);
  }, [workspaceSlug, dataSource, refresh]);

  useEffect(() => {
    if (dataSource === 'personal') void fetchWorkspacesList();
    else setWorkspacesList([]);
  }, [dataSource, fetchWorkspacesList]);

  useEffect(() => {
    localStorage.setItem('un_a11y', JSON.stringify(accessibility));
    const root = document.documentElement;
    root.style.fontSize = `${Math.round(accessibility.fontScale * 100)}%`;
    root.classList.toggle('a11y-high-contrast', accessibility.highContrast);
    root.classList.toggle('a11y-reduce-motion', accessibility.reduceMotion);
    root.classList.toggle('a11y-simplified', accessibility.simplified);
    root.classList.toggle('a11y-large-targets', accessibility.largeTargets);
    if (!accessibility.voiceGuide && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [accessibility]);

  const updateAccessibility = useCallback((patch: Partial<AccessibilitySettings>) => {
    setAccessibility((prev) => ({ ...prev, ...patch }));
  }, []);

  const reportContext = useCallback((label: string, key?: string, detail?: string, appId?: AppId) => {
    const clean = label.replace(/\s+/g, ' ').trim().slice(0, 80) || 'Bureau';
    setAimeContext({ key: key || clean.toLowerCase(), appId, label: clean, detail, updatedAt: Date.now() });
  }, []);

  const guidance = useMemo(
    () =>
      getContextualGuidance({
        label: aimeContext.label,
        appId: aimeContext.appId,
        detail: aimeContext.detail,
        workspace,
        budgetItems,
        contacts,
        tasks,
        vendors,
      }),
    [aimeContext, workspace, budgetItems, contacts, tasks, vendors]
  );

  const suggestedPrompts = useMemo(
    () => getSuggestedPrompts(aimeContext.label, aimeContext.appId),
    [aimeContext.label, aimeContext.appId]
  );

  // Global click observation: AIME adapts to what the user clicks.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (window.location.pathname === '/cadran') return;
      const target = e.target as HTMLElement | null;
      if (!target || !(target instanceof Element)) return;
      if (target.closest('[data-aime-ignore]')) return;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const clickable = target.closest<HTMLElement>('[data-aime-label], button, a, [role="button"], [data-app-context]');
      if (!clickable) return;
      if (clickable.closest('[data-aime-ignore]')) return;

      const appContainer = clickable.closest<HTMLElement>('[data-app-context]');
      const appId = (appContainer?.dataset.appContext || clickable.dataset.appId || undefined) as AppId | undefined;
      const rawLabel =
        clickable.dataset.aimeLabel ||
        clickable.getAttribute('aria-label') ||
        clickable.innerText ||
        clickable.textContent ||
        'Élément';
      const label = rawLabel.replace(/\s+/g, ' ').trim().slice(0, 72) || appId || 'Élément';

      const now = Date.now();
      if (lastClickRef.current.label === label && now - lastClickRef.current.at < 1800) return;
      lastClickRef.current = { label, at: now };

      const detailEl = clickable.dataset.aimeDetail;
      setAimeContext({ key: label.toLowerCase(), appId, label, detail: detailEl, updatedAt: now });
      if (a11yRef.current.voiceGuide) {
        // Spoken guidance computed on next tick uses latest context through effect below.
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // Optional spoken guidance when voiceGuide is enabled.
  const lastSpokenAtRef = useRef(0);
  useEffect(() => {
    if (!accessibility.voiceGuide) return;
    if (aimeContext.key === 'welcome') return;
    const now = Date.now();
    if (now - lastSpokenAtRef.current < 2200) return;
    lastSpokenAtRef.current = now;
    speak(guidance);
  }, [aimeContext.updatedAt, accessibility.voiceGuide, guidance, speak]);

  const switchWorkspace = useCallback((slug: string) => {
    if (isLocalDemoMode()) {
      const localSlug = slug === CANONICAL_SLUGS.universal || slug === LOCAL_DEMO_UNIVERSAL_SLUG ? LOCAL_DEMO_UNIVERSAL_SLUG : LOCAL_DEMO_WEDDING_SLUG;
      setWorkspaceSlug(localSlug);
      return;
    }
    setWorkspaceSlug(slug);
  }, []);

  const switchMode = useCallback(
    (nextMode: WorkspaceMode) => {
      setMode(nextMode);
      if (isLocalDemoMode()) {
        setWorkspaceSlug(nextMode === 'universal' ? LOCAL_DEMO_UNIVERSAL_SLUG : LOCAL_DEMO_WEDDING_SLUG);
      } else if (workspace?.mode !== nextMode) {
        const preferred = workspacesList.find((w) => w.slug === CANONICAL_SLUGS[nextMode]) || workspacesList.find((w) => w.mode === nextMode);
        setWorkspaceSlug(preferred ? preferred.slug : CANONICAL_SLUGS[nextMode]);
      }
      setAimeContext({
        key: `mode-${nextMode}`,
        label: nextMode === 'wedding' ? 'Mode Mariage' : 'Mode Universel',
        detail: nextMode === 'wedding' ? 'Mariés · Prestataires · Invités' : 'Équipe · Partenaires · Communauté',
        updatedAt: Date.now(),
      });
    },
    [workspace?.mode, workspacesList]
  );

  const enterLocalDemo = useCallback(() => {
    const leavingPersonal = dataSource === 'personal' || workspaceSlug !== LOCAL_DEMO_WEDDING_SLUG;
    setLocalDemoMode(true);
    if (leavingPersonal) {
      clearWorkspaceBundle();
      setPublicInviteSlug(null);
    }
    setDataSource('local-demo');
    slugRef.current = LOCAL_DEMO_WEDDING_SLUG;
    setWorkspaceSlug(LOCAL_DEMO_WEDDING_SLUG);
    setMode('wedding');
    setLastPropagation(null);
  }, [clearWorkspaceBundle, dataSource, workspaceSlug]);

  const enterPersonalWorkspace = useCallback((slug: string) => {
    const enteringFromDemo = dataSource === 'local-demo' || workspaceSlug !== slug;
    setLocalDemoMode(false);
    if (enteringFromDemo) clearWorkspaceBundle();
    setPublicInviteSlug(null);
    setDataSource('personal');
    slugRef.current = slug;
    setWorkspaceSlug(slug);
  }, [clearWorkspaceBundle, dataSource, workspaceSlug]);

  const resetLocalDemo = useCallback(() => {
    resetLocalDemoStore();
    if (dataSource !== 'local-demo') {
      setLocalDemoMode(true);
      setDataSource('local-demo');
      slugRef.current = LOCAL_DEMO_WEDDING_SLUG;
      setWorkspaceSlug(LOCAL_DEMO_WEDDING_SLUG);
      setMode('wedding');
    } else {
      void refresh(false);
    }
    notify('Démonstration réinitialisée : mariage fictif Camille & Gabriel restauré localement.', 'success');
  }, [dataSource, refresh, notify]);

  const createWorkspace = useCallback(
    async (input: CreateWorkspaceInput) => {
      if (isLocalDemoMode()) {
        if (!getPersonalToken()) {
          throw new Error('Créez d’abord votre profil. La démonstration publique ne crée pas d’espace réel et n’écrit rien.');
        }
        setLocalDemoMode(false);
        setDataSource('personal');
      }
      const created = (await apiFetch('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify(input),
      })) as Workspace;
      await fetchWorkspacesList();
      setMode(created.mode);
      setWorkspaceSlug(created.slug);
      if (isUniverseId(created.profile?.universe)) setActiveUniverse(created.profile.universe);
      notify(`Espace « ${created.name} » créé. Vous le retrouvez dans le cadran.`, 'success');
      return created;
    },
    [fetchWorkspacesList, notify]
  );

  const mutate = useCallback(
    async (url: string, method: string, body?: unknown, successMessage?: string) => {
      try {
        const result = await apiFetch(url, {
          method,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        await refresh(true);
        if (successMessage) notify(successMessage, 'success');
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Une erreur est survenue.';
        notify(msg, 'error');
        throw err;
      }
    },
    [refresh, notify]
  );

  const updateWorkspace = useCallback(
    async (patch: Partial<Workspace>, sourceApp = 'Bureau') => {
      const result = (await mutate('/api/workspaces', 'PUT', { slug: workspaceSlug, source_app: sourceApp, ...patch })) as {
        propagation: PropagationResult;
      };
      if (result?.propagation) setLastPropagation(result.propagation);
      return result?.propagation || null;
    },
    [mutate, workspaceSlug]
  );

  const addBudgetItem = useCallback((item: Partial<BudgetItem>) => mutate('/api/budget-items', 'POST', { ...item, workspace_slug: workspaceSlug }, 'Poste ajouté au budget.') as Promise<void>, [mutate, workspaceSlug]);
  const updateBudgetItem = useCallback((id: number, patch: Partial<BudgetItem>) => mutate('/api/budget-items', 'PUT', { id, ...patch }) as Promise<void>, [mutate]);
  const deleteBudgetItem = useCallback((id: number) => mutate('/api/budget-items', 'DELETE', { id }, 'Poste supprimé.') as Promise<void>, [mutate]);

  const addContact = useCallback((item: Partial<Contact>) => mutate('/api/contacts', 'POST', { ...item, workspace_slug: workspaceSlug }, 'Contact ajouté et propagé.') as Promise<void>, [mutate, workspaceSlug]);
  const updateContact = useCallback((id: number, patch: Partial<Contact>) => mutate('/api/contacts', 'PUT', { id, ...patch }) as Promise<void>, [mutate]);
  const deleteContact = useCallback((id: number) => mutate('/api/contacts', 'DELETE', { id }, 'Contact retiré.') as Promise<void>, [mutate]);

  const addTask = useCallback((item: Partial<TaskItem> | { items: Partial<TaskItem>[] }) => mutate('/api/tasks', 'POST', Array.isArray((item as { items?: unknown[] }).items) ? { workspace_slug: workspaceSlug, ...(item as object) } : { ...(item as object), workspace_slug: workspaceSlug }, 'Rétroplanning mis à jour.') as Promise<void>, [mutate, workspaceSlug]);
  const updateTask = useCallback((id: number, patch: Partial<TaskItem>) => mutate('/api/tasks', 'PUT', { id, ...patch }) as Promise<void>, [mutate]);
  const deleteTask = useCallback((id: number) => mutate('/api/tasks', 'DELETE', { id }, 'Tâche supprimée.') as Promise<void>, [mutate]);

  const addVendor = useCallback((item: Partial<Vendor>) => mutate('/api/vendors', 'POST', { ...item, workspace_slug: workspaceSlug }, 'Prestataire ajouté.') as Promise<void>, [mutate, workspaceSlug]);
  const updateVendor = useCallback((id: number, patch: Partial<Vendor>) => mutate('/api/vendors', 'PUT', { id, ...patch }) as Promise<void>, [mutate]);
  const deleteVendor = useCallback((id: number) => mutate('/api/vendors', 'DELETE', { id }, 'Prestataire supprimé.') as Promise<void>, [mutate]);

  const saveLoanScenario = useCallback((scenario: Partial<LoanScenario>) => {
    const message = dataSource === 'local-demo'
      ? 'Simulation locale de démonstration conservée en mémoire pour cette session ; aucune écriture dans un projet réel.'
      : 'Simulation financière enregistrée dans votre espace personnel — aucune souscription à un crédit.';
    return mutate('/api/loan-scenarios', 'POST', { ...scenario, workspace_slug: workspaceSlug }, message) as Promise<void>;
  }, [dataSource, mutate, workspaceSlug]);
  const deleteLoanScenario = useCallback((id: number) => mutate('/api/loan-scenarios', 'DELETE', { id }, 'Scénario supprimé.') as Promise<void>, [mutate]);

  const addMedia = useCallback((item: Partial<MediaItem>) => mutate('/api/media', 'POST', { ...item, workspace_slug: workspaceSlug }) as Promise<void>, [mutate, workspaceSlug]);
  const uploadPhoto = useCallback(async (file: File) => {
    let blob: Blob = file;
    let outType = file.type;
    let outName = file.name;

    // Optimize on the client so phone photos upload quickly and safely below serverless limits.
    if (file.type !== 'image/gif') {
      try {
        const bitmapUrl = URL.createObjectURL(file);
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Image illisible'));
          el.src = bitmapUrl;
        });
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85));
          if (compressed) {
            blob = compressed;
            outType = 'image/jpeg';
            outName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
          }
        }
        URL.revokeObjectURL(bitmapUrl);
      } catch {
        // Fallback to original file below.
      }
    }

    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
      reader.readAsDataURL(blob);
    });
    const data = (await apiFetch('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ fileName: outName, fileBase64: base64, contentType: outType, workspace_slug: slugRef.current }),
    })) as { url: string };
    return data.url;
  }, []);
  const deleteMedia = useCallback((id: number) => mutate('/api/media', 'DELETE', { id }, 'Photo retirée de l’album.') as Promise<void>, [mutate]);

  const requestOpenApp = useCallback(
    (appId: AppId) => {
      // Le cadran est le cœur unique du site : chaque outil s’ouvre dans son panneau radial.
      // Seules Causalité et l’assistant, sans panneau dans le cadran, gardent la vue fenêtres classique.
      if (location.pathname === '/cadran' && appId !== 'causality') {
        window.dispatchEvent(new CustomEvent('aime:dial-app', {detail:{id:appId}}));
        return;
      }
      if (appId === 'causality' || appId === 'aime') {
        setPendingApp({ appId, nonce: Date.now() + Math.random() });
        navigate(`/bureau?app=${appId}`);
        return;
      }
      const tool:Partial<Record<AppId,number>>={planning:0,contacts:1,seating:2,budget:3,vendors:5,contracts:6,logistics:7,album:10};
      if (appId === 'overview') { navigate('/cadran?surface=overview'); return; }
      if (tool[appId] !== undefined) navigate(`/cadran?mode=bureau&tool=${tool[appId]}&app=${appId}`);
      else navigate(`/cadran?mode=bureau&app=${appId}`);
    },
    [location.pathname, navigate, accessibility.reduceMotion]
  );

  const openCreditSimulator = useCallback(() => {
    setCreditFocusNonce(Date.now());
    if(location.pathname==='/cadran')window.dispatchEvent(new CustomEvent('aime:dial-app',{detail:{id:'budget',credit:true}}));
    else requestOpenApp('budget');
  }, [requestOpenApp,location.pathname]);

  const openPublicInvite = useCallback((slug?: string) => {
    setPublicInviteSlug(slug || slugRef.current);
  }, []);
  const closePublicInvite = useCallback(() => {
    setPublicInviteSlug(null);
    if (new URLSearchParams(window.location.search).has('invite')) {
      navigate(location.pathname, { replace: true });
    }
  }, [navigate, location.pathname]);

  const sendAimeMessage = useCallback(
    async (text: string, options?: Record<string, unknown>) => {
      const clean = text.trim();
      if (!clean || aimeSending) return;
      const optimisticUser: AimeMessage = { role: 'user', content: clean, context_label: aimeContext.label, pending: true };
      const optimisticAime: AimeMessage = { role: 'aime', content: 'Je regarde votre espace en direct…', pending: true };
      setMessages((prev) => [...prev, optimisticUser, optimisticAime]);
      setAimeSending(true);
      try {
        const result = (await apiFetch('/api/aime', {
          method: 'POST',
          body: JSON.stringify({
            workspace_slug: workspaceSlug,
            message: clean,
            context: { label: aimeContext.label, appId: aimeContext.appId, detail: aimeContext.detail, key: aimeContext.key },
            options: options || {},
          }),
        })) as { reply?: AimeMessage };
        await refresh(true);
        if (options?.createTask) {
          notify('Tâche créée par AIME et propagée au rétroplanning.', 'success');
        }
        if (a11yRef.current.voiceGuide && result?.reply?.content) {
          speak(result.reply.content);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AIME ne parvient pas à joindre l’espace.';
        setMessages((prev) => [
          ...prev.filter((m) => !m.pending),
          { role: 'aime', content: `Je rencontre une difficulté de connexion : ${msg}. Vous pouvez réessayer dans un instant.`, actions: [] },
        ]);
        notify(msg, 'error');
      } finally {
        setAimeSending(false);
      }
    },
    [aimeSending, aimeContext, workspaceSlug, refresh, notify, speak]
  );

  const clearAimeMessages = useCallback(async () => {
    try {
      await apiFetch(`/api/aime?workspace_slug=${encodeURIComponent(workspaceSlug)}`, { method: 'DELETE' });
      setMessages([]);
      notify('Conversation AIME effacée.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.', 'error');
    }
  }, [workspaceSlug, notify]);

  const runAimeAction = useCallback(
    (action: AimeAction) => {
      if (action.kind === 'open_app' && action.target) {
        setAimeOpen(false);
        requestOpenApp(action.target as AppId);
      } else if (action.kind === 'open_credit') {
        setAimeOpen(false);
        openCreditSimulator();
      } else if (action.kind === 'switch_mode' && action.target) {
        switchMode(action.target as WorkspaceMode);
        notify(action.target === 'wedding' ? 'Mode Mariage activé.' : 'Mode Universel activé.', 'success');
      } else if (action.kind === 'prompt' && action.prompt) {
        sendAimeMessage(action.prompt);
      } else if (action.kind === 'open_invite') {
        setAimeOpen(false);
        openPublicInvite(action.target || workspaceSlug);
      } else if (action.kind === 'toggle_voice') {
        updateAccessibility({ voiceGuide: !accessibility.voiceGuide });
      }
    },
    [requestOpenApp, openCreditSimulator, switchMode, notify, sendAimeMessage, openPublicInvite, workspaceSlug, updateAccessibility, accessibility.voiceGuide]
  );

  // Sync ?invite= query parameter when navigation happens
  useEffect(() => {
    const param = new URLSearchParams(location.search).get('invite');
    if (param) setPublicInviteSlug(param);
  }, [location.search]);

  const value: WorkspaceContextValue = {
    mode,
    dataSource,
    isDemoSandbox: dataSource === 'local-demo',
    enterLocalDemo,
    enterPersonalWorkspace,
    resetLocalDemo,
    workspaceSlug,
    workspace,
    workspacesList,
    budgetItems,
    contacts,
    tasks,
    vendors,
    loanScenarios,
    events,
    media,
    messages,
    loading,
    refreshing,
    error,
    refresh,
    switchMode,
    switchWorkspace,
    createWorkspace,
    lastPropagation,
    updateWorkspace,
    addBudgetItem,
    updateBudgetItem,
    deleteBudgetItem,
    addContact,
    updateContact,
    deleteContact,
    addTask,
    updateTask,
    deleteTask,
    addVendor,
    updateVendor,
    deleteVendor,
    saveLoanScenario,
    deleteLoanScenario,
    addMedia,
    uploadPhoto,
    deleteMedia,
    aimeContext,
    guidance,
    suggestedPrompts,
    aimeOpen,
    setAimeOpen,
    embeddedOsWindowInView,
    setEmbeddedOsWindowInView,
    aimeSending,
    sendAimeMessage,
    clearAimeMessages,
    runAimeAction,
    reportContext,
    accessibility,
    updateAccessibility,
    speak,
    pendingApp,
    requestOpenApp,
    creditFocusNonce,
    openCreditSimulator,
    publicInviteSlug,
    openPublicInvite,
    closePublicInvite,
    newWorkspaceModalOpen,
    setNewWorkspaceModalOpen,
    creatorUniverse,
    openWorkspaceCreator,
    toasts,
    notify,
  };

  const profileUniverse = workspace?.profile?.universe;
  setActiveUniverse(isUniverseId(profileUniverse) ? profileUniverse : null);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace doit être utilisé dans WorkspaceProvider');
  return ctx;
}

export { apiFetch, fetchWorkspaceBundle };
