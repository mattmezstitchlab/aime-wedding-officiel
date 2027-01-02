import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AppId, Contact, PlaylistTrack, Vendor, Workspace, WorkspaceMode } from '../../types';
import { fetchWorkspaceBundle, useWorkspace } from '../../contexts/WorkspaceContext';
import { frDate } from '../../lib/format';
import { DIAL_ICONS, type IconShape } from '../../lib/dialIcons';
import {
  DIAL_TOOLS,
  MUSIC_FORMULA_COSTS,
  MUSIC_FORMULA_TITLES,
  SX_COSTS,
  SX_TITLES,
  audienceLabels,
  buildAgenda,
  buildDraftMessage,
  buildSafeProgrammeHtml,
  clamp,
  computeFinancingMonths,
  computeHeadcountProjection,
  countdownLabel,
  createInitialDraft,
  euro,
  financingPrincipalFromWorkspace,
  getFieldSpec,
  hm,
  mod,
  numFr,
  parseProgramme,
  readFieldValue,
  sampleProgramme,
  toolLabel,
  writeFieldValue,
  type DialDraft,
  type DialFieldSpec,
  type DialMode,
} from '../../lib/dialModel';
import { RadialActions, actionScopeMatches, type ActionScope } from './RadialActions';
import { GuestDepthCore } from './RadialDepthCore';
import { DepthBack, DepthEdit } from './DepthBack';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import { PlacementPanel, PlaylistEditor, TrackCover, readPlaylist, duration, MAX_TRACKS } from './RadialInstruments';
import { buildDepthNodes, stepLabel, tableOf, tableLabel, groupOf, categoryOf, type DepthStep } from './radialDepthModel';
import { SpatialOverview } from '../SpatialDesktop';
import { Accessibility, CircleDot, Plus } from 'lucide-react';
import { getAppLabel } from '../../lib/appCatalog';
import './universal-dial.css';

const DialToolContent = React.lazy(() => import('./DialToolContent').then(m => ({ default: m.DialToolContent })));

// Réglage d’accessibilité du site (classe sur <html>) ou préférence système : aucun défilement ni lecture automatique animée.
function prefersReducedMotion() {
  return typeof window !== 'undefined' && (document.documentElement.classList.contains('a11y-reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
const motionBehavior = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth');

function DialIcon({ name, size = 18, strokeWidth = 1.65, className = '' }: { name: string; size?: number; strokeWidth?: number; className?: string }) {
  const shapes: IconShape[] = DIAL_ICONS[name] || DIAL_ICONS.heart || [];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {shapes.map((s, i) => React.createElement(s.tag, { key: `${s.tag}-${i}`, ...s.attrs }))}
    </svg>
  );
}

const DEFAULT_FIELD_FOR_TOOL: Record<number, string> = {
  0: 'delay',
  1: 'planned',
  2: 'seats',
  3: 'months',
  4: 'gift',
  5: 'vendor',
  6: 'vendor',
  7: 'bus',
  8: 'setLength',
  9: 'audience',
  10: '',
  11: 'share',
};

const TOOL_FIELD_CHOICES: Record<number, string[]> = {
  0: ['delay'],
  1: ['planned', 'unit'],
  2: ['seats', 'planned'],
  3: ['months', 'rate', 'initial'],
  4: ['gift', 'goal'],
  5: ['vendor'],
  6: ['vendor'],
  7: ['bus', 'busPrice'],
  8: ['setLength', 'musicOption'],
  9: ['audience'],
  10: [],
  11: ['share'],
};

interface TouchTrack {
  id: number;
  x: number;
  y: number;
  cx: number;
  cy: number;
  last: number;
  target: HTMLElement;
  drag: boolean;
  total: number;
  steps: number;
  mode: DialMode;
  specStart: DialFieldSpec | null;
  startValue: number;
  startDraft: DialDraft;
  startDayTime: number;
  startSelectedTool: number;
}

/* Tracé officiel du dépôt AIME Universal, 30 cercles du groupe #woven-ring. */
const HERITAGE_WOVEN_RING = [[119,100,70,0.78],[118.58,103.95,70,0.83],[117.36,107.73,70,0.88],[115.37,111.17,70,0.9],[112.71,114.12,70,0.91],[109.5,116.45,70,0.89],[105.87,118.07,70,0.85],[101.99,118.9,70,0.8],[98.01,118.9,70,0.75],[94.13,118.07,70,0.7],[90.5,116.45,70,0.66],[87.29,114.12,70,0.64],[84.63,111.17,70,0.65],[82.64,107.73,70,0.67],[81.42,103.95,70,0.72],[81,100,70,0.77],[81.42,96.05,70,0.83],[82.64,92.27,70,0.88],[84.63,88.83,70,0.9],[87.29,85.88,70,0.91],[90.5,83.55,70,0.89],[94.13,81.93,70,0.85],[98.01,81.1,70,0.8],[101.99,81.1,70,0.75],[105.87,81.93,70,0.7],[109.5,83.55,70,0.66],[112.71,85.88,70,0.64],[115.37,88.83,70,0.65],[117.36,92.27,70,0.67],[118.58,96.05,70,0.72]] as const;

interface UniversalDialProps {
  openApp: (appId: AppId, customContext?: string) => void;
  onDraftChange?: (dirty: boolean) => void;
  initialTool?: number;
  initialOverview?: boolean;
  initialMode?: DialMode;
  initialApp?: AppId | null;
  actionScope?: ActionScope;
}

export function UniversalDial({ openApp: openExternalApp, onDraftChange, initialTool = -1, initialOverview = false, initialMode, initialApp, actionScope }: UniversalDialProps) {
  // Le cadran est l’unique interface : le rendu patrimonial est le seul montable (l’ancien rendu « classique » n’est plus accessible depuis aucun écran).
  const heritage = true;
  const [overview, setOverview] = useState(initialOverview);
  const {
    workspace, workspaceSlug, mode, budgetItems, contacts, tasks, vendors, media, loanScenarios, dataSource,
    updateWorkspace, updateContact, refresh, notify, openCreditSimulator, setAimeOpen, reportContext, loading: workspaceLoading, error: workspaceError,
  } = useWorkspace();

  // Ne jamais mélanger des lignes d’un ancien projet pendant un changement de workspace.slug.
  const readyWorkspace: Workspace | null = workspace && workspace.slug === workspaceSlug ? workspace : null;
  const projBudgetItems = useMemo(() => budgetItems.filter((b) => b.workspace_slug === workspaceSlug), [budgetItems, workspaceSlug]);
  const projContacts = useMemo(() => contacts.filter((c) => c.workspace_slug === workspaceSlug), [contacts, workspaceSlug]);
  const projTasks = useMemo(() => tasks.filter((t) => t.workspace_slug === workspaceSlug), [tasks, workspaceSlug]);
  const projVendors = useMemo(() => vendors.filter((v) => v.workspace_slug === workspaceSlug), [vendors, workspaceSlug]);
  const projMedia = useMemo(() => media.filter((m) => m.workspace_slug === workspaceSlug), [media, workspaceSlug]);

  const contactsConfirmed = useMemo(() => projContacts.filter((c) => c.attendance === 'confirmed').length, [projContacts]);
  const contactsPending = useMemo(() => projContacts.filter((c) => c.attendance === 'pending').length, [projContacts]);

  const initialDraft = useMemo(
    () =>
      createInitialDraft({
        mode: readyWorkspace?.mode || mode,
        workspace: readyWorkspace,
        budgetItems: projBudgetItems,
        loanRate: loanScenarios[0] ? Number(loanScenarios[0].annual_rate) : undefined,
        loanInsurance: loanScenarios[0] ? Number(loanScenarios[0].insurance_monthly) : undefined,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workspaceSlug, readyWorkspace?.slug]
  );

  type ProjectMemory = {
    draft: DialDraft;
    baseline: DialDraft;
    dialMode: DialMode;
    selectedTool: number;
    simField: string;
    stepIndex: number;
    dayTime: number;
  };
  const makeFreshMemory = (d: DialDraft): ProjectMemory => ({
    draft: d, baseline: d, dialMode: initialMode ?? 'bureau', selectedTool: initialTool >= 0 && initialTool < 12 ? initialTool : -1, simField: 'planned', stepIndex: 0, dayTime: d.programme[0]?.t ?? 540,
  });
  const storageScope = actionScope?.kind === 'personal' ? 'personal:' + actionScope.slug : 'demo';
  const draftStorageKey = useCallback((slug: string) => `aime-cadran-draft:v1:${storageScope}:${slug}`, [storageScope]);
  const readStoredMemory = (fresh: DialDraft): ProjectMemory | null => {
    try {
      const raw = sessionStorage.getItem(draftStorageKey(workspaceSlug));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<ProjectMemory>;
      if (!parsed || typeof parsed !== 'object' || !parsed.draft || !parsed.baseline || typeof parsed.draft.planned !== 'number' || !Array.isArray(parsed.draft.giftFunds) || !Array.isArray(parsed.draft.programme)) return null;
      const mem = makeFreshMemory(fresh);
      return {
        draft: { ...fresh, ...parsed.draft },
        baseline: { ...fresh, ...parsed.baseline },
        dialMode: parsed.dialMode === 'simuler' || parsed.dialMode === 'jour' ? parsed.dialMode : 'bureau',
        selectedTool: typeof parsed.selectedTool === 'number' && parsed.selectedTool >= -1 && parsed.selectedTool < 12 ? Math.floor(parsed.selectedTool) : mem.selectedTool,
        simField: typeof parsed.simField === 'string' && parsed.simField ? parsed.simField : mem.simField,
        stepIndex: typeof parsed.stepIndex === 'number' && Number.isFinite(parsed.stepIndex) ? parsed.stepIndex : 0,
        dayTime: typeof parsed.dayTime === 'number' && Number.isFinite(parsed.dayTime) ? parsed.dayTime : mem.dayTime,
      };
    } catch { return null; }
  };
  const initialMemory = (fresh: DialDraft): ProjectMemory => {
    const stored = readStoredMemory(fresh);
    if (!stored) return makeFreshMemory(fresh);
    return {
      ...stored,
      dialMode: initialMode ?? stored.dialMode,
      selectedTool: initialTool >= 0 && initialTool < 12 ? initialTool : stored.selectedTool,
    };
  };
  const [session, setSession] = useState<{ slug: string; mem: ProjectMemory }>(() => ({
    slug: readyWorkspace ? workspaceSlug : '', mem: initialMemory(initialDraft),
  }));
  const { draft, baseline, dialMode, selectedTool, simField, stepIndex, dayTime } = session.mem;
  const [hoverTool, setHoverTool] = useState<number>(-1);
  // V4 : les actions font partie du Bureau ; les niveaux sont isolés par espace.
  const [depthPath, setDepthPath] = useState<DepthStep[]>(() => initialTool >= 0 && initialTool < 12 ? [{kind:'tool',index:initialTool}] : []);
  const [depthPage, setDepthPage] = useState(0);
  const [arrivalState, setArrivalState] = useState<{ slug: string; scope: string; ids: Set<number> }>({slug:'',scope:'',ids:new Set()});
  const scopeIdentity = actionScope?.kind === 'personal' ? 'personal:'+actionScope.slug : 'demo';
  const scopeReady = Boolean(actionScope && actionScopeMatches(actionScope, workspaceSlug, readyWorkspace, dataSource));
  const arrivals = arrivalState.slug === workspaceSlug && arrivalState.scope === scopeIdentity && scopeReady ? arrivalState.ids : new Set<number>();
  const depthActive = heritage && Boolean(actionScope) && dialMode !== 'simuler';
  // Le Jour J affiche le programme réel, jamais un programme de simulation non appliqué.
  const actualPhases = useMemo(() => scopeReady ? parseProgramme(readyWorkspace?.profile?.program_note) : [], [scopeReady, readyWorkspace?.profile?.program_note]);
  const music=useMemo(()=>scopeReady?readPlaylist(readyWorkspace?.profile?.music_playlist):[],[scopeReady,readyWorkspace?.profile?.music_playlist]);
  const depthData = {music,mode,phases:actualPhases,contacts:scopeReady?projContacts:[],budget:scopeReady?projBudgetItems:[],vendors:scopeReady?projVendors:[],tasks:scopeReady?projTasks:[],media:scopeReady?projMedia:[],arrivals};
  const depthLeaf = depthPath.at(-1);
  const depthPhaseStep = depthPath.find((step): step is Extract<DepthStep,{kind:'phase'}> => step.kind==='phase');
  const depthPhase = depthPhaseStep ? actualPhases.find(p=>p.id===depthPhaseStep.id) : undefined;
  const depthNodes = depthActive ? buildDepthNodes(dialMode === 'jour' ? 'jour' : 'bureau',depthPath,depthData) : [];
  const placementRoot=depthActive&&depthLeaf?.kind==='tool'&&depthLeaf.index===2;
  const placementTable=depthActive&&depthLeaf?.kind==='table'&&depthLeaf.number>0?depthLeaf.number:null;
  const pathIdentity=useRef('');
  pathIdentity.current=JSON.stringify(depthPath);
  const [placementSelected,setPlacementSelected]=useState<number|null>(null);
  const [placementHover,setPlacementHover]=useState<number|'center'|null>(null);
  const [instrumentBusy,setInstrumentBusy]=useState(false);
  const [placementStatus,setPlacementStatus]=useState('');
  const instrumentFlight=useRef(false);
  const instrumentIdentity=useRef('');
  instrumentIdentity.current=scopeIdentity+':'+workspaceSlug;
  const selectedPerson=depthData.contacts.find(c=>c.id===placementSelected);
  const pageCount = Math.max(1,Math.ceil(depthNodes.length/12));
  const activePage = Math.min(depthPage,pageCount-1);
  const visibleDepthNodes = depthNodes.slice(activePage*12,activePage*12+12);
  const depthParentsBack = () => {closePanel();setPlaying(false);setListOpen(false);setDepthPage(0);const next=depthPath.slice(0,-1);const tool=next.find((x):x is Extract<DepthStep,{kind:'tool'}>=>x.kind==='tool');setSelectedTool(tool?.index??-1);setDepthPath(next);};
  const depthRoot = () => {closePanel();setPlaying(false);setListOpen(false);setDepthPage(0);setDepthPath([]);setSelectedTool(-1);};
  const navigateDepth = (step:DepthStep) => {
    if(placementRoot&&step.kind==='table'&&selectedPerson&&step.number>0){void placeGuest(selectedPerson.id,step.number);return;}
    closePanel();
    setListOpen(false);setPlaying(false);setHoverTool(-1);
    if(step.kind==='phase'){
      const phase=actualPhases.find(p=>p.id===step.id);
      if(!phase)return;
      setDialMode('jour');setDayTime(phase.t);setSelectedTool(-1);setDepthPath([step]);setDepthPage(0);return;
    }
    if(step.kind==='tool')setSelectedTool(step.index);
    const sibling=(depthLeaf?.kind==='guest'&&step.kind==='guest')||(depthLeaf?.kind==='track'&&step.kind==='track');
    setDepthPath(prev=>sibling?[...prev.slice(0,-1),step]:[...prev,step]);
    if(!sibling)setDepthPage(0);
    if(step.kind==='tool'&&step.index===2)openPlacement();
  };
  const changeGuestTable = (guestId:number,table:number) => {
    // Réécrire le parent table une fois l'écriture confirmée : la fiche suit la personne.
    setDepthPath(prev=>prev.at(-1)?.kind==='guest' && (prev.at(-1) as {id:number}).id===guestId
      ? prev.map(step=>step.kind==='table'?{kind:'table',number:table}:step) : prev);
    setDepthPage(0);
  };
  const currentGuest = depthLeaf?.kind === 'guest' ? depthData.contacts.find(c => c.id === depthLeaf.id) : undefined;
  const parentTable = depthPath.find((step): step is Extract<DepthStep,{kind:'table'}> => step.kind === 'table');
  useEffect(() => {
    if (currentGuest && parentTable && tableOf(currentGuest) > 0 && tableOf(currentGuest) !== parentTable.number) {
      changeGuestTable(currentGuest.id, tableOf(currentGuest));
    }
  }, [currentGuest?.id, currentGuest?.table_number, parentTable?.number]);
  const toggleArrival = (guestId:number) => {
    if(!scopeReady||!depthData.contacts.some(c=>c.id===guestId))return;
    setArrivalState(prev=>{
      const ids=new Set(prev.slug===workspaceSlug&&prev.scope===scopeIdentity?prev.ids:[]);
      if(ids.has(guestId))ids.delete(guestId);else ids.add(guestId);
      return {slug:workspaceSlug,scope:scopeIdentity,ids};
    });
  };

  const patchMem = (fn: (mem: ProjectMemory) => ProjectMemory) => setSession((s) => ({ ...s, mem: fn(s.mem) }));
  const setDraft = (a: React.SetStateAction<DialDraft>) => patchMem((mem) => ({ ...mem, draft: typeof a === 'function' ? (a as (x: DialDraft) => DialDraft)(mem.draft) : a }));
  const setBaseline = (a: React.SetStateAction<DialDraft>) => patchMem((mem) => ({ ...mem, baseline: typeof a === 'function' ? (a as (x: DialDraft) => DialDraft)(mem.baseline) : a }));
  const setDialMode = (a: React.SetStateAction<DialMode>) => patchMem((mem) => ({ ...mem, dialMode: typeof a === 'function' ? (a as (x: DialMode) => DialMode)(mem.dialMode) : a }));
  const setSelectedTool = (a: React.SetStateAction<number>) => patchMem((mem) => ({ ...mem, selectedTool: typeof a === 'function' ? (a as (x: number) => number)(mem.selectedTool) : a }));
  const setSimField = (a: React.SetStateAction<string>) => patchMem((mem) => ({ ...mem, simField: typeof a === 'function' ? (a as (x: string) => string)(mem.simField) : a }));
  const setStepIndex = (a: React.SetStateAction<number>) => patchMem((mem) => ({ ...mem, stepIndex: typeof a === 'function' ? (a as (x: number) => number)(mem.stepIndex) : a }));
  const setDayTime = (a: React.SetStateAction<number>) => patchMem((mem) => ({ ...mem, dayTime: typeof a === 'function' ? (a as (x: number) => number)(mem.dayTime) : a }));
  const [playing, setPlaying] = useState(false);
  const [dragging, setDragging] = useState(false);

  const [dialBox, setDialBox] = useState<{ w: number; h: number }>({ w: 420, h: 420 });
  const [rootWidth, setRootWidth] = useState<number>(800);
  const [listOpen, setListOpen] = useState(false);
  const [valueInputOpen, setValueInputOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [panelApp, setPanelApp] = useState<{ id: AppId|'music'; trackId?:string; credit?: boolean; focusId?: number; reminder?: boolean } | null>(null);
  const panelTriggerRef = useRef<HTMLElement | null>(null);
  const openDetails = () => {
    if (!detailsOpen && !panelApp) panelTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPanelApp(null);
    setDetailsOpen(true);
  };
  const closePanel = (restoreFocus = false) => {
    setDetailsOpen(false);
    setPanelApp(null);
    setPlacementSelected(null);setPlacementHover(null);setPlacementStatus('');
    setValueInputOpen(false);
    if (restoreFocus) window.requestAnimationFrame(() => {
      if (panelTriggerRef.current?.isConnected) panelTriggerRef.current.focus({preventScroll:true});
      if (heritage) rootRef.current?.querySelector('.un-dial-body')?.scrollTo({top:0, behavior:'instant'});
    });
  };
  const sideOpen = heritage && (detailsOpen || panelApp !== null);
  const openApp = (id: AppId, context?: string, credit = false, collection = false, reminder = false) => {
    if (!heritage) { if (credit) openCreditSimulator(); else openExternalApp(id, context); return; }
    if (!scopeReady) return;
    if (isDirty) {
      openDetails();
      setLocalNotice('Appliquez ou annulez le brouillon avant d’ouvrir cet outil.');
      return;
    }
    if (!sideOpen) panelTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setValueInputOpen(false);
    setDetailsOpen(false);
    const focusId = !collection && ((id === 'contacts' && depthLeaf?.kind === 'guest') ||
      (id === 'budget' && depthLeaf?.kind === 'budgetItem') ||
      (id === 'vendors' && depthLeaf?.kind === 'vendor') ||
      ((id === 'logistics' || id === 'planning') && depthLeaf?.kind === 'task') ||
      (id === 'album' && depthLeaf?.kind === 'media')) ? depthLeaf.id : undefined;
    setPanelApp({id, credit, focusId, reminder});
  };
  const openPlacement=()=>{
    if(!scopeReady||isDirty)return;
    if(!sideOpen)panelTriggerRef.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    setDetailsOpen(false);setPanelApp({id:'seating'});setPlacementStatus('');
    if(window.innerWidth<1160)window.requestAnimationFrame(()=>rootRef.current?.querySelector('.ud-side-panel')?.scrollIntoView({block:'start',behavior:motionBehavior()}));
  };
  const openPlaylist=(id?:string)=>{
    if(!scopeReady||isDirty)return;
    if(!sideOpen)panelTriggerRef.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    setDetailsOpen(false);setPanelApp({id:'music',trackId:id});
    if(window.innerWidth<1160)window.requestAnimationFrame(()=>rootRef.current?.querySelector('.ud-side-panel')?.scrollIntoView({block:'start',behavior:motionBehavior()}));
  };
  const readyInstrument=()=>scopeReady&&Boolean(actionScope&&actionScopeMatches(actionScope,workspaceSlug,readyWorkspace,dataSource))&&!workspaceLoading&&!workspaceError&&!isDirty;
  const selectPerson=(id:number)=>{
    if(!readyInstrument()||instrumentFlight.current||!depthData.contacts.some(c=>c.id===id))return;
    setPlacementSelected(id);setPlacementStatus('');
    if(window.innerWidth<1160)rootRef.current?.querySelector('.un-dial-body')?.scrollTo({top:0,behavior:motionBehavior()});
  };
  const placeGuest=async(id:number,target:number|'center')=>{
    if(!readyInstrument()||instrumentFlight.current)return;
    const person=depthData.contacts.find(c=>c.id===id);
    if(!person)return;
    if(target==='center'&&placementTable===null){selectPerson(id);return;}
    const table=target==='center'?placementTable:target;
    if(table===null||!Number.isSafeInteger(table)||table<1||table>999)return;
    setPlacementSelected(id);setPlacementHover(null);setPlacementStatus('');
    const identity=instrumentIdentity.current, path=pathIdentity.current;
    instrumentFlight.current=true;setInstrumentBusy(true);
    try{
      if(tableOf(person)!==table)await updateContact(id,{table_number:table});
      if(instrumentIdentity.current!==identity||pathIdentity.current!==path)return;
      setPlacementSelected(null);setPlacementStatus(person.name+' · '+tableLabel(table,mode));
      if(placementRoot){setDepthPath(prev=>[...prev,{kind:'table',number:table}]);setDepthPage(0);}
      if(window.innerWidth<1160)rootRef.current?.querySelector('.un-dial-body')?.scrollTo({top:0,behavior:motionBehavior()});
    }catch(e){if(instrumentIdentity.current===identity)setPlacementStatus(e instanceof Error?e.message:'Placement impossible.');}
    finally{instrumentFlight.current=false;setInstrumentBusy(false);}
  };
  const createTable=()=>{
    if(!selectedPerson||!placementRoot)return;
    const used=new Set(depthData.contacts.map(tableOf));
    let n=1;while(used.has(n)&&n<=999)n++;
    if(n<=999)void placeGuest(selectedPerson.id,n);else setPlacementStatus('Aucun numéro de table disponible.');
  };
  const savePlaylist=async(next:PlaylistTrack[])=>{
    if(!readyInstrument()||instrumentFlight.current)throw new Error('Espace indisponible ou brouillon en attente.');
    if(next.length>MAX_TRACKS)throw new Error('96 titres maximum.');
    instrumentFlight.current=true;setInstrumentBusy(true);
    try{await updateWorkspace({profile:{music_playlist:readPlaylist(next)}},'Playlist');}
    finally{instrumentFlight.current=false;setInstrumentBusy(false);}
  };
  const switchTrack=async(id:string,direction:number)=>{
    const i=music.findIndex(t=>t.id===id),j=i+direction;
    if(i<0||j<0||j>=music.length)return;
    const next=[...music];[next[i],next[j]]=[next[j],next[i]];await savePlaylist(next);
  };
  useEffect(() => { closePanel(); }, [scopeIdentity, workspaceSlug, scopeReady]);
  const [progEditorOpen, setProgEditorOpen] = useState(false);
  const [newMoment, setNewMoment] = useState({ title: '', time: '18:00', d: '60' });
  const [newFund, setNewFund] = useState({ name: '', amount: '100' });
  const [newTrack, setNewTrack] = useState({ title: '', len: '3' });

  const [applying, setApplying] = useState(false);
  const [coherenceBlock, setCoherenceBlock] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  // Identifiants SVG et ARIA uniques pour chaque instance du composant
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const gradGold = `ud-gold-${uid}`;
  const gradSilk = `ud-silk-${uid}`;
  const gradHeritage = `ud-heritage-${uid}`;
  const gradCrystal = `ud-crystal-${uid}`;
  const gradPearl = `ud-pearl-${uid}`;
  const hintId = `ud-hint-${uid}`;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const listButtonRef = useRef<HTMLButtonElement | null>(null);
  const valueInputRef = useRef<HTMLInputElement | null>(null);

  const touchRef = useRef<TouchTrack | null>(null);
  const suppressClickUntilRef = useRef(0);
  const ringAngleRef = useRef(0);
  const [ringAngle, setRingAngle] = useState(0);

  // Poursuite de la sélection et du brouillon par projet (persistés dans la session de l’onglet, jamais dans un autre espace).
  const cacheRef = useRef<Map<string, ProjectMemory>>(new Map());
  useEffect(() => {
    if (!readyWorkspace || readyWorkspace.slug !== workspaceSlug) return;
    if (session.slug === workspaceSlug) return;
    if (session.slug) cacheRef.current.set(session.slug, session.mem);
    const cached = cacheRef.current.get(workspaceSlug);
    const freshDraft = createInitialDraft({
      mode: readyWorkspace.mode,
      workspace: readyWorkspace,
      budgetItems: projBudgetItems,
      loanRate: loanScenarios[0] ? Number(loanScenarios[0].annual_rate) : undefined,
      loanInsurance: loanScenarios[0] ? Number(loanScenarios[0].insurance_monthly) : undefined,
    });
    setSession({ slug: workspaceSlug, mem: cached || initialMemory(freshDraft) });
    setDepthPath(initialTool >= 0 && initialTool < 12 ? [{kind:'tool',index:initialTool}] : []);
    setDepthPage(0);
    setArrivalState({slug:'',scope:'',ids:new Set()});
    setPlaying(false);
    setHoverTool(-1);
    setCoherenceBlock(null);
    setSuccessMsg(null);
    setLocalNotice(null);
    setListOpen(false);
    closePanel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceSlug, readyWorkspace?.slug, session.slug]);

  // Si le projet est modifié ailleurs et qu’aucun brouillon n’est en cours, l’effectif suit le projet (mise à jour atomique).
  const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(baseline), [draft, baseline]);
  useEffect(() => {
    if (isDirty && panelApp) { setPanelApp(null); setDetailsOpen(true); }
  }, [isDirty, panelApp]);
  useEffect(() => { onDraftChange?.(isDirty); }, [isDirty, onDraftChange]);
  useEffect(() => () => onDraftChange?.(false), [onDraftChange]);
  // Brouillon local persistant dans l’onglet : un rechargement le retrouve à l’identique ; il ne quitte jamais le navigateur ni l’espace concerné.
  useEffect(() => {
    if (!session.slug || session.slug !== workspaceSlug) return;
    try { sessionStorage.setItem(draftStorageKey(session.slug), JSON.stringify(session.mem)); } catch { /* stockage plein ou indisponible : le brouillon reste en mémoire de l’onglet */ }
  }, [session, workspaceSlug, draftStorageKey]);
  useEffect(() => {
    if (!readyWorkspace || session.slug !== workspaceSlug || isDirty || applying) return;
    const wh = Math.max(1, Math.round(Number(readyWorkspace.headcount || 1)));
    if (draft.planned !== wh) {
      patchMem((mem) => ({ ...mem, draft: { ...mem.draft, planned: wh }, baseline: { ...mem.baseline, planned: wh } }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyWorkspace?.headcount, readyWorkspace?.slug, workspaceSlug, session.slug, isDirty, applying]);

  // Mesure de la zone réellement libre par ResizeObserver.
  const hasPanel = !heritage && dialMode !== 'bureau';
  const narrowBody = rootWidth < 1100;
  useLayoutEffect(() => {
    const rootEl = rootRef.current;
    const measureEl = measureRef.current;
    if (!rootEl || !measureEl) return;
    const compute = () => {
      // Pendant un glisser, la taille et le centre de la rosace restent figés.
      if (touchRef.current?.drag) return;
      setRootWidth(rootEl.clientWidth || 800);
      const w = measureEl.clientWidth;
      const h = measureEl.clientHeight;
      if (w > 0 && h > 0) setDialBox({ w, h });
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(rootEl);
    ro.observe(measureEl);
    return () => ro.disconnect();
  }, [hasPanel, narrowBody]);

  // En mode panneau sous le cadran (écran étroit), fixer la hauteur de la zone de mesure depuis sa largeur (sans boucle).
  const narrowMeasureHeight = Math.round(clamp(Math.min(dialBox.w / 1.36, 340), 210, 330));

  const dialSize = useMemo(() => {
    if (heritage) return Math.max(170, Math.floor(Math.min(dialBox.w / (rootWidth < 460 ? 1.07 : 1.36), (dialBox.h - 26) / 1.14, 640)));
    if (hasPanel && narrowBody) {
      return Math.max(170, Math.floor(Math.min(dialBox.w / 1.34, narrowMeasureHeight / 1.04, 330)));
    }
    return Math.max(170, Math.floor(Math.min(dialBox.w / 1.36, (dialBox.h - 26) / 1.06, hasPanel ? 470 : 520)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialBox.w, dialBox.h, hasPanel, narrowBody, narrowMeasureHeight, heritage, rootWidth]);

  const showCaptions = dialSize >= 330 && (!heritage || rootWidth >= 460);
  const showToolListButton = 0.0955 * dialSize < 34 || rootWidth < 460;

  // Lecture vocale / guidage contextuel AIME via attributs data-aime-* natifs du bureau.
  const proj = useMemo(
    () => computeHeadcountProjection({ workspace: readyWorkspace, budgetItems: projBudgetItems, contactsConfirmed, draft }),
    [readyWorkspace, projBudgetItems, contactsConfirmed, draft]
  );

  const agendaNow = useMemo(() => buildAgenda(draft.programme, draft.delay), [draft.programme, draft.delay]);
  const momentsCount = draft.programme.length;

  const clearTransientMessages = () => {
    if (successMsg) setSuccessMsg(null);
    if (localNotice) setLocalNotice(null);
  };

  const updateDraft = (updater: (prev: DialDraft) => DialDraft) => {
    clearTransientMessages();
    setDraft((prev) => updater(prev));
  };

  // Lecture Jour J (10 minutes par pas)
  useEffect(() => {
    if (!playing || dialMode !== 'jour' || (depthActive && depthPath.length>0)) return;
    if (prefersReducedMotion()) { setPlaying(false); return; }
    const id = window.setInterval(() => {
      if (prefersReducedMotion()) { setPlaying(false); window.clearInterval(id); return; }
      setDayTime((t) => Math.min(1430, t + 10));
    }, 500);
    return () => window.clearInterval(id);
  }, [playing, dialMode, depthActive, depthPath.length]);

  useEffect(() => {
    if (playing && dayTime >= 1430) setPlaying(false);
  }, [playing, dayTime]);

  const activeEvent = agendaNow.list.filter((e) => e.at <= dayTime && e.at + e.d > dayTime).at(-1);
  const nextEvent = agendaNow.list.find((e) => e.at > dayTime);

  // Spec du champ courant pour la couronne en mode Simuler
  const fieldSpec: DialFieldSpec | null = useMemo(() => {
    if (dialMode !== 'simuler' || selectedTool < 0 || !simField) return null;
    return getFieldSpec(simField, { mode, draft, momentsCount, vendorCount: projVendors.length });
  }, [dialMode, selectedTool, simField, mode, draft, momentsCount, projVendors.length]);

  // Fonction de rotation centralisée (couronne, molette, flèches, boutons +/-)
  const turnBy = (delta: number) => {
    if (!Number.isFinite(delta) || delta === 0) return;
    if (depthActive && (depthPath.length > 0 || dialMode === 'bureau')) return;
    if (dialMode === 'bureau') {
      setHoverTool(-1);
      setSelectedTool((prev) => mod((prev < 0 ? (delta > 0 ? -1 : 0) : prev) + delta, 12));
      return;
    }
    if (dialMode === 'jour') {
      setPlaying(false);
      setDayTime((prev) => mod(Math.round(prev / 10) * 10 + 10 * Math.round(delta), 144 * 10));
      return;
    }
    // Simuler
    if (selectedTool < 0) {
      setSelectedTool(1);
      setSimField('planned');
      return;
    }
    if (!fieldSpec) {
      const nextTool = mod(selectedTool + delta, 12);
      setSelectedTool(nextTool);
      setSimField(DEFAULT_FIELD_FOR_TOOL[nextTool] || 'planned');
      return;
    }
    if (fieldSpec.key === 'months') {
      const options = [12, 24, 36];
      updateDraft((prev) => {
        const idx = Math.max(0, options.indexOf(prev.finMonths));
        return { ...prev, finMonths: options[mod(idx + Math.round(delta), 3)] };
      });
      return;
    }
    if (fieldSpec.key === 'vendor' || fieldSpec.key === 'share') {
      const limit = fieldSpec.max + 1;
      setStepIndex((prev) => mod(prev + Math.round(delta), Math.max(1, limit)));
      clearTransientMessages();
      return;
    }
    setDraft((prev) => {
      const cur = readFieldValue(fieldSpec, prev, stepIndex);
      const raw = fieldSpec.indexed ? mod(cur + delta, fieldSpec.max + 1) : cur + fieldSpec.step * delta;
      return writeFieldValue(fieldSpec, raw, prev).draft;
    });
    clearTransientMessages();
  };
  const depthWheelLocked = useRef(false);
  depthWheelLocked.current = depthActive && (depthPath.length > 0 || dialMode === 'bureau');
  const turnByRef = useRef(turnBy);
  turnByRef.current = turnBy;

  // Calcul de l’angle et des attributs ARIA de la couronne (réplique de paintDial)
  let targetAngle = 0;
  let ariaLabel = 'Cadran universel AIME';
  let ariaMin = 0;
  let ariaMax = 11;
  let ariaNow = Math.max(0, selectedTool);
  let ariaText = selectedTool >= 0 ? toolLabel(selectedTool, mode) : 'Bureau — compte à rebours';

  if (dialMode === 'bureau') {
    targetAngle = selectedTool < 0 ? 0 : selectedTool * 30;
    ariaLabel = 'Couronne du cadran — explorer les instruments';
  } else if (dialMode === 'jour') {
    targetAngle = dayTime / 4;
    ariaLabel = 'Couronne du jour J — heure de lecture';
    ariaMin = 0;
    ariaMax = 1430;
    ariaNow = dayTime;
    ariaText = hm(dayTime);
  } else if (selectedTool === 10 || !fieldSpec) {
    targetAngle = Math.max(0, selectedTool) * 30;
    ariaLabel = 'Couronne — parcourir les instruments à simuler';
    ariaNow = Math.max(0, selectedTool);
    ariaText = toolLabel(Math.max(0, selectedTool), mode);
  } else {
    const s = fieldSpec;
    const value = readFieldValue(s, draft, stepIndex);
    const range = s.stepsPerTurn;
    if (s.key === 'months') targetAngle = ([12, 24, 36].indexOf(draft.finMonths) || 0) * 120;
    else if (s.indexed) targetAngle = (360 * value) / Math.max(1, s.max + 1);
    else if (s.max <= s.min) targetAngle = 0;
    else targetAngle = s.max / s.step <= range ? (360 * value) / s.max : (mod(value / s.step, range) * 360) / range;
    ariaLabel = `Couronne — ${s.name}`;
    ariaMin = s.min;
    ariaMax = s.max;
    ariaNow = value;
    ariaText = `${numFr(value)} ${s.unit}`.trim();
  }

  useEffect(() => {
    setRingAngle((prev) => {
      const next = prefersReducedMotion() ? targetAngle : prev + mod(targetAngle - prev + 180, 360) - 180;
      ringAngleRef.current = next;
      return next;
    });
  }, [targetAngle]);

  // Ouverture d’un instrument depuis un clic / Entrée sur un pictogramme
  const openSimTool = (index: number, explicitField?: string) => {
    setPanelApp(null);
    setDepthPath([]);setDepthPage(0);
    setPlaying(false);
    setDialMode('simuler');
    setSelectedTool(index);
    setHoverTool(-1);
    const nextField = explicitField || DEFAULT_FIELD_FOR_TOOL[index] || 'planned';
    setSimField(index === 8 && mode !== 'wedding' && nextField === 'musicOption' ? 'setLength' : nextField);
    setStepIndex(0);
    setValueInputOpen(false);
    setListOpen(false);
    clearTransientMessages();
  };

  const activateTool = (index: number) => {
    setListOpen(false);
    // En mode Simuler, clic sur picto, Entrée et liste appellent tous openSimTool (même instrument, brouillon intact).
    if (dialMode === 'simuler') {
      openSimTool(index);
      return;
    }
    const def = DIAL_TOOLS[index];
    if (!def) return;
    if (depthActive) { navigateDepth({kind:'tool',index}); return; }
    if (heritage) {
      setPlaying(false);
      setDialMode('bureau');
      setSelectedTool(index);
      setHoverTool(-1);
      return;
    }
    // Mode Bureau : comportement habituel (fenêtre existante pour les outils mappés, cadran sinon).
    if (def.appId) {
      openApp(def.appId, `${toolLabel(index, mode)} (cadran AIME®)`);
      return;
    }
    openSimTool(index);
  };
  const openSelectedTool = (index: number) => {
    const def = DIAL_TOOLS[index];
    if (!def) return;
    if (index === 8) { openPlaylist(); return; }
    if (def.appId) openApp(def.appId, `Cadran : ${index}`);
    else openSimTool(index);
  };
  const activateToolRef = useRef(activateTool);
  activateToolRef.current = activateTool;

  // Gestion du pointeur : centre figé au pointerdown, capture conservée, cumul signé et valeur de départ figée.
  const angleFromCenter = (cx: number, cy: number, clientX: number, clientY: number) =>
    mod((Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI + 90, 360);

  const releaseGestureCapture = (t: TouchTrack) => {
    try {
      if (t.target.hasPointerCapture?.(t.id)) t.target.releasePointerCapture(t.id);
    } catch {
      // Capture déjà libérée par le navigateur
    }
  };

  const syncDialBoxAfterGesture = () => {
    const m = measureRef.current;
    if (m) setDialBox({ w: m.clientWidth, h: m.clientHeight });
  };

  const applyStepsFromStart = (t: TouchTrack, n: number) => {
    if (t.mode === 'bureau' || !t.specStart) {
      const nextTool = mod(t.startValue + n, 12);
      setSelectedTool((prev) => (prev === nextTool ? prev : nextTool));
      return;
    }
    const sSpec = t.specStart;
    if (sSpec.key === 'months') {
      const options = [12, 24, 36];
      const startIdx = Math.max(0, options.indexOf(t.startValue));
      const nextMonths = options[mod(startIdx + n, 3)];
      setDraft((prev) => (prev.finMonths === nextMonths ? prev : { ...prev, finMonths: nextMonths }));
    } else if (sSpec.key === 'vendor' || sSpec.key === 'share') {
      const nextStep = mod(Math.round(t.startValue + n), Math.max(1, sSpec.max + 1));
      setStepIndex((prev) => (prev === nextStep ? prev : nextStep));
    } else {
      const raw = sSpec.indexed ? mod(Math.round(t.startValue + n), sSpec.max + 1) : t.startValue + sSpec.step * n;
      setDraft((prev) => writeFieldValue(sSpec, raw, prev).draft);
    }
    clearTransientMessages();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || touchRef.current) return;
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest('[data-ud-core], [data-depth-node]')) return;
    if (depthActive && (depthPath.length > 0 || dialMode === 'bureau')) return;
    const target = (targetEl.closest('button') as HTMLElement | null) || wheelRef.current;
    if (!target) return;

    // Figer centre, mode, champ, valeur de départ et angle initial une seule fois au pointerdown.
    const b = wheelRef.current?.getBoundingClientRect();
    const cx = b && b.width ? b.left + b.width / 2 : e.clientX;
    const cy = b && b.width ? b.top + b.height / 2 : e.clientY;
    const startAngle = angleFromCenter(cx, cy, e.clientX, e.clientY);
    const frozenMode = dialMode;
    const frozenField = frozenMode === 'simuler' ? fieldSpec : null;
    const startValue = frozenMode === 'simuler'
      ? (frozenField ? readFieldValue(frozenField, draft, stepIndex) : Math.max(0, selectedTool))
      : frozenMode === 'bureau' ? Math.max(0, selectedTool) : dayTime;

    touchRef.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      cx,
      cy,
      last: startAngle,
      target,
      drag: false,
      total: 0,
      steps: 0,
      mode: frozenMode,
      specStart: frozenField,
      startValue,
      startDraft: draft,
      startDayTime: dayTime,
      startSelectedTool: selectedTool,
    };
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // Capture non disponible (environnement restreint)
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const t = touchRef.current;
    if (!t || t.id !== e.pointerId) return;
    // Seuil de 5 px pour distinguer glisser et cliquer
    if (!t.drag && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 5) return;

    const angle = angleFromCenter(t.cx, t.cy, e.clientX, e.clientY); // centre figé, pas de lecture de rect pendant le geste
    if (!t.drag) {
      t.drag = true;
      setDragging(true);
      setHoverTool(-1);
    }
    // Cumul des angles signés en traversant midi (0°/360°)
    t.total += mod(angle - t.last + 180, 360) - 180;
    t.last = angle;

    if (t.mode === 'jour') {
      setPlaying(false);
      // 144 crans de 10 minutes (même formule que clic et commandes)
      const pos = mod(Math.round(angle / 2.5), 144) * 10;
      setDayTime((prev) => (prev === pos ? prev : pos));
      return;
    }

    const stepsPerTurn = t.mode === 'bureau' || !t.specStart ? 12 : t.specStart.stepsPerTurn;
    // Arrondi du total des pas, appliqué à la valeur de départ figée
    const n = Math.round((t.total * stepsPerTurn) / 360);
    if (n !== t.steps) {
      t.steps = n;
      applyStepsFromStart(t, n);
    }
  };

  const endTurn = (e: React.PointerEvent<HTMLDivElement>) => {
    const t = touchRef.current;
    if (!t || t.id !== e.pointerId) return;
    touchRef.current = null;
    const wasDrag = t.drag;
    const wasCancel = e.type === 'pointercancel';
    setDragging(false);
    if (wasCancel) releaseGestureCapture(t);

    if (wasDrag || wasCancel || e.type === 'lostpointercapture') {
      if (wasDrag || wasCancel) suppressClickUntilRef.current = performance.now() + 350;
      if (wasDrag) window.setTimeout(syncDialBoxAfterGesture, 0);
      return;
    }

    // Relâchement d’un simple clic (sans glisser) : une seule activation, puis on neutralise le click natif qui suit.
    releaseGestureCapture(t);
    suppressClickUntilRef.current = performance.now() + 350;
    const clickedToolButton = t.target.closest('.un-dial-tool') as HTMLElement | null;
    if (clickedToolButton) {
      const idx = Number(clickedToolButton.dataset.toolIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < 12) activateToolRef.current(idx);
      return;
    }
    if (t.target !== wheelRef.current) return;
    const a = angleFromCenter(t.cx, t.cy, e.clientX, e.clientY);
    if (t.mode === 'bureau') {
      setHoverTool(-1);
      setSelectedTool(mod(Math.round(a / 30), 12));
    } else if (t.mode === 'jour') {
      setPlaying(false);
      setDayTime(mod(Math.round(a / 2.5), 144) * 10);
    } else {
      turnByRef.current(mod(a - mod(ringAngleRef.current, 360) + 180, 360) < 180 ? -1 : 1);
    }
  };

  const cancelActiveGesture = () => {
    const t = touchRef.current;
    if (!t) return false;
    touchRef.current = null;
    suppressClickUntilRef.current = performance.now() + 350;
    releaseGestureCapture(t);
    setDragging(false);
    setDraft(t.startDraft);
    setDayTime(t.startDayTime);
    setSelectedTool(t.startSelectedTool);
    syncDialBoxAfterGesture();
    return true;
  };

  // Molette uniquement sur la couronne engagée, non passive, sans toucher au zoom navigateur ni à la page ailleurs.
  useEffect(() => {
    const el = wheelRef.current;
    if (!el) return;
    let spinIdle = 0;
    const onWheelNative = (ev: WheelEvent) => {
      if (ev.ctrlKey || ev.metaKey || !ev.deltaY || depthWheelLocked.current) return;
      if ((ev.target as HTMLElement | null)?.closest('[data-ud-core], .un-dial-tool')) return;
      if (window.innerWidth <= 1000 && document.activeElement !== el) return;
      ev.preventDefault();
      const now = performance.now();
      if (now - spinIdle < 65) return;
      spinIdle = now;
      turnByRef.current(ev.deltaY > 0 ? 1 : -1);
    };
    el.addEventListener('wheel', onWheelNative, { passive: false });
    return () => el.removeEventListener('wheel', onWheelNative);
  }, []);

  const onCrownKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const dirMap: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 };
    if (dirMap[e.key]) {
      e.preventDefault();
      turnByRef.current(dirMap[e.key]);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (dialMode === 'bureau') {
        if (selectedTool >= 0) activateToolRef.current(selectedTool);
        else setSelectedTool(0);
      } else if (dialMode === 'jour') {
        setPlaying((p) => !p);
      } else {
        // En mode Simuler, Entrée passe aussi par openSimTool pour l’instrument sélectionné (sans fenêtre).
        activateToolRef.current(selectedTool >= 0 ? selectedTool : 1);
      }
      return;
    }
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const start = e.key === 'Home';
      if (dialMode === 'bureau') {
        setHoverTool(-1);
        setSelectedTool(start ? 0 : 11);
      } else if (dialMode === 'jour') {
        setPlaying(false);
        setDayTime(start ? 0 : 1430);
      } else if (fieldSpec) {
        const val = start ? fieldSpec.min : fieldSpec.max;
        if (fieldSpec.key === 'vendor' || fieldSpec.key === 'share') setStepIndex(val);
        else updateDraft((prev) => writeFieldValue(fieldSpec, val, prev).draft);
      }
    }
  };

  const enterBureau = () => {
    setOverview(false);
    closePanel();
    setDepthPath([]);setDepthPage(0);
    setPlaying(false);
    setDialMode('bureau');
    setHoverTool(-1);
    setValueInputOpen(false);
    setListOpen(false);
  };

  const enterSim = () => {
    setOverview(false);
    closePanel();
    const nextTool = selectedTool >= 0 ? selectedTool : 1;
    openSimTool(nextTool);
  };

  const enterDayJ = () => {
    setOverview(false);
    closePanel();
    setDepthPath([]);setDepthPage(0);
    setListOpen(false);
    setHoverTool(-1);
    setPlaying(false);
    setDialMode('jour');
    if (dialMode !== 'jour') {
      setDayTime((prev) => (prev >= 0 && prev < 1440 ? prev : draft.programme[0]?.t ?? 600));
    }
  };

  // Outils concernés par le brouillon (allumés comme les points verts de la référence)
  const linkedTools = useMemo(() => {
    if (!isDirty) return [] as number[];
    const links = new Set<number>();
    const bPlanned = baseline.planned;
    const plannedChanged = draft.planned !== bPlanned;
    if (plannedChanged) [1, 2, 3, 4, 7, 9].forEach((i) => links.add(i));
    if (draft.seats !== baseline.seats) [2, 9].forEach((i) => links.add(i));
    if (draft.busCapacity !== baseline.busCapacity || draft.busPrice !== baseline.busPrice) [7, 3].forEach((i) => links.add(i));
    if (draft.delay !== baseline.delay || draft.planB !== baseline.planB) [0, 7, 8, 9].forEach((i) => links.add(i));
    if (draft.finRate !== baseline.finRate || draft.finMonths !== baseline.finMonths || draft.finDownPayment !== baseline.finDownPayment || draft.finInsurance !== baseline.finInsurance || draft.finCustomPrincipal !== baseline.finCustomPrincipal) [3, 4].forEach((i) => links.add(i));
    if (draft.giftContribution !== baseline.giftContribution || draft.giftGoal !== baseline.giftGoal || draft.giftFunds !== baseline.giftFunds) [4, 3].forEach((i) => links.add(i));
    if (draft.setLength !== baseline.setLength || draft.musicOption !== baseline.musicOption || draft.tracks !== baseline.tracks) [8, 0, 3].forEach((i) => links.add(i));
    if (draft.messageText !== baseline.messageText || draft.audience !== baseline.audience || draft.savedDrafts !== baseline.savedDrafts) links.add(9);
    if (draft.sharedIds !== baseline.sharedIds || draft.showPlace !== baseline.showPlace) [11, 0].forEach((i) => links.add(i));
    if (draft.programme !== baseline.programme) [0, 11].forEach((i) => links.add(i));
    return Array.from(links);
  }, [draft, baseline, isDirty]);

  // Chiffres utiles pour l’aperçu au centre au survol / focus en mode Bureau
  const previewMetric = (idx: number): { big: string; unit: string } => {
    const budgetTotal = Number(readyWorkspace?.budget_total || 0);
    const committedTotal = projBudgetItems.reduce((s, b) => s + Number(b.committed), 0);
    const bookedVendors = projVendors.filter((v) => v.status === 'booked').length;
    const openTasks = projTasks.filter((t) => t.status !== 'done').length;
    const soiree = draft.programme.find((e) => /soirée|bal|dj/i.test(e.title));
    switch (idx) {
      case 0: return { big: `${openTasks}`, unit: `étapes à faire · ${draft.programme.length} moments` };
      case 1: return { big: numFr(contactsConfirmed), unit: `confirmations RSVP · ${numFr(draft.planned)} prévus` };
      case 2: return { big: numFr(Math.ceil(Math.max(1, Number(readyWorkspace?.headcount || 1)) / Math.max(1, draft.seats))), unit: `${mode === 'wedding' ? 'tables' : 'groupes'} au prévu · ${draft.seats} places` };
      case 3: return { big: euro(budgetTotal - committedTotal), unit: `non engagé · budget ${euro(budgetTotal)}` };
      case 4: return { big: euro(draft.giftContribution + draft.giftFunds.reduce((s, f) => s + f.amount, 0)), unit: 'contributions simulées (local)' };
      case 5: return { big: numFr(projVendors.length), unit: `${bookedVendors} confirmés · prestataires` };
      case 6: return { big: `${bookedVendors}/${projVendors.length}`, unit: 'engagements confirmés' };
      case 7: return { big: numFr(projTasks.filter((t) => t.status !== 'done' && /logistique|transport|production|salle/i.test(t.category)).length || openTasks), unit: 'actions de logistique' };
      case 8: return { big: `${soiree ? soiree.d : draft.setLength} min`, unit: mode === 'wedding' ? 'durée de set · local' : 'durée de séquence · local' };
      case 9: return { big: numFr(contactsPending), unit: 'réponses en attente à relancer' };
      case 10: return { big: numFr(projMedia.length), unit: 'photos partagées dans l’album' };
      case 11: return { big: numFr(draft.sharedIds.length), unit: 'moments autorisés (copie locale)' };
      default: return { big: '—', unit: '' };
    }
  };

  // Résumé de couronne (bandeau #hint de la référence)
  const hintText = useMemo(() => {
    if (depthActive) return 'Choisissez un pictogramme pour explorer ses éléments. Retour remonte d’un niveau.';
    if (heritage && dialMode === 'bureau') return 'Choisissez un pictogramme pour consulter ses informations.';
    if (dialMode === 'bureau') return selectedTool < 0 ? 'Tournez la couronne ou choisissez un pictogramme · Clic ou Entrée ouvre l’outil' : 'Cliquer ou Entrée ouvre l’outil sélectionné dans la fenêtre du bureau';
    if (dialMode === 'jour') return `24 heures · 10 minutes par pas · ${draft.simulatedProgramme ? 'programme de simulation' : 'programme du projet'}`;
    if (selectedTool === 10) return 'Tournez pour parcourir les instruments à simuler';
    if (!fieldSpec) return 'Choisissez un champ à régler';
    if (fieldSpec.key === 'months' || fieldSpec.key === 'rate' || fieldSpec.key === 'initial') {
      const basePrincipal = financingPrincipalFromWorkspace(readyWorkspace, projBudgetItems, draft);
      const principal = Math.max(0, basePrincipal - draft.finDownPayment);
      const selected = computeFinancingMonths(principal, draft.finRate, draft.finInsurance, [draft.finMonths])[0];
      return `${euro(selected.monthlyPayment)} / mois · ${euro(selected.totalCost)} de coût estimé (simulation)`;
    }
    switch (fieldSpec.key) {
      case 'planned': return `${numFr(draft.planned)} prévus · ${proj.newTables} ${mode === 'wedding' ? 'tables' : 'groupes'} · ${contactsConfirmed} confirmations RSVP inchangées`;
      case 'seats': return `${proj.newTables} ${mode === 'wedding' ? 'tables' : 'groupes'} · ${numFr(draft.planned)} prévus · local`;
      case 'delay': return agendaNow.clashes.length ? `${agendaNow.clashes.length} conflit(s) à vérifier · ${draft.delay} min de retard simulé` : `+${draft.delay} min simulées · aucun conflit horaire`;
      case 'gift': case 'goal': return `${euro(draft.giftContribution + draft.giftFunds.reduce((s, f) => s + f.amount, 0))} simulés · aucun paiement`;
      case 'vendor': return 'Tournez pour parcourir les fiches du projet (lecture seule)';
      case 'bus': case 'busPrice': return draft.busCapacity > 0 ? `${proj.newTrips} trajets estimés · non appliqué au budget` : 'Renseignez les places par trajet pour estimer';
      case 'setLength': return `${draft.setLength} min · simulation locale non enregistrée`;
      case 'musicOption': return `${mode === 'wedding' ? SX_TITLES[draft.musicOption] : MUSIC_FORMULA_TITLES[draft.musicOption]} · option simulée localement`;
      case 'audience': return 'Tournez pour changer de destinataire · aucun envoi';
      case 'share': return 'Tournez pour parcourir les moments · cochez dans le panneau pour autoriser';
      default: return 'Simulation locale réversible';
    }
  }, [dialMode, selectedTool, draft, fieldSpec, readyWorkspace, projBudgetItems, proj, mode, contactsConfirmed, agendaNow.clashes.length, heritage, depthActive]);

  // Application réelle UNIQUEMENT de l’effectif, après confirmation, avec relecture du projet.
  const applyHeadcount = async () => {
    if (applying || coherenceBlock || proj.blockingReason) return;
    if (!proj.changed) {
      setLocalNotice('Aucune modification d’effectif à enregistrer. Les autres réglages (tables, transport, financement, cagnotte…) restent des hypothèses locales non enregistrées.');
      return;
    }
    const target = Math.round(draft.planned);
    setApplying(true);
    setSuccessMsg(null);
    setLocalNotice(null);
    try {
      const expectedPlanned = new Map<number, number>();
      projBudgetItems.forEach((b) => {
        if (Number(b.unit_cost) > 0) expectedPlanned.set(b.id, Math.round(target * Number(b.unit_cost)));
      });

      await updateWorkspace({ headcount: target }, 'Cadran');

      // Relecture indépendante depuis l’API — jamais d’annonce de succès sans relecture du projet.
      const fresh = await fetchWorkspaceBundle(workspaceSlug, { retries: 0 });
      await refresh(true);

      const problems: string[] = [];
      if (!fresh.workspace) problems.push('projet introuvable à la relecture');
      else if (Number(fresh.workspace.headcount) !== target) problems.push(`effectif relu ${fresh.workspace.headcount} au lieu de ${target}`);

      for (const [id, expected] of expectedPlanned.entries()) {
        const row = fresh.budgetItems.find((b) => b.id === id);
        if (!row) problems.push(`poste #${id} introuvable à la relecture`);
        else if (Math.round(Number(row.planned)) !== expected) problems.push(`« ${row.label} » relu à ${row.planned} € au lieu de ${expected} €`);
      }

      if (problems.length) {
        setCoherenceBlock(`Effet réel différent de l’aperçu après relecture : ${problems.join(' ; ')}. Application bloquée jusqu’à résolution.`);
        return;
      }

      const rereadConfirmed = fresh.contacts.filter((c) => c.attendance === 'confirmed').length;
      const clean = { ...draft, planned: target };
      patchMem((mem) => ({ ...mem, draft: clean, baseline: clean }));
      setCoherenceBlock(null);
      setSuccessMsg(`Effectif appliqué et relu : ${target} personnes. Postes à coût unitaire recalculés et vérifiés. Confirmations RSVP inchangées (${rereadConfirmed}).`);
      notify('Effectif appliqué et relu dans le projet.', 'success');
    } catch (err) {
      setCoherenceBlock(`Application non confirmée par la relecture : ${err instanceof Error ? err.message : 'erreur réseau'}. Application bloquée jusqu’à vérification.`);
    } finally {
      setApplying(false);
    }
  };

  const reconcileAfterBlock = async () => {
    if (applying) return;
    setApplying(true);
    try {
      const fresh = await fetchWorkspaceBundle(workspaceSlug, { retries: 0 });
      await refresh(true);
      const target = Math.round(draft.planned);
      const problems: string[] = [];
      if (!fresh.workspace) problems.push('projet introuvable');
      else if (Number(fresh.workspace.headcount) !== target) problems.push(`effectif relu ${fresh.workspace.headcount} ≠ aperçu ${target}`);
      fresh.budgetItems.forEach((b) => {
        if (Number(b.unit_cost) > 0 && Math.round(Number(b.planned)) !== Math.round(target * Number(b.unit_cost))) {
          problems.push(`« ${b.label} » à ${b.planned} au lieu de ${Math.round(target * Number(b.unit_cost))}`);
        }
      });
      if (problems.length) {
        setCoherenceBlock(`Blocage maintenu après nouvelle relecture : ${problems.join(' ; ')}. Ajustez l’aperçu à l’état réel ou utilisez Annuler.`);
      } else {
        setCoherenceBlock(null);
        setLocalNotice('Projet relu : l’état réel correspond désormais à l’aperçu. Application réarmée (ou Annuler pour revenir).');
      }
    } catch (err) {
      setCoherenceBlock(`Nouvelle relecture impossible : ${err instanceof Error ? err.message : 'erreur réseau'}. Application toujours bloquée.`);
    } finally {
      setApplying(false);
    }
  };

  const cancelDraft = () => {
    setDraft({ ...baseline, programme: baseline.programme.map((e) => ({ ...e })), giftFunds: [...baseline.giftFunds], tracks: [...baseline.tracks], savedDrafts: [...baseline.savedDrafts], sharedIds: [...baseline.sharedIds] });
    setCoherenceBlock(null);
    setSuccessMsg(null);
    setLocalNotice('Brouillon annulé : les valeurs précédentes sont rétablies, aucun appel de modification envoyé.');
    setStepIndex(0);
  };

  const downloadSafeCopy = () => {
    const html = buildSafeProgrammeHtml({
      projectName: readyWorkspace?.name || 'Projet',
      dateText: frDate(readyWorkspace?.event_date),
      location: readyWorkspace?.location || '',
      events: draft.programme,
      delay: draft.delay,
      showPlace: draft.showPlace,
      sharedIds: draft.sharedIds,
    });
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'programme-aime-lecture-seule.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify('Copie en lecture seule téléchargée localement. Aucune publication en ligne.', 'info');
  };

  // Rendu du contenu central (#core de la référence)
  const centralDetailsButton = (label: string) => (
    <button type="button" className="ud-central-link" onClick={openDetails} aria-expanded={sideOpen && detailsOpen} aria-controls={sideOpen ? hintId + "-panel" : undefined}>{label} <span aria-hidden="true">›</span></button>
  );
  const shortImpact = () => {
    if (!fieldSpec) return '';
    switch (fieldSpec.key) {
      case 'planned': case 'unit': case 'seats': return `${proj.newTables} ${mode === 'wedding' ? 'tables' : 'groupes'} · ${proj.newMeals} repas`;
      case 'months': case 'rate': case 'initial': return hintText.split(' · ')[0];
      case 'delay': return agendaNow.clashes.length ? `${agendaNow.clashes.length} conflit(s) à vérifier` : 'Aucun conflit horaire';
      case 'bus': case 'busPrice': return draft.busCapacity > 0 ? `${proj.newTrips} trajets estimés` : '';
      default: return '';
    }
  };
  const simUnit = (label: string) => {
    const choices = (TOOL_FIELD_CHOICES[Math.max(0, selectedTool)] || []).filter((field) => !(field === 'musicOption' && mode !== 'wedding'));
    if (!heritage || choices.length < 2) return <div className="ud-unit">{label}</div>;
    return <button type="button" className="ud-unit ud-field-cycle" aria-label={`Changer le réglage : ${label}`} onClick={() => {
      setSimField(choices[(choices.indexOf(simField) + 1) % choices.length]);
      setStepIndex(0);
    }}>{label} <span aria-hidden="true">↔</span></button>;
  };
  const centralSimDetails = () => heritage && (
    <>
      {shortImpact() && <div className="ud-impact" aria-live="polite">{shortImpact()}</div>}
      <span className="ud-local-label">Simulation locale</span>
      {centralDetailsButton(isDirty ? 'Impacts · brouillon' : 'Réglages et impacts')}
    </>
  );
  const renderDepthCore = (): React.ReactNode => {
    const back = <DepthBack onClick={depthParentsBack}/>;
    const time = depthPhase ? hm(depthPhase.t) : undefined;
    const label = depthLeaf ? stepLabel(depthLeaf, depthData) : '';
    const metric = (key:string,big:string,unit:string,action?:React.ReactNode) => <>
      <div className="ud-key" data-testid="dial-core-key">{key}</div>
      <div className={`ud-big ${big.length>11?'ud-tiny':big.length>7?'ud-tight':''}`} data-testid="dial-core-big">{big}</div>
      <div className="ud-unit">{unit}</div>{action}
    </>;
    if(!scopeReady) return metric('AIME®','—','Chargement de l’espace');
    if(!depthLeaf){
      if(dialMode==='bureau'){
        const cd=countdownLabel(readyWorkspace?.event_date||'');
        return metric(readyWorkspace?.name||'Mon espace',cd?.big||'AIME®',cd?.sub||(cd?(mode==='wedding'?'avant le mariage':'avant le jour J'):'Ajoutez une date au projet'),
          <button type="button" className="ud-pill ud-mini" onClick={enterDayJ}><DialIcon name="play" size={11}/> Programme</button>);
      }
      const active=actualPhases.filter(p=>p.t<=dayTime&&p.t+p.d>dayTime).at(-1);
      return metric('Jour J',hm(dayTime),actualPhases.length?(active?.title||'Choisissez une phase'):'Aucun horaire renseigné',
        <button type="button" className="ud-pill ud-mini" onClick={openDetails}>{actualPhases.length?'Programme':'Configurer le programme'} ›</button>);
    }
    if(depthLeaf.kind==='phase')return metric('Phase · '+label,time||'—',`${depthNodes.length} instruments utiles`,back);
    if(depthLeaf.kind==='tool'){
      const index=depthLeaf.index;
      if(index===2){
        if(selectedPerson)return <><ProfileAvatar name={selectedPerson.name} className="ud-core-avatar"/><div className="ud-depth-name">{selectedPerson.name}</div><div className="ud-unit">Choisir une table</div><DepthBack label="Annuler la sélection" onClick={()=>setPlacementSelected(null)}/></>;
        const n=new Set(depthData.contacts.map(tableOf).filter(t=>t>0)).size;
        return metric(label,numFr(n),depthData.contacts.length+' invités',<>{panelApp?.id!=='seating'&&<button type="button" data-guide-action="placement" className="ud-pill ud-mini" disabled={instrumentBusy||isDirty} onClick={openPlacement}>Placer</button>}{back}</>);
      }
      if(index===8){
        const tracks=music.filter(t=>!depthPhase||t.phase===depthPhase.title);
        return metric(label,numFr(tracks.length),duration(tracks.reduce((sum,t)=>sum+t.seconds,0))+' · '+(depthPhase?.title||'Playlist'),<><button type="button" className="ud-pill ud-mini" disabled={instrumentBusy||isDirty||music.length>=MAX_TRACKS} onClick={()=>openPlaylist()}><Plus size={14}/> Titre</button>{back}</>);
      }
      if(actionScope&&index>=1&&index<=3)return <RadialActions key={workspaceSlug+':'+index} scope={actionScope} tool={index} blocked={isDirty} onSimulate={enterSim} onOpenTool={()=>openSelectedTool(index)} onBack={depthParentsBack}/>;
      const m=index===0?{big:numFr(actualPhases.length),unit:'moments du programme réel'}:previewMetric(index);
      return metric(label,m.big,m.unit,<><button type="button" className="ud-pill ud-mini" onClick={()=>openSelectedTool(index)}>{DIAL_TOOLS[index].appId?'Ouvrir':'Simuler'}</button>{back}</>);
    }
    if(depthLeaf.kind==='table'||depthLeaf.kind==='group'){
      const people=depthData.contacts.filter(c=>depthLeaf.kind==='table'?tableOf(c)===depthLeaf.number:groupOf(c)===depthLeaf.name);
      const n=people.filter(c=>c.attendance==='confirmed').length;
      const arrived=people.filter(c=>arrivals.has(c.id)).length;
      if(depthLeaf.kind==='table'&&depthLeaf.number>0){
        if(selectedPerson)return <><ProfileAvatar name={selectedPerson.name} className="ud-core-avatar"/><div className="ud-depth-name">{selectedPerson.name}</div><div className="ud-unit">{label}</div><button type="button" className="ud-pill ud-mini" disabled={instrumentBusy} onClick={()=>void placeGuest(selectedPerson.id,depthLeaf.number)}>Placer ici</button><DepthBack label="Annuler la sélection" onClick={()=>setPlacementSelected(null)}/></>;
        return metric(label,numFr(people.length),`${n} confirmés${time?' · '+arrived+' arrivés':''}`,<><button type="button" className="ud-pill ud-mini" disabled={instrumentBusy||isDirty} onClick={openPlacement}><Plus size={14}/> Invité</button>{back}</>);
      }
      return metric(label,numFr(people.length),`${n} confirmés${time?' · '+arrived+' arrivés (local)':''}`,back);
    }
    if(depthLeaf.kind==='track'){
      const track=music.find(t=>t.id===depthLeaf.id);
      if(!track)return metric('Musique','—','Titre indisponible',back);
      return <><TrackCover tone={track.cover} className="ud-track-core-cover"/><div className="ud-depth-name" title={track.title}>{track.title}</div><div className="ud-unit">{track.artist?track.artist+' · ':''}{duration(track.seconds)}</div><DepthEdit label="Modifier le titre" disabled={instrumentBusy||isDirty} onClick={()=>openPlaylist(track.id)}/>{back}</>;
    }
    if(depthLeaf.kind==='guest'&&actionScope){
      const guest=depthData.contacts.find(c=>c.id===depthLeaf.id);
      return guest?<GuestDepthCore key={workspaceSlug+':'+guest.id} guest={guest} scope={actionScope} blocked={isDirty} arrived={arrivals.has(guest.id)} onToggleArrival={()=>toggleArrival(guest.id)} onMove={n=>changeGuestTable(guest.id,n)} onBack={depthParentsBack} onDetails={()=>openApp('contacts')} time={time}/>:metric('Invité','—','Invité indisponible',back);
    }
    if(depthLeaf.kind==='budgetCategory'){
      const items=depthData.budget.filter(b=>categoryOf(b)===depthLeaf.name);
      return metric(label,euro(items.reduce((sum,b)=>sum+Number(b.planned||0),0)),items.length+' postes prévus',back);
    }
    if(depthLeaf.kind==='budgetItem'){
      const item=depthData.budget.find(b=>b.id===depthLeaf.id);
      return metric(label,item?euro(Number(item.planned||0)):'—',item?`${euro(Number(item.committed||0))} engagé · ${euro(Number(item.paid||0))} réglé`:'Poste indisponible',<><button type="button" className="ud-pill ud-mini" onClick={()=>openSelectedTool(3)}>Ouvrir</button>{back}</>);
    }
    if(depthLeaf.kind==='vendorCategory'||depthLeaf.kind==='taskCategory')return metric(label,numFr(depthNodes.length),depthLeaf.kind==='vendorCategory'?'prestataires':'tâches',back);
    if(depthLeaf.kind==='vendor'){
      const v=depthData.vendors.find(c=>c.id===depthLeaf.id);
      const status=v?({shortlist:'Présélection',contacted:'Contacté',booked:'Réservé'})[v.status]:'Indisponible';
      return metric(label,v?euro(Number(v.quoted_amount||0)):'—',status,<><button type="button" className="ud-pill ud-mini" onClick={()=>openSelectedTool(5)}>Ouvrir</button>{back}</>);
    }
    if(depthLeaf.kind==='task'){
      const t=depthData.tasks.find(c=>c.id===depthLeaf.id);
      return <><div className="ud-key">Tâche</div><div className="ud-depth-name">{label}</div><div className="ud-unit">{t?({todo:'À faire',doing:'En cours',done:'Terminée'})[t.status]:'Indisponible'}{t?.due_date?' · '+frDate(t.due_date):''}</div><button type="button" className="ud-pill ud-mini" onClick={()=>openSelectedTool(7)}>Ouvrir</button>{back}</>;
    }
    return <><div className="ud-key">Souvenir</div><div className="ud-depth-name">{label}</div><button type="button" className="ud-pill ud-mini" onClick={()=>openSelectedTool(10)}>Ouvrir l’album</button>{back}</>;
  };
  const renderCore = () => {
    if(depthActive)return renderDepthCore();
    if (dialMode === 'bureau') {
      const idx = hoverTool >= 0 ? hoverTool : selectedTool;
      if (idx >= 0) {
        const m = previewMetric(idx);
        const len = m.big.length;
        const sizeCls = len > 11 ? 'ud-tiny' : len > 7 ? 'ud-tight' : '';
        return (
          <>
            <DialIcon name={DIAL_TOOLS[idx].iconKey} size={22} strokeWidth={1.4} className="ud-top-icon" />
            <div className="ud-key" data-testid="dial-core-key">{toolLabel(idx, mode)}</div>
            <div className={`ud-big ${sizeCls}`} data-testid="dial-core-big">{m.big}</div>
            <div className="ud-unit">{m.unit}</div>
            {hoverTool >= 0 && !heritage ? (
              <div className="ud-unit" style={{ fontSize: 'clamp(9px, 2.1cqw, 12px)', marginTop: '0.8cqw' }}>{DIAL_TOOLS[idx].appId ? 'Aperçu · clic pour ouvrir' : 'Aperçu · clic pour simuler ici'}</div>
            ) : (
              <button type="button" className="ud-pill ud-dark ud-mini" onClick={() => heritage ? openSelectedTool(idx) : activateTool(idx)}>
                {DIAL_TOOLS[idx].appId || idx === 8 ? 'Ouvrir l’outil' : 'Simuler'} <DialIcon name="arrow-right" size={12} />
              </button>
            )}
          </>
        );
      }
      const cd = countdownLabel(readyWorkspace?.event_date || '');
      const big = cd ? cd.big : 'AIME®';
      const sub = !cd ? 'Ajouter une date au projet' : cd.big === 'Jour J' ? cd.sub : cd.sub || (mode === 'wedding' ? 'avant le mariage' : 'avant le jour J');
      return (
        <>
          <DialIcon name="calendar-days" size={22} strokeWidth={1.35} className="ud-top-icon" />
          <div className="ud-key">{readyWorkspace?.name || 'Compte à rebours'}</div>
          <div className={`ud-big ${big.length > 7 ? 'ud-tight' : ''}`} data-testid="dial-core-big">{big}</div>
          <div className="ud-unit">{sub}</div>
          <button type="button" className="ud-pill ud-mini" onClick={enterDayJ}>
            <DialIcon name="play" size={11} /> Programme
          </button>
        </>
      );
    }

    if (dialMode === 'jour') {
      return (
        <>
          <div className="ud-key">Jour J · {draft.simulatedProgramme ? 'simulation' : 'projet'}</div>
          <div className="ud-big" data-testid="dial-core-big" style={{ fontSize: 'clamp(22px, 10cqw, 56px)' }}>{hm(dayTime)}</div>
          <div className="ud-unit">{activeEvent ? activeEvent.title : 'Temps libre'}</div>
          <div className="un-dial-control">
            <button type="button" className="ud-circle" aria-label="Reculer de 10 minutes" onClick={() => { setPlaying(false); setDayTime((t) => mod(Math.round(t / 10) * 10 - 10, 144 * 10)); }}><DialIcon name="chevron-left" size={15} /></button>
            <button type="button" className="ud-circle ud-dark" aria-label={playing ? 'Pause lecture jour J' : 'Lecture du jour J'} onClick={() => setPlaying((p) => !p)}><DialIcon name={playing ? 'pause' : 'play'} size={15} /></button>
            <button type="button" className="ud-circle" aria-label="Avancer de 10 minutes" onClick={() => { setPlaying(false); setDayTime((t) => mod(Math.round(t / 10) * 10 + 10, 144 * 10)); }}><DialIcon name="chevron-right" size={15} /></button>
          </div>
          {heritage && nextEvent && <div className="ud-impact">À suivre · {hm(clamp(nextEvent.at, 0, 1439))} · {nextEvent.title}</div>}
          {heritage && centralDetailsButton('Programme')}
        </>
      );
    }

    // Simuler
    const tLabel = toolLabel(Math.max(0, selectedTool), mode);
    if (!fieldSpec) {
      return (
        <>
          <DialIcon name={DIAL_TOOLS[Math.max(0, selectedTool)]?.iconKey || 'camera'} size={22} className="ud-top-icon" />
          <div className="ud-key">{tLabel}</div>
          <div className="ud-big ud-tight">{projMedia.length}</div>
          <div className="ud-unit">souvenirs partagés</div>
          <div className="un-dial-control">
            <button type="button" className="ud-circle" aria-label="Instrument précédent" onClick={() => turnBy(-1)}><DialIcon name="minus" size={14} /></button>
            <button type="button" className="ud-circle ud-dark" aria-label="Ouvrir l’album partagé" onClick={() => heritage ? openSelectedTool(10) : activateTool(10)}><DialIcon name="arrow-up-right" size={14} /></button>
            <button type="button" className="ud-circle" aria-label="Instrument suivant" onClick={() => turnBy(1)}><DialIcon name="plus" size={14} /></button>
          </div>
          {centralSimDetails()}
        </>
      );
    }

    const s = fieldSpec;
    const rawVal = readFieldValue(s, draft, stepIndex);
    let bigText = numFr(rawVal);
    let bottom = s.unit;
    if (s.key === 'months') bottom = 'mois';
    else if (s.key === 'unit' || s.key === 'busPrice' || s.key === 'initial' || s.key === 'gift' || s.key === 'goal') bottom = s.key === 'unit' && draft.useCustomUnitCost ? '€ · hypothèse simulée' : '€';
    else if (s.key === 'rate') bigText = rawVal.toLocaleString('fr-FR');
    else if (s.key === 'audience') { bigText = audienceLabels(mode)[rawVal] || ''; bottom = 'brouillon local'; }
    else if (s.key === 'musicOption') {
      bigText = mode === 'wedding' ? SX_TITLES[rawVal] : MUSIC_FORMULA_TITLES[rawVal];
      bottom = euro(mode === 'wedding' ? SX_COSTS[rawVal] : MUSIC_FORMULA_COSTS[rawVal]) + ' · simulé';
    } else if (s.key === 'vendor') {
      const v = projVendors[clamp(stepIndex, 0, Math.max(0, projVendors.length - 1))];
      bigText = v ? euro(Number(v.quoted_amount)) : '—';
      bottom = v ? v.name.slice(0, 22) : 'Aucune fiche';
    } else if (s.key === 'share') {
      const ev = draft.programme[clamp(stepIndex, 0, Math.max(0, momentsCount - 1))];
      bigText = ev ? hm(ev.t) : '—';
      bottom = ev ? `${ev.title.slice(0, 18)} · ${draft.sharedIds.includes(ev.id) ? 'autorisé' : 'privé'}` : 'Aucun moment';
    }
    if (s.key === 'audience' || s.key === 'musicOption') {
      return (
        <>
          <div className="ud-key">{tLabel}</div>
          <div className={`ud-big ${bigText.length > 9 ? 'ud-tiny' : 'ud-tight'}`} data-testid="dial-core-big">{bigText}</div>
          {simUnit(bottom)}
          {renderCoreControls('Diminuer', 'Augmenter')}
          {centralSimDetails()}
        </>
      );
    }
    const len = bigText.length;
    return (
      <>
        <div className="ud-key">{tLabel}</div>
        <div className={`ud-big ${len > 9 ? 'ud-tiny' : len > 6 ? 'ud-tight' : ''}`} data-testid="dial-core-big">{bigText}</div>
        {simUnit(s.name !== tLabel ? `${s.name} · ${bottom}` : bottom)}
        {renderCoreControls('Diminuer', 'Augmenter')}
          {centralSimDetails()}
      </>
    );
  };

  const renderCoreControls = (decLabel: string, incLabel: string) => (
    <div className="un-dial-control">
      <button type="button" className="ud-circle" data-guide-action="decrease" aria-label={decLabel} onClick={() => turnBy(-1)}><DialIcon name="minus" size={14} /></button>
      {simField === 'vendor' || simField === 'share' ? (
        <button type="button" className="ud-circle ud-dark" aria-label={simField === 'share' ? 'Basculer l’autorisation de ce moment' : 'Ouvrir les fiches prestataires'} onClick={() => {
          if (simField === 'share') {
            const ev = draft.programme[clamp(stepIndex, 0, Math.max(0, momentsCount - 1))];
            if (ev) toggleShared(ev.id);
          } else openApp('vendors');
        }}><DialIcon name={simField === 'share' ? 'check' : 'arrow-up-right'} size={14} /></button>
      ) : (
        <button type="button" className={heritage?"ud-depth-edit":"ud-circle ud-dark"} data-guide-action="edit" title="Saisir une valeur exacte" aria-label="Saisir une valeur exacte" onClick={() => {
          if (heritage) { openDetails(); setValueInputOpen(true); }
          else setValueInputOpen((v) => !v);
          window.setTimeout(() => valueInputRef.current?.focus({ preventScroll: true }), 30);
        }}><DialIcon name="pencil" size={14} /></button>
      )}
      <button type="button" className="ud-circle" data-guide-action="increase" aria-label={incLabel} onClick={() => turnBy(1)}><DialIcon name="plus" size={14} /></button>
    </div>
  );

  const toggleShared = (id: number) => {
    updateDraft((prev) => ({ ...prev, sharedIds: prev.sharedIds.includes(id) ? prev.sharedIds.filter((x) => x !== id) : [...prev.sharedIds, id] }));
  };

  const headcountBlock = (
    <div className="un-dial-box" data-testid="dial-impact-summary">
      <div className="un-dial-eyebrow">Écarts avant validation</div>
      <div className="un-dial-row"><span>Effectif prévu</span><strong data-testid="dial-planned-preview">{proj.baseHeadcount} → {proj.targetHeadcount}</strong></div>
      <div className="un-dial-row"><span>Repas (portions estimées)</span><strong data-testid="dial-meals-preview">{proj.baseMeals} → {proj.newMeals}</strong></div>
      <div className="un-dial-row">
        <span>{mode === 'wedding' ? 'Tables' : 'Groupes'} ({proj.seats} pl.)</span>
        <strong><span data-testid="dial-tables-preview">{proj.baseTables} → {proj.newTables}</span> <span style={{ color: '#3f5366', fontWeight: 500 }}>({proj.newTables - proj.baseTables >= 0 ? '+' : ''}{proj.newTables - proj.baseTables})</span></strong>
      </div>
      <div className="un-dial-row"><span>Confirmations RSVP</span><strong data-testid="dial-rsvp-preview">{proj.confirmedCount} (inchangées)</strong></div>
      {proj.baseTrips !== null && proj.newTrips !== null ? (
        <div className="un-dial-row"><span>Transports</span><strong>{proj.baseTrips} → {proj.newTrips} trajets{proj.transportDelta !== null ? ` (${proj.transportDelta >= 0 ? '+' : ''}${euro(proj.transportDelta)})` : ''}</strong></div>
      ) : (
        <p style={{ color: '#3f5366', fontSize: '11px' }}>Transport : capacité par trajet non renseignée — indiquez-la ci-dessous pour estimer les navettes.</p>
      )}
      <div className="un-dial-row"><span>Enveloppes prévues</span><strong>{euro(proj.plannedBeforeTotal)} → {euro(proj.plannedAfterTotal)}</strong></div>
      <p style={{ fontSize: '10.5px' }}>Écart sur les postes recalculés par le serveur (unit_cost &gt; 0) : {proj.plannedDelta >= 0 ? '+' : ''}{euro(proj.plannedDelta)}. Enveloppe globale ({euro(proj.budgetTotal)}), engagé ({euro(proj.committedTotal)}) et payé ne changent pas à l’application.</p>
      {proj.recalcLines.length > 0 && (
        <div style={{ fontSize: '10.5px', color: '#3f5366' }}>
          {proj.recalcLines.map((l) => (
            <div key={l.id} className="un-dial-row"><span>{l.label} ({euro(l.unitCost)}/u.)</span><strong>{euro(l.before)} → {euro(l.after)}</strong></div>
          ))}
        </div>
      )}
      {proj.transportDelta !== null && <p style={{ fontSize: '10.5px' }}>L’écart transport ({euro(proj.transportDelta)}) est une estimation informative : il n’est pas ajouté au budget pour éviter tout double comptage.</p>}
      {proj.cateringMissing ? (
        <div className="un-dial-notice">
          {proj.cateringInfo.ambiguous ? 'Plusieurs tarifs repas différents existent : indiquez le tarif à utiliser pour la simulation (aucun tarif pris arbitrairement).' : 'Tarif repas non trouvé dans le budget : indiquez un tarif par personne pour l’information repas.'}
          <label className="un-dial-field" style={{ marginTop: 5 }}>Tarif repas simulé (€/pers.)
            <input type="number" min={0} step={1} value={draft.customUnitCost || ''} onChange={(e) => updateDraft((d) => ({ ...d, customUnitCost: Math.max(0, Number(e.target.value)), useCustomUnitCost: true }))} />
          </label>
        </div>
      ) : (
        <p style={{ fontSize: '10.5px' }}>Tarif repas {proj.cateringCustomUsed ? 'simulé (hypothèse non enregistrée)' : `renseigné sur le poste « ${proj.cateringInfo.sourceLabel} »`} : {euro(Number(proj.effectiveCateringRate))} / pers. — inclus dans les lignes unit_cost ci-dessus, sans double comptage.</p>
      )}
    </div>
  );

  const compactHeadcount = heritage ? <>
    <div className="ud-impact-grid">
      <div><span>{mode === 'wedding' ? 'Tables' : 'Groupes'}</span><strong>{proj.newTables}</strong><small>{proj.newTables - proj.baseTables >= 0 ? '+' : ''}{proj.newTables - proj.baseTables} vs initial</small></div>
      <div><span>Repas</span><strong>{proj.newMeals}</strong><small>{proj.confirmedCount} RSVP inchangés</small></div>
      <div className="ud-impact-wide"><span>Postes recalculés · estimation</span><strong>{euro(proj.plannedAfterTotal)}</strong><small>{proj.plannedDelta >= 0 ? '+' : ''}{euro(proj.plannedDelta)} · hors transport estimé</small></div>
    </div>
    <details className="ud-disclosure"><summary>Calculs et hypothèses détaillés</summary>{headcountBlock}</details>
  </> : headcountBlock;

  const renderSimPanel = () => {
    const idx = Math.max(0, selectedTool);
    const name = toolLabel(idx, mode);
    const choices = (TOOL_FIELD_CHOICES[idx] || []).filter((f) => !(f === 'musicOption' && mode !== 'wedding'));
    return (
      <>
        {!heritage && <><div className="un-dial-eyebrow">Simulation · instrument {idx + 1} / 12</div>
        <label className="un-dial-field">Instrument simulé
          <select aria-label="Instrument à simuler" value={idx} onChange={(e) => openSimTool(Number(e.target.value))}>
            {DIAL_TOOLS.map((t) => <option key={t.index} value={t.index}>{toolLabel(t.index, mode)}</option>)}
          </select>
        </label></>}

        {choices.length > 1 && (
          <div className="un-dial-chips" role="group" aria-label="Champ réglé par la couronne">
            {choices.map((f) => {
              const spec = getFieldSpec(f, { mode, draft, momentsCount, vendorCount: projVendors.length });
              return <button key={f} type="button" className={`ud-chip ${simField === f ? 'ud-on' : ''}`} onClick={() => setSimField(f)}>{f === 'unit' ? 'Tarif simulé' : spec.name.split(' (')[0]}</button>;
            })}
          </div>
        )}

        {valueInputOpen && fieldSpec && !fieldSpec.indexed && fieldSpec.key !== 'months' && !(heritage && idx === 1 && fieldSpec.key === 'planned') && (
          <label className="un-dial-field">{fieldSpec.name} (saisie locale)
            <input
              ref={valueInputRef}
              type="number"
              min={fieldSpec.min}
              max={fieldSpec.max}
              step={fieldSpec.step}
              value={readFieldValue(fieldSpec, draft, stepIndex)}
              onChange={(e) => updateDraft((prev) => writeFieldValue(fieldSpec, Number(e.target.value), prev).draft)}
              aria-label={`Saisie ${fieldSpec.name}`}
            />
          </label>
        )}

        {idx === 1 && (
          <>
            {!heritage && <h4>Effectif prévu</h4>}
            <div className="un-dial-chips">
              {[-10, -1, 1, 10].map((step) => (
                <button key={step} type="button" className="ud-chip" onClick={() => updateDraft((d) => ({ ...d, planned: clamp(Math.round(d.planned + step), 1, 5000) }))}>{step > 0 ? `+${step}` : step}</button>
              ))}
            </div>
            <label className="un-dial-field">Effectif prévu (brouillon réversible)
              <input type="number" min={1} step={1} data-testid="dial-headcount-input" ref={heritage && simField === "planned" ? valueInputRef : undefined} value={Number.isFinite(draft.planned) ? draft.planned : ''} onChange={(e) => updateDraft((d) => ({ ...d, planned: e.target.value === '' ? 0 : Number(e.target.value) }))} />
            </label>
            {!heritage && <p>Le nombre prévu estime les repas et les tables. Il est distinct des confirmations RSVP ({contactsConfirmed}), qui ne changent pas.</p>}
            <label className="un-dial-field">Places par table (capacité)
              <input type="number" min={1} max={100} step={1} data-testid="dial-seats-input" value={draft.seats} onChange={(e) => updateDraft((d) => ({ ...d, seats: Math.max(1, Math.round(Number(e.target.value) || 1)) }))} />
            </label>
            {!heritage && <p style={{ fontSize: '11px' }}>Capacité par table : paramètre de simulation (non enregistré comme colonne du projet).</p>}
            {compactHeadcount}
            <p className="ud-sim-note">Seul l’effectif peut être enregistré. Capacité, transports et hypothèses restent locaux.</p>
            <button type="button" className="ud-pill" onClick={() => openApp('contacts', 'Depuis le cadran AIME®')}>Ouvrir Invitations & RSVP <DialIcon name="arrow-up-right" size={13} /></button>
          </>
        )}

        {idx === 0 && (
          <>
            <h4>Programme & décalage</h4>
            <label className="un-dial-field">Retard simulé (minutes)
              <input type="number" min={0} max={240} step={10} value={draft.delay} onChange={(e) => updateDraft((d) => ({ ...d, delay: clamp(Number(e.target.value), 0, 240) }))} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '12px', color: '#12283c' }}>
              <input type="checkbox" checked={draft.planB} onChange={(e) => updateDraft((d) => ({ ...d, planB: e.target.checked }))} /> Plan B simulé (pluie / repli)
            </label>
            {draft.planB && (
              <label className="un-dial-field">Lieu de repli (local)
                <input type="text" value={draft.shelter} onChange={(e) => updateDraft((d) => ({ ...d, shelter: e.target.value }))} placeholder="Ex. Orangerie" />
              </label>
            )}
            {agendaNow.clashes.length > 0 && <div className="un-dial-notice">{agendaNow.clashes.join(' ')}</div>}
            <div className="un-dial-schedule">
              {agendaNow.list.map((ev) => (
                <button key={ev.id} type="button" onClick={() => { enterDayJ(); setDayTime(clamp(Math.round(ev.at / 10) * 10, 0, 1430)); }}>
                  <time>{hm(clamp(ev.at, 0, 1439))}</time><span>{ev.title}</span>
                </button>
              ))}
              {agendaNow.list.length === 0 && <p>Aucun moment renseigné.</p>}
            </div>
            <button type="button" className="ud-pill" onClick={() => setProgEditorOpen((v) => !v)}>Modifier les horaires (local)</button>
            {progEditorOpen && renderProgrammeEditor()}
            <button type="button" className="ud-pill ud-dark" onClick={() => openApp('planning')}>Ouvrir le Planning <DialIcon name="arrow-up-right" size={13} /></button>
          </>
        )}

        {idx === 2 && (
          <>
            <h4>{mode === 'wedding' ? 'Tables & places' : 'Groupes & places'}</h4>
            <label className="un-dial-field">Places par table
              <input type="number" min={1} max={60} value={draft.seats} onChange={(e) => updateDraft((d) => ({ ...d, seats: Math.max(1, Math.round(Number(e.target.value) || 1)) }))} />
            </label>
            <div className="un-dial-box">
              <div className="un-dial-row"><span>Au prévu</span><strong>{proj.baseTables} tables</strong></div>
              <div className="un-dial-row"><span>Avec la simulation</span><strong>{proj.newTables} tables</strong></div>
              <div className="un-dial-row"><span>Capacité</span><strong>{proj.newTables * draft.seats} places</strong></div>
              <div className="un-dial-row"><span>Places libres</span><strong>{Math.max(0, proj.newTables * draft.seats - draft.planned)}</strong></div>
              <div className="un-dial-row"><span>Pour confirmer ({contactsConfirmed})</span><strong>{Math.ceil(contactsConfirmed / draft.seats)} tables</strong></div>
            </div>
            {compactHeadcount}
            <button type="button" className="ud-pill ud-dark" onClick={() => openApp('seating')}>Ouvrir le plan de table <DialIcon name="arrow-up-right" size={13} /></button>
          </>
        )}

        {idx === 3 && renderBudgetFinancePanel()}

        {idx === 4 && (
          <>
            <span className="un-dial-badge">Simulation locale · aucun paiement</span>
            <h4>Cagnotte participative</h4>
            <p>Fonctions reprises de la référence : contributions déclaratives et objectif. Aucun encaissement ni paiement réel.</p>
            <label className="un-dial-field">Contribution simulée (€)
              <input type="number" min={0} step={25} value={draft.giftContribution} onChange={(e) => updateDraft((d) => ({ ...d, giftContribution: Math.max(0, Number(e.target.value)) }))} />
            </label>
            <label className="un-dial-field">Objectif (€) — à renseigner si souhaité
              <input type="number" min={0} step={100} value={draft.giftGoal} onChange={(e) => updateDraft((d) => ({ ...d, giftGoal: Math.max(0, Number(e.target.value)) }))} />
            </label>
            {(() => {
              const totalGift = draft.giftContribution + draft.giftFunds.reduce((s, f) => s + f.amount, 0);
              return (
                <div className="un-dial-box">
                  <div className="un-dial-row"><span>Total simulé</span><strong>{euro(totalGift)}</strong></div>
                  <div className="un-dial-row"><span>Reste vers l’objectif</span><strong>{draft.giftGoal > 0 ? euro(Math.max(0, draft.giftGoal - totalGift)) : 'Objectif non défini'}</strong></div>
                </div>
              );
            })()}
            {draft.giftFunds.length > 0 && (
              <div>
                {draft.giftFunds.map((f) => (
                  <div key={f.id} className="un-dial-row"><span>{f.name}</span><strong>{euro(f.amount)} <button type="button" className="ud-chip" style={{ marginLeft: 4, padding: '1px 6px' }} onClick={() => updateDraft((d) => ({ ...d, giftFunds: d.giftFunds.filter((x) => x.id !== f.id) }))} aria-label={`Retirer ${f.name}`}>×</button></strong></div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <input type="text" placeholder="Origine (ex. Famille Laurent)" aria-label="Origine de la participation locale" value={newFund.name} onChange={(e) => setNewFund((f) => ({ ...f, name: e.target.value }))} />
              <div style={{ display: 'flex', gap: 5 }}>
                <input type="number" min={1} aria-label="Montant de la participation locale" value={newFund.amount} onChange={(e) => setNewFund((f) => ({ ...f, amount: e.target.value }))} />
                <button type="button" className="ud-pill" onClick={() => {
                  const amt = Number(newFund.amount);
                  if (!newFund.name.trim() || amt <= 0) return;
                  updateDraft((d) => ({ ...d, giftFunds: [...d.giftFunds, { id: `${Date.now()}-${Math.random()}`, name: newFund.name.trim(), amount: amt }] }));
                  setNewFund({ name: '', amount: '100' });
                }}>Ajouter</button>
              </div>
            </div>
            <button type="button" className="ud-pill ud-dark" onClick={() => openSimTool(3, 'months')}>Simuler le financement</button>
          </>
        )}

        {(idx === 5 || idx === 6) && renderVendorsSimPanel(idx)}

        {idx === 7 && (
          <>
            <h4>Logistique & navettes</h4>
            <label className="un-dial-field">Places par trajet (0 = non renseigné)
              <input type="number" min={0} max={200} value={draft.busCapacity} onChange={(e) => updateDraft((d) => ({ ...d, busCapacity: Math.max(0, Math.round(Number(e.target.value) || 0)) }))} />
            </label>
            <label className="un-dial-field">Prix estimé par trajet (€, 0 = à chiffrer)
              <input type="number" min={0} step={5} value={draft.busPrice} onChange={(e) => updateDraft((d) => ({ ...d, busPrice: Math.max(0, Number(e.target.value) || 0) }))} />
            </label>
            {compactHeadcount}
            <button type="button" className="ud-pill ud-dark" onClick={() => openApp('logistics')}>Ouvrir la logistique <DialIcon name="arrow-up-right" size={13} /></button>
          </>
        )}

        {idx === 8 && renderMusicSimPanel()}

        {idx === 9 && renderMessagesSimPanel()}

        {idx === 10 && (
          <>
            <h4>Souvenirs partagés</h4>
            <p>L’album est une application existante du bureau : {projMedia.length} photo(s) actuellement partagée(s).</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
              {projMedia.slice(0, 3).map((m) => <img key={m.id} src={m.url} alt={m.caption} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} />)}
            </div>
            <button type="button" className="ud-pill ud-dark" onClick={() => openApp('album')}>Ouvrir l’album partagé <DialIcon name="arrow-up-right" size={13} /></button>
          </>
        )}

        {idx === 11 && renderSecuritySimPanel()}
      </>
    );
  };

  const renderBudgetFinancePanel = () => {
    const autoPrincipal = financingPrincipalFromWorkspace(readyWorkspace, projBudgetItems, draft);
    const capital = Math.max(0, autoPrincipal - draft.finDownPayment);
    const three = computeFinancingMonths(capital, draft.finRate, draft.finInsurance, [12, 24, 36]);
    return (
      <>
        <h4>Budget & financement</h4>
        <p>Même moteur de calcul (<code>computeLoan</code>) et mêmes hypothèses d’assurance que le simulateur de crédit existant.</p>
        <div className="un-dial-box">
          {three.map((row) => (
            <button key={row.months} type="button" className={`ud-chip ${draft.finMonths === row.months ? 'ud-on' : ''}`} style={{ width: '100%', justifyContent: 'space-between', display: 'flex', padding: '7px 9px', marginBottom: 3 }} onClick={() => updateDraft((d) => ({ ...d, finMonths: row.months }))}>
              <span>{row.months} mois</span><strong>{euro(row.monthlyPayment)} / mois</strong>
            </button>
          ))}
        </div>
        <p style={{ fontSize: '11px' }}>Base avant apport : {euro(autoPrincipal)} ({draft.finCustomPrincipal > 0 ? 'montant libre simulé' : 'enveloppe non engagée budget − engagé'}).</p>
        <label className="un-dial-field">Montant à financer libre (0 = suivre le reste non engagé)
          <input type="number" min={0} step={100} value={draft.finCustomPrincipal} onChange={(e) => updateDraft((d) => ({ ...d, finCustomPrincipal: Math.max(0, Number(e.target.value) || 0) }))} />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <label className="un-dial-field">Taux annuel (%)
            <input type="number" min={0} max={30} step={0.1} value={draft.finRate} onChange={(e) => updateDraft((d) => ({ ...d, finRate: Math.max(0, Number(e.target.value) || 0) }))} />
          </label>
          <label className="un-dial-field">Apport (€)
            <input type="number" min={0} step={100} value={draft.finDownPayment} onChange={(e) => updateDraft((d) => ({ ...d, finDownPayment: Math.max(0, Number(e.target.value) || 0) }))} />
          </label>
        </div>
        <label className="un-dial-field">Assurance mensuelle (€) — hypothèse du simulateur
          <input type="number" min={0} step={1} value={draft.finInsurance} onChange={(e) => updateDraft((d) => ({ ...d, finInsurance: Math.max(0, Number(e.target.value) || 0) }))} />
        </label>
        <div className="un-dial-box">
          <div className="un-dial-row"><span>Capital emprunté</span><strong>{euro(capital)}</strong></div>
          <div className="un-dial-row"><span>Coût total estimé ({draft.finMonths} m)</span><strong>{euro(three.find((r) => r.months === draft.finMonths)?.totalCost ?? 0)}</strong></div>
        </div>
        <p style={{ fontSize: '10.5px' }}>Simulation indicative non contractuelle, hors frais de dossier. Hypothèses non enregistrées dans le projet.</p>
        <div className="un-dial-chips">
          <button type="button" className="ud-pill ud-dark" onClick={() => openApp('budget', undefined, true)}>Simulateur complet <DialIcon name="arrow-up-right" size={12} /></button>
          <button type="button" className="ud-pill" onClick={() => openApp('budget')} data-testid="open-budget-window">Ouvrir Budget</button>
        </div>
      </>
    );
  };

  const renderVendorsSimPanel = (idx: number) => {
    const current: Vendor | undefined = projVendors.length ? projVendors[clamp(stepIndex, 0, projVendors.length - 1)] : undefined;
    return (
      <>
        <span className="un-dial-badge">Données réelles · lecture seule</span>
        <h4>{idx === 5 ? 'Prestataires' : 'Contrats & engagements'}</h4>
        {current ? (
          <div className="un-dial-box">
            <h4 style={{ fontSize: '14px' }}>{current.name}</h4>
            <div className="un-dial-row"><span>Devis</span><strong>{euro(Number(current.quoted_amount))}</strong></div>
            <div className="un-dial-row"><span>Catégorie</span><strong>{current.category}</strong></div>
            <div className="un-dial-row"><span>Statut</span><strong>{current.status === 'booked' ? 'Réservé' : current.status === 'contacted' ? 'Contacté' : 'Sélectionné'}</strong></div>
          </div>
        ) : (
          <p>Aucune fiche dans ce projet. Ajoutez vos prestataires depuis le carnet.</p>
        )}
        <p>Tournez la couronne pour parcourir les {projVendors.length} fiche(s) du projet. Aucune modification de contrat ou paiement depuis la couronne.</p>
        <div className="un-dial-chips">
          <button type="button" className="ud-pill ud-dark" onClick={() => openApp('vendors')}>Carnet prestataires <DialIcon name="arrow-up-right" size={12} /></button>
          <button type="button" className="ud-pill" onClick={() => openApp('contracts')}>Contrats</button>
        </div>
      </>
    );
  };

  const renderMusicSimPanel = () => {
    const totalTracks = draft.tracks.reduce((s, t) => s + t.len, 0);
    // Réutilise la logique de créneau de saxophone de la référence (agenda + clashes).
    const extraEvents = [];
    if (mode === 'wedding') {
      if (draft.musicOption & 1) extraEvents.push({ id: -1, title: 'Option · Vin d’honneur', t: draft.saxStart, d: 90, fixed: true, share: false });
      if (draft.musicOption & 2) extraEvents.push({ id: -2, title: 'Option · Soirée', t: draft.nightStart, d: draft.setLength, fixed: false, share: false });
    }
    const musicAgenda = buildAgenda([...draft.programme, ...extraEvents], draft.delay);
    const optTitles = mode === 'wedding' ? SX_TITLES : MUSIC_FORMULA_TITLES;
    const optCosts = mode === 'wedding' ? SX_COSTS : MUSIC_FORMULA_COSTS;
    return (
      <>
        <span className="un-dial-badge">Simulation locale · non réservée</span>
        <h4>{mode === 'wedding' ? 'Musique & option live' : 'Séquences & animations'}</h4>
        <label className="un-dial-field">Durée du set / de séquence (min)
          <input type="number" min={5} max={600} step={5} value={draft.setLength} onChange={(e) => updateDraft((d) => ({ ...d, setLength: Math.max(5, Number(e.target.value) || 5) }))} />
        </label>
        <label className="un-dial-field">{mode === 'wedding' ? 'Option musicale (tarifs d’exemple de la référence)' : 'Formule musicale simulée'}
          <select value={draft.musicOption} onChange={(e) => updateDraft((d) => ({ ...d, musicOption: Number(e.target.value) }))}>
            {optTitles.map((t, i) => <option key={t} value={i}>{t} — {euro(optCosts[i])}</option>)}
          </select>
        </label>
        {mode === 'wedding' && draft.musicOption > 0 && (
          <p style={{ fontSize: '10.5px' }}>Référence : Vin d’honneur 650 € (90 min), soirée 850 €, les deux 1 500 €. Tarifs d’exemple simulés, non ajoutés au budget validé.</p>
        )}
        {mode === 'wedding' && Boolean(draft.musicOption & 1) && (
          <label className="un-dial-field">Début option cocktail
            <input type="time" value={hm(draft.saxStart)} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); updateDraft((d) => ({ ...d, saxStart: (h || 0) * 60 + (m || 0) })); }} />
          </label>
        )}
        {mode === 'wedding' && Boolean(draft.musicOption & 2) && (
          <label className="un-dial-field">Début option soirée
            <input type="time" value={hm(draft.nightStart)} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); updateDraft((d) => ({ ...d, nightStart: (h || 0) * 60 + (m || 0) })); }} />
          </label>
        )}
        <div className="un-dial-box">
          <div className="un-dial-row"><span>Playlist locale</span><strong>{draft.tracks.length} titre(s) · {totalTracks} min</strong></div>
          <div className="un-dial-row"><span>Créneau restant</span><strong>{Math.max(0, draft.setLength - totalTracks)} min</strong></div>
        </div>
        {totalTracks > draft.setLength && <div className="un-dial-notice">La sélection dépasse la durée du créneau simulé.</div>}
        {musicAgenda.clashes.length > 0 && <div className="un-dial-notice">{musicAgenda.clashes[0]}</div>}
        {draft.tracks.map((t) => (
          <div key={t.id} className="un-dial-row"><span>{t.title}</span><strong>{t.len} min</strong></div>
        ))}
        <div style={{ display: 'flex', gap: 4 }}>
          <input type="text" placeholder="Titre / séquence" aria-label="Titre du morceau simulé" value={newTrack.title} onChange={(e) => setNewTrack((t) => ({ ...t, title: e.target.value }))} />
          <input type="number" min={1} aria-label="Durée du morceau simulé" style={{ width: 58 }} value={newTrack.len} onChange={(e) => setNewTrack((t) => ({ ...t, len: e.target.value }))} />
          <button type="button" className="ud-pill" onClick={() => {
            if (!newTrack.title.trim()) return;
            updateDraft((d) => ({ ...d, tracks: [...d.tracks, { id: `${Date.now()}`, title: newTrack.title.trim(), len: Math.max(1, Number(newTrack.len) || 3) }] }));
            setNewTrack({ title: '', len: '3' });
          }}>+</button>
        </div>
      </>
    );
  };

  const renderMessagesSimPanel = () => {
    const autoText = buildDraftMessage({
      mode,
      workspaceName: readyWorkspace?.name || 'Notre projet',
      dateText: frDate(readyWorkspace?.event_date),
      location: readyWorkspace?.location || '',
      draft,
      confirmedCount: contactsConfirmed,
    });
    const text = draft.messageText || autoText;
    const auds = audienceLabels(mode);
    return (
      <>
        <span className="un-dial-badge">Brouillons locaux · aucun envoi réel</span>
        <h4>Messages</h4>
        <div className="un-dial-chips" role="group" aria-label="Destinataire du brouillon">
          {auds.map((a, i) => (
            <button key={a} type="button" className={`ud-chip ${draft.audience === i ? 'ud-on' : ''}`} onClick={() => updateDraft((d) => ({ ...d, audience: i }))}>{a}</button>
          ))}
        </div>
        <div className="un-dial-preview-note" data-testid="dial-message-preview">{text}</div>
        <label className="un-dial-field">Personnaliser le brouillon (local)
          <textarea value={text} onChange={(e) => updateDraft((d) => ({ ...d, messageText: e.target.value }))} aria-label="Texte du brouillon local" />
        </label>
        <div className="un-dial-chips">
          <button type="button" className="ud-pill ud-dark" onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              notify('Brouillon copié. Aucun message n’a été envoyé.', 'info');
            } catch {
              setLocalNotice('Sélectionnez le texte pour le copier manuellement.');
            }
          }}><DialIcon name="copy" size={12} /> Copier</button>
          <button type="button" className="ud-pill" onClick={() => {
            updateDraft((d) => ({ ...d, savedDrafts: [...d.savedDrafts, { id: `${Date.now()}`, title: auds[d.audience], note: text }] }));
            setLocalNotice('Brouillon conservé dans la mémoire de simulation du cadran uniquement.');
          }}>Garder en simulation</button>
          {draft.messageText && <button type="button" className="ud-chip" onClick={() => updateDraft((d) => ({ ...d, messageText: '' }))}>Texte auto</button>}
        </div>
        {draft.savedDrafts.length > 0 && (
          <div className="un-dial-box">
            <div className="un-dial-eyebrow">Brouillons locaux ({draft.savedDrafts.length})</div>
            {draft.savedDrafts.map((m) => <div key={m.id} className="un-dial-row"><span>{m.title}</span><strong style={{ fontSize: '11px' }}>{m.note.slice(0, 28)}…</strong></div>)}
          </div>
        )}
        <p>Aucun envoi automatique. Pour envoyer réellement, passez par l’app Invitations.</p>
        <button type="button" className="ud-pill" onClick={() => openApp('contacts')}>Ouvrir Invitations <DialIcon name="arrow-up-right" size={12} /></button>
      </>
    );
  };

  const renderSecuritySimPanel = () => {
    const selected = draft.programme.filter((e) => draft.sharedIds.includes(e.id));
    const idxMoment = draft.programme[clamp(stepIndex, 0, Math.max(0, draft.programme.length - 1))];
    return (
      <>
        <span className="un-dial-badge">Lecture seule · export local</span>
        <h4>Sécurité & partage</h4>
        <p>Seuls les moments autorisés ci-dessous figurent dans la copie. Noms des invités, montants et notes restent privés. Aucune publication en ligne ni synchronisation.</p>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '12px', color: '#12283c' }}>
          <input type="checkbox" checked={draft.showPlace} onChange={(e) => updateDraft((d) => ({ ...d, showPlace: e.target.checked }))} /> Afficher le lieu sur la copie
        </label>
        {idxMoment && (
          <button type="button" className="ud-pill" onClick={() => toggleShared(idxMoment.id)}>
            <DialIcon name={draft.sharedIds.includes(idxMoment.id) ? 'eye-off' : 'eye'} size={13} />
            {draft.sharedIds.includes(idxMoment.id) ? 'Retirer' : 'Inclure'} « {idxMoment.title.slice(0, 20)} » (couronne)
          </button>
        )}
        <div className="un-dial-schedule" style={{ maxHeight: 120 }}>
          {draft.programme.map((ev) => (
            <label key={ev.id} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 7px', borderRadius: 8, background: 'rgba(255,255,255,0.75)', fontSize: '11.5px', color: '#12283c' }}>
              <input type="checkbox" checked={draft.sharedIds.includes(ev.id)} onChange={() => toggleShared(ev.id)} />
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{hm(ev.t)}</strong>
              <span style={{ flex: 1 }}>{ev.title}</span>
            </label>
          ))}
        </div>
        <div className="un-dial-box">
          <div className="un-dial-eyebrow">Aperçu de la copie ({selected.length})</div>
          <p style={{ color: '#12283c', fontWeight: 600 }}>{readyWorkspace?.name} · {frDate(readyWorkspace?.event_date)}{draft.showPlace ? ` · ${readyWorkspace?.location}` : ''}</p>
          {selected.slice(0, 4).map((ev) => <div key={ev.id} className="un-dial-row"><span>{hm(ev.t + (ev.fixed ? 0 : draft.delay))}</span><strong>{ev.title}</strong></div>)}
          {selected.length === 0 && <p>Aucun moment autorisé pour l’instant.</p>}
        </div>
        <div className="un-dial-chips">
          <button type="button" className="ud-pill ud-dark" onClick={downloadSafeCopy}><DialIcon name="download" size={12} /> Fichier .html</button>
          <button type="button" className="ud-pill" onClick={() => openApp('website')}>Site public (app)</button>
        </div>
      </>
    );
  };

  const renderProgrammeEditor = () => (
    <div className="un-dial-box" style={{ gap: 6 }}>
      <p style={{ fontSize: '11px' }}>Ajout local au cadran (non enregistré dans le projet sans passer par le Planning).</p>
      <input type="text" placeholder="Nom du moment" aria-label="Nom du moment local" value={newMoment.title} onChange={(e) => setNewMoment((m) => ({ ...m, title: e.target.value }))} />
      <div style={{ display: 'flex', gap: 5 }}>
        <input type="time" aria-label="Horaire du moment local" value={newMoment.time} onChange={(e) => setNewMoment((m) => ({ ...m, time: e.target.value }))} />
        <input type="number" min={5} aria-label="Durée du moment local" value={newMoment.d} onChange={(e) => setNewMoment((m) => ({ ...m, d: e.target.value }))} />
      </div>
      <button type="button" className="ud-pill" onClick={() => {
        const [h, mm] = newMoment.time.split(':').map(Number);
        if (!newMoment.title.trim() || !Number.isFinite(h) || !Number.isFinite(mm)) return;
        const t = h * 60 + mm;
        updateDraft((d) => ({ ...d, programme: [...d.programme, { id: Date.now(), title: newMoment.title.trim(), t, d: Math.max(5, Number(newMoment.d) || 60), fixed: false, share: false }].sort((a, b) => a.t - b.t) }));
        setNewMoment({ title: '', time: '18:00', d: '60' });
      }}>Ajouter ce moment localement</button>
    </div>
  );

  const renderDayPanel = () => {
    if(depthActive) return <>
      <div className="un-dial-eyebrow">Programme réel du projet</div>
      <h4>{frDate(readyWorkspace?.event_date)}</h4>
      <div className="un-dial-schedule" style={{maxHeight:280}}>{actualPhases.map(p=><button type="button" key={p.id} onClick={()=>{navigateDepth({kind:'phase',id:p.id});setDetailsOpen(false);}}><time>{hm(p.t)}</time><span>{p.title}</span></button>)}</div>
      {!actualPhases.length&&<p>Aucun horaire renseigné. Ajoutez les moments dans le Planning.</p>}
      <button type="button" className="ud-pill" onClick={()=>openApp('website')}>Modifier le programme</button>
      <button type="button" className="ud-pill" onClick={()=>{setDetailsOpen(false);openSimTool(0,'delay');}}>Simuler un retard</button>
    </>;
    const projectHasTimes = parseProgramme(readyWorkspace?.profile?.program_note).length > 0;
    const showEmptyPrompt = !projectHasTimes && draft.programme.length === 0 && !draft.simulatedProgramme;
    return (
      <>
        <div className="un-dial-eyebrow">Jour J · déroulé</div>
        <h4>{frDate(readyWorkspace?.event_date)}</h4>
        {draft.simulatedProgramme && <span className="un-dial-badge ud-warn">Programme d’exemple simulé — non enregistré</span>}
        {!draft.simulatedProgramme && (!projectHasTimes || JSON.stringify(draft.programme) !== JSON.stringify(parseProgramme(readyWorkspace?.profile?.program_note))) && (
          <span className="un-dial-badge">Programme édité localement — non enregistré</span>
        )}

        {showEmptyPrompt ? (
          <div className="un-dial-box">
            <p>Aucun horaire n’est renseigné dans le programme du projet.</p>
            <button type="button" className="ud-pill ud-dark" onClick={() => setProgEditorOpen(true)}>Saisir un horaire</button>
            <button type="button" className="ud-pill" onClick={() => updateDraft((d) => ({ ...d, programme: sampleProgramme(mode), simulatedProgramme: true }))}>Explorer une simulation</button>
          </div>
        ) : (
          <div className="un-dial-schedule" style={{ maxHeight: 180 }}>
            {agendaNow.list.map((ev) => (
              <button
                key={ev.id}
                type="button"
                className={activeEvent && activeEvent.id === ev.id ? 'ud-on' : ''}
                onClick={() => { if(depthActive && actualPhases.some(p=>p.id===ev.id)){navigateDepth({kind:'phase',id:ev.id});}else{setPlaying(false);setDayTime(clamp(Math.round(ev.at / 10) * 10, 0, 1430));} if (heritage) setDetailsOpen(false); }}
              >
                <time>{hm(clamp(ev.at, 0, 1439))}</time><span>{ev.title}</span>
              </button>
            ))}
            {agendaNow.list.length === 0 && <p>Aucun moment au programme.</p>}
          </div>
        )}

        <div className="un-dial-box">
          <div className="un-dial-eyebrow">{activeEvent ? 'En cours' : 'Entre deux moments'}</div>
          <h4 style={{ fontSize: '13.5px' }}>{activeEvent ? activeEvent.title : 'Temps libre'}</h4>
          {activeEvent && <p>Prévu {hm(activeEvent.t)} · projeté {hm(activeEvent.at)} · fin {hm(activeEvent.at + activeEvent.d)}</p>}
          <p style={{ fontSize: '11px' }}>{nextEvent ? `À suivre · ${hm(clamp(nextEvent.at, 0, 1439))} · ${nextEvent.title}` : 'Fin du programme.'}</p>
        </div>

        {agendaNow.clashes.length > 0 && <div className="un-dial-notice">{agendaNow.clashes[0]}</div>}

        <div className="un-dial-chips">
          <button type="button" className="ud-chip" onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Lecture'}</button>
          <button type="button" className="ud-chip" onClick={() => openSimTool(0, 'delay')}>Simuler un retard</button>
        </div>

        <button type="button" className="ud-chip" onClick={() => setProgEditorOpen((v) => !v)}>{progEditorOpen ? 'Fermer l’ajout' : 'Ajouter un moment (local)'}</button>
        {progEditorOpen && renderProgrammeEditor()}
        {progEditorOpen && !projectHasTimes && !draft.simulatedProgramme && (
          <button type="button" className="ud-chip" onClick={() => updateDraft((d) => ({ ...d, programme: sampleProgramme(mode), simulatedProgramme: true }))}>Explorer une simulation</button>
        )}
        <button type="button" className="ud-pill" onClick={() => openApp('planning')}>Modifier dans le Planning</button>
      </>
    );
  };

  const renderStatus = () => (<>
          {isDirty ? (
            <div className="un-dial-action-bar" data-testid="dial-draft-bar" role="region" aria-label="Brouillon de simulation">
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <strong style={{ fontSize: '11.5px' }}>Brouillon non appliqué · </strong>
                <span style={{ fontSize: '11.5px' }}>
                  {draft.planned !== proj.baseHeadcount
                    ? `Effectif ${proj.baseHeadcount} → ${draft.planned} · Tables ${proj.baseTables} → ${proj.newTables} · Repas ${proj.baseMeals} → ${proj.newMeals}`
                    : 'Hypothèses locales modifiées (hors effectif enregistrable)'}
                </span>
              </div>
              <div className="un-dial-chips" style={{ flexShrink: 0 }}>
                <button type="button" className="ud-pill" onClick={cancelDraft} data-testid="dial-cancel">Annuler</button>
                {coherenceBlock && (
                  <button type="button" className="ud-pill" onClick={reconcileAfterBlock} disabled={applying} data-testid="dial-reconcile">Relire le projet</button>
                )}
                <button
                  type="button"
                  className="ud-pill ud-dark"
                  onClick={applyHeadcount}
                  disabled={applying || coherenceBlock !== null || Boolean(draft.planned !== proj.baseHeadcount && proj.blockingReason)}
                  data-testid="dial-apply"
                >
                  {applying ? 'Application…' : 'Appliquer'}
                </button>
              </div>
            </div>
          ) : !heritage ? (
            <div className="un-dial-hint" role="status">
              <DialIcon name="rotate-cw" size={14} />
              <span>{hintText}</span>
            </div>
          ) : null}

          {coherenceBlock && (
            <div className="un-dial-notice" role="alert" data-testid="dial-coherence-error">{coherenceBlock}</div>
          )}

          {successMsg && (
            <div className="un-dial-action-bar" role="status" style={{ background: '#e7f4ee' }} data-testid="dial-success-bar">
              <div className="un-dial-success" style={{ background: 'transparent', padding: 0 }}>{successMsg}</div>
              <button type="button" className="ud-chip" onClick={() => setSuccessMsg(null)} aria-label="Fermer la confirmation">OK</button>
            </div>
          )}
          {localNotice && (
            <div className="un-dial-action-bar" role="status">
              <span style={{ fontSize: '11.5px' }}>{localNotice}</span>
              <button type="button" className="ud-chip" onClick={() => setLocalNotice(null)} aria-label="Fermer la note">OK</button>
            </div>
          )}
  </>);

  const unified = heritage && Boolean(actionScope);
  const showOverview = () => {
    if (!scopeReady) return;
    if (isDirty) { setOverview(false); openDetails(); setLocalNotice('Appliquez ou annulez le brouillon avant de changer de vue.'); return; }
    enterBureau(); setSelectedTool(-1); setOverview(true);
  };
  const openDockApp = (id: AppId, reminder = false) => {
    if (id === 'aime') { setAimeOpen(true); return; }
    if (!scopeReady) return;
    setOverview(false);
    const tool = DIAL_TOOLS.find(t => t.appId === id);
    if (dialMode === 'simuler' && tool) { closePanel(); openSimTool(tool.index); return; }
    if (isDirty) { openDetails(); setLocalNotice('Appliquez ou annulez le brouillon avant d’ouvrir cet outil.'); return; }
    if (id === 'causality') { openExternalApp('causality'); return; }
    if (tool) {
      setDepthPath(dialMode === 'jour' && depthPhaseStep ? [depthPhaseStep, {kind:'tool',index:tool.index}] : [{kind:'tool',index:tool.index}]);
      setDepthPage(0);setSelectedTool(tool.index);setHoverTool(-1);setListOpen(false);setPlaying(false);
    }
    if(id==='seating'){closePanel();openPlacement();}else openApp(id,undefined,false,true,reminder);
  };
  // The radial path is the semantic context — not a raw label from a clicked button.
  const contextTool = depthPath.find((x): x is Extract<DepthStep,{kind:'tool'}> => x.kind==='tool')?.index ?? (dialMode==='simuler'&&selectedTool>=0?selectedTool:undefined);
  const contextApp = panelApp?.id === 'music' ? undefined : panelApp?.id || (contextTool!==undefined?DIAL_TOOLS[contextTool]?.appId:undefined);
  const contextLabel = overview ? 'Synthèse' : depthLeaf ? stepLabel(depthLeaf, depthData) : dialMode==='jour'?'Jour J':dialMode==='simuler'?'Simuler · '+toolLabel(Math.max(0,selectedTool),mode):'Mon cadran';
  const contextDetail = depthPath.map(step=>stepLabel(step,depthData)).join(' › ') || (dialMode==='simuler'?'Hypothèse locale, sans validation automatique.':'');
  useEffect(() => {
    if (heritage && scopeReady) reportContext(contextLabel, 'dial:'+dialMode+':'+contextDetail, contextDetail, contextApp);
  }, [heritage,scopeReady,workspaceSlug,contextLabel,contextDetail,contextApp,dialMode,reportContext]);
  useEffect(() => {
    if (!heritage) return;
    const onGuideApp = (event: Event) => {
      const {id,credit}=(event as CustomEvent<{id:AppId;credit?:boolean}>).detail || {};
      if (!id || !scopeReady) return;
      if (id==='overview') {showOverview();return;}
      if (credit) {if(isDirty){openDetails();return;}enterBureau();openApp('budget',undefined,true,true);return;}
      openDockApp(id);
    };
    window.addEventListener('aime:dial-app',onGuideApp);
    return ()=>window.removeEventListener('aime:dial-app',onGuideApp);
  });
  // Lien profond unifié (?app=...) : l’outil demandé s’ouvre dans le panneau du cadran, une fois l’espace prêt.
  const initialAppApplied = useRef(false);
  useEffect(() => {
    if (!initialApp || !scopeReady || initialAppApplied.current) return;
    initialAppApplied.current = true;
    if (initialApp === 'overview') { showOverview(); return; }
    openDockApp(initialApp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialApp, scopeReady, workspaceSlug]);
  const hasContext = depthActive && (depthPath.length>0 || pageCount>1);
  // Positionnement exact des 12 boutons et de leurs libellés extérieurs (formules de la référence)
  const activeIdx = hoverTool >= 0 ? hoverTool : selectedTool;

  return (
    <div ref={rootRef} data-guide-root data-guide-mode={dialMode} data-guide-kind={depthLeaf?.kind||"root"} data-guide-overview={overview?"true":"false"} className={`un-dial ${heritage ? 'ud-heritage' : ''} ${unified ? 'ud-unified' : ''} ${unified && overview ? 'ud-overview-open' : ''} ${unified && !overview && (hasContext || isDirty || coherenceBlock || successMsg || localNotice) ? 'ud-has-context' : ''} ${sideOpen ? 'ud-side-open' : ''} ${dragging ? 'dragging' : ''}`} aria-label="Cadran universel AIME®" onKeyDown={(e) => {
      if (e.key === 'Escape') {
        // Annulation d’un glisser en cours : libère la capture et restitue la valeur de départ.
        if (cancelActiveGesture()) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        // Gestion locale uniquement — aucun écouteur sur document.
        if (sideOpen) { e.preventDefault(); e.stopPropagation(); closePanel(true); } else if (listOpen) {
          e.stopPropagation();
          setListOpen(false);
          listButtonRef.current?.focus({ preventScroll: true });
        } else if (depthActive && depthPath.length > 0 && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement) && !(e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault();e.stopPropagation();depthParentsBack();
        } else if (dialMode !== 'bureau' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement) && !(e.target instanceof HTMLSelectElement)) {
          e.stopPropagation();
          enterBureau();
        } else if (heritage && dialMode === 'bureau' && selectedTool >= 0 && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement)) {
          setSelectedTool(-1);
        }
      }
    }}>
      {/* Sélecteur compact Bureau / Simuler / Jour J lié au cadran */}
      <div className="un-dial-topbar">
        <div className="un-dial-modes" role="group" aria-label="Mode du cadran AIME®">
          <button type="button" className={dialMode === 'bureau' ? 'ud-on' : ''} data-guide-mode-button="bureau" aria-pressed={dialMode === 'bureau'} onClick={() => { if (heritage) setSelectedTool(-1); enterBureau(); }}>
            <DialIcon name="layout-grid" size={14} /> Bureau
          </button>
          <button type="button" className={dialMode === 'simuler' ? 'ud-on' : ''} data-guide-mode-button="simuler" aria-pressed={dialMode === 'simuler'} onClick={enterSim}>
            <DialIcon name="sliders-horizontal" size={14} /> Simuler
          </button>
          <button type="button" className={dialMode === 'jour' ? 'ud-on' : ''} data-guide-mode-button="jour" aria-pressed={dialMode === 'jour'} onClick={enterDayJ}>
            <DialIcon name="clock-3" size={14} /> Jour J
          </button>
        </div>
        {!heritage && <span className="un-dial-badge" style={{ fontWeight: 600, letterSpacing: '0.08em' }}>AIME<sup>®</sup></span>}
        {!overview && showToolListButton && (
          <button
            ref={listButtonRef}
            type="button"
            className="un-dial-list-btn"
            aria-expanded={listOpen}
            aria-controls={`${hintId}-tools-list`}
            onClick={() => setListOpen((v) => !v)}
            data-testid="dial-tools-list-toggle"
          >
            <DialIcon name="list-checks" size={15} /> {depthActive ? `${depthNodes.length} éléments` : '12 outils'}
          </button>
        )}
      </div>

      {listOpen && (
        <div id={`${hintId}-tools-list`} className="un-dial-tool-list" role="menu" aria-label="Liste des douze outils du cadran" data-testid="dial-tools-list">
          {depthActive ? depthNodes.map((n) => <button key={n.key} type="button" role="menuitem" onClick={()=>navigateDepth(n.step)}><DialIcon name={n.icon} size={17}/><span>{n.name}</span></button>) : DIAL_TOOLS.map((t) => (
            <button
              key={t.index}
              type="button"
              role="menuitem"
              className={selectedTool === t.index ? 'ud-on' : ''}
              onClick={() => {
                activateTool(t.index);
              }}
            >
              <DialIcon name={t.iconKey} size={17} />
              <span>{toolLabel(t.index, mode)}</span>
              <small>{heritage ? '' : t.appId ? 'fenêtre' : 'dans le cadran'}</small>
            </button>
          ))}
        </div>
      )}

      {/* Corps : zone mesurée du cadran + panneau compact séparé (jamais de superposition) */}
      {unified && overview && <div className="ud-overview-stage"><div className="unified-overview">
        {scopeReady && !isDirty ? <SpatialOverview appearance="dark" onOpenApp={openDockApp} onReminder={() => openDockApp('contacts',true)} /> : <p role="status">Chargement de votre espace…</p>}
      </div></div>}
      <div hidden={unified && overview} className={`un-dial-body ${hasPanel ? 'ud-with-panel' : ''}`}>
        <div
          ref={measureRef}
          className="un-dial-measure"
          style={hasPanel && narrowBody ? { height: narrowMeasureHeight, minHeight: narrowMeasureHeight } : undefined}
          data-testid="dial-free-zone"
        >
          <div className="un-dial-instrument">
            <div
              className="un-dial-dial"
              data-testid="dial-face-square"
              style={{ width: dialSize, height: dialSize }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endTurn}
              onPointerCancel={endTurn}
              onLostPointerCapture={endTurn}
              onClickCapture={(e) => {
                // Ne bloquer que le clic synthétique sur un pictogramme après un glisser — jamais les boutons du centre.
                if (e.detail > 0 && performance.now() < suppressClickUntilRef.current && (e.target as HTMLElement).closest('.un-dial-tool')) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            >
              {/* Rosace, or fin, perle et 144 graduations — JSX pur sans injection HTML, IDs isolés par useId */}
              <svg className="un-dial-face" viewBox="-250 -250 500 500" aria-hidden="true">
                <defs>
                  <linearGradient id={gradGold} x2=".85" y2=".85">
                    <stop stopColor="#844820" /><stop offset=".18" stopColor="#fff9cd" /><stop offset=".3" stopColor="#f9f2d2" /><stop offset=".42" stopColor="#b97139" /><stop offset=".72" stopColor="#fff9de" /><stop offset="1" stopColor="#a96644" />
                  </linearGradient>
                  <linearGradient id={gradSilk} x2=".8" y2="1">
                    <stop stopColor="#fff" /><stop offset=".2" stopColor="#bd778b" /><stop offset=".4" stopColor="#976226" /><stop offset=".6" stopColor="#fff" /><stop offset=".8" stopColor="#58828c" /><stop offset="1" stopColor="#b3658c" />
                  </linearGradient>
                  <linearGradient id={gradHeritage} x1="100%" y1="0%" x2="0%" y2="100%">
                    <stop stopColor="#61e9c8" /><stop offset=".28" stopColor="#50bfff" /><stop offset=".52" stopColor="#8b72ff" /><stop offset=".76" stopColor="#f16cb9" /><stop offset="1" stopColor="#ffbf57" />
                  </linearGradient>
                  <linearGradient id={gradCrystal} x2="0.35" y2="1">
                    <stop stopColor="white" stopOpacity=".47" /><stop offset=".5" stopColor="#fff" stopOpacity=".10" /><stop offset="1" stopColor="#ffefe0" stopOpacity=".26" />
                  </linearGradient>
                  <radialGradient id={gradPearl} cx=".28" cy=".2" r=".86">
                    <stop stopColor="white" /><stop offset=".32" stopColor="#ffedbd" /><stop offset=".75" stopColor="#d89e59" /><stop offset=".96" stopColor="#784723" />
                  </radialGradient>
                </defs>
                <circle r="241" fill={heritage ? '#17171c' : `url(#${gradCrystal})`} stroke={heritage ? '#55545e' : `url(#${gradGold})`} strokeWidth={heritage ? 1.5 : 5} />
                <circle r="244" fill="none" stroke={heritage ? '#34343d' : '#fff9'} strokeWidth="1" />
                <circle r="237" fill="none" stroke={heritage ? '#34343d' : '#fff'} />
                <g className="un-dial-ticks" style={{ transform: `rotate(${dialMode === 'simuler' ? ringAngle * 0.75 : 0}deg)` }}>
                  {Array.from({ length: 144 }, (_, i) => (
                    <path key={i} d={`M0 -232v${i % 12 === 0 ? 13 : i % 6 === 0 ? 9 : 5}`} stroke={heritage ? (i % 12 === 0 ? '#f5f4f8' : '#9d9caa') : '#2b3846'} strokeWidth={i % 12 === 0 ? 1.95 : 0.86} transform={`rotate(${i * 2.5})`} />
                  ))}
                </g>
                <circle r="215" fill="none" stroke={heritage ? '#45454f' : '#faf7ec'} strokeWidth={heritage ? 1.3 : 3} />
                <g className="un-dial-weave" stroke={`url(#${gradSilk})`} fill="none" strokeWidth=".92" style={{ transform: `rotate(${depthActive ? 0 : ringAngle * 0.44}deg)` }}>
                  {heritage ? (
                    <g transform="scale(2.35955) translate(-100 -100)" stroke={`url(#${gradHeritage})`} strokeWidth="1.2">
                      {HERITAGE_WOVEN_RING.map(([cx, cy, r, opacity], i) => <circle key={i} cx={cx} cy={cy} r={r} opacity={opacity} transform={`rotate(${i * 12} ${cx} ${cy})`} />)}
                    </g>
                  ) : Array.from({ length: 40 }, (_, i) => <circle key={i} r="165" cx="45" transform={`rotate(${i * 9})`} />)}
                </g>
                <circle r="119" fill={heritage ? '#131217' : '#ffffff49'} stroke={heritage ? '#45454f' : '#fff'} strokeWidth=".95" />
                <circle r="115" fill="none" stroke={heritage ? '#22222a' : '#fffc'} strokeWidth=".7" />
                <g>
                  {dialMode === 'jour' && (depthActive ? actualPhases.map(p=>({...p,at:p.t})) : agendaNow.list).filter((e) => e.at >= 0 && e.at < 1440).map((ev) => (
                    <circle key={ev.id} r="5" cy="-215" fill={heritage ? (ev.fixed ? '#f16cb9' : '#50bfff') : (ev.fixed ? '#a4562d' : '#155c67')} stroke="#fff" strokeWidth="2" transform={`rotate(${ev.at / 4})`} />
                  ))}
                </g>
                <circle className="un-dial-arc" r="215" fill="none" stroke={heritage ? '#a6cfff' : '#203f54'} strokeWidth="3" strokeLinecap="round" pathLength="360" transform="rotate(-90)" strokeDasharray={`${targetAngle} 360`} />
                <g className="un-dial-dot" style={{ transform: `rotate(${ringAngle}deg)` }}>
                  <circle r="10" cy="-215" fill="white" stroke={heritage ? '#a6cfff' : '#916039'} strokeWidth=".6" />
                  <circle r="8" cy="-215" fill={heritage ? '#fff' : `url(#${gradPearl})`} />
                </g>
              </svg>

              {/* Couronne de geste */}
              <div
                ref={wheelRef}
                className="un-dial-wheel"
                tabIndex={depthWheelLocked.current ? -1 : 0}
                role={depthWheelLocked.current ? undefined : "slider"}
                aria-hidden={depthWheelLocked.current || undefined}
                aria-label={ariaLabel}
                aria-describedby={hintId}
                aria-valuemin={depthWheelLocked.current ? undefined : ariaMin}
                aria-valuemax={depthWheelLocked.current ? undefined : ariaMax}
                aria-valuenow={depthWheelLocked.current ? undefined : ariaNow}
                aria-valuetext={depthWheelLocked.current ? undefined : ariaText}
                onKeyDown={onCrownKeyDown}
                data-testid="dial-crown"
              />

              {/* Les 12 outils : position et libellés droits */}
              <div className="un-dial-tools" role="group" aria-label={depthActive ? "Éléments radiaux" : "Les douze instruments du cadran"} onKeyDown={e=>{
                if(!depthActive||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
                const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-depth-node]'));
                const index=buttons.indexOf(e.target as HTMLButtonElement);
                if(index<0||!buttons.length)return;
                e.preventDefault();buttons[mod(index+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1),buttons.length)]?.focus();
              }}>
                {depthActive ? visibleDepthNodes.map((n,i)=>{
                  const theta=i*2*Math.PI/Math.max(1,visibleDepthNodes.length),x=Math.sin(theta),y=-Math.cos(theta),side=Math.abs(x)>.1;
                  const rad=33.5,h=side?Math.sign(x)*2.1:0,capLeft=50+(((51.4-rad)*x+h)*100)/9.55,capTop=50+((52.1-rad)*y*100)/9.55,tx=side?(x<0?-100:0):-50;
                  return <button key={n.key} type="button" data-depth-node={n.key} data-placement-table={placementRoot&&n.step.kind==='table'&&n.step.number>0?n.step.number:undefined} data-drop-over={placementRoot&&n.step.kind==='table'&&placementHover===n.step.number?'true':undefined} data-tool-index={n.step.kind==='tool'?n.step.index:undefined}
                    className={`un-dial-tool ${n.selected?'ud-active':''} ${n.arrived?'ud-arrived':''}`} style={{left:`${50+rad*x}%`,top:`${50+rad*y}%`}}
                    aria-label={n.name} title={n.name} aria-pressed={n.selected||undefined} onClick={()=>navigateDepth(n.step)}>
                    {n.cover!==undefined?<TrackCover tone={n.cover}/>:n.step.kind==='guest'?<ProfileAvatar name={n.name} className="ud-radial-avatar"/>:n.number && (n.step.kind!=='phase'||!showCaptions) ? <span className={`ud-depth-symbol ${n.step.kind==='phase'?'ud-depth-hour':''}`}>{n.number}</span> : <DialIcon name={n.icon} size={23} strokeWidth={1.58}/>}
                    {showCaptions&&<span className="un-dial-caption ud-depth-caption" style={{left:`${capLeft}%`,top:`${capTop}%`,transform:`translate(${tx}%, -50%)`}}>{n.label}</span>}
                  </button>;
                }) : DIAL_TOOLS.map((t, i) => {
                  const theta = (i * Math.PI) / 6;
                  const x = Math.sin(theta);
                  const y = -Math.cos(theta);
                  const side = Math.abs(x) > 0.1;
                  const h = side ? Math.sign(x) * 2.1 : 0;
                  const rad = 33.5;
                  const capLeft = 50 + (((51.4 - rad) * x + h) * 100) / 9.55;
                  const capTop = 50 + ((52.1 - rad) * y * 100) / 9.55;
                  const tx = side ? (x < 0 ? -100 : 0) : -50;
                  const isActive = activeIdx === i;
                  const isLinked = isDirty && linkedTools.includes(i) && activeIdx !== i;
                  return (
                    <button
                      key={t.index}
                      type="button"
                      data-tool-index={i}
                      className={`un-dial-tool ${isActive ? 'ud-active' : ''} ${isLinked ? 'ud-linked' : ''}`}
                      style={{ left: `${50 + rad * x}%`, top: `${50 + rad * y}%` }}
                      aria-label={toolLabel(t.index, mode)}
                      aria-pressed={isActive}
                      onPointerEnter={(e) => {
                        if (!heritage && dialMode === 'bureau' && !touchRef.current && e.pointerType === 'mouse') setHoverTool(i);
                      }}
                      onPointerLeave={() => {
                        if (dialMode === 'bureau') setHoverTool((prev) => (prev === i ? -1 : prev));
                      }}
                      onFocus={(e) => {
                        if (!heritage && dialMode === 'bureau' && e.currentTarget.matches(':focus-visible')) setHoverTool(i);
                      }}
                      onBlur={() => {
                        if (dialMode === 'bureau') setHoverTool((prev) => (prev === i ? -1 : prev));
                      }}
                      onClick={(e) => {
                        // Cliquage clavier (e.detail === 0) ou clic direct non capturé : respecte le blocage après glisser.
                        if (e.detail > 0) return; // Les pointeurs sont traités de façon déterministe dans endTurn
                        activateTool(i);
                      }}
                    >
                      <DialIcon name={t.iconKey} size={23} strokeWidth={1.58} />
                      {showCaptions && (
                        <span className="un-dial-caption" style={{ left: `${capLeft}%`, top: `${capTop}%`, transform: `translate(${tx}%, -50%)` }}>
                          {toolLabel(t.index, mode)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Centre #core */}
              <div className="un-dial-core" data-ud-core data-testid="dial-core" data-placement-center={(placementRoot||placementTable!==null)&&panelApp?.id==='seating'?'true':undefined} data-drop-over={placementHover==='center'?'true':undefined}>
                {renderCore()}
              </div>
            </div>
          </div>
        </div>

        {/* Panneau compact (écarts, simulation locale ou déroulé Jour J) */}
        {!heritage && dialMode === 'simuler' && (
          <aside className="un-dial-panel" aria-label="Détails de simulation" data-testid="dial-sim-panel">
            {renderSimPanel()}
            {proj.blockingReason && dialMode === 'simuler' && draft.planned !== proj.baseHeadcount && (
              <div className="un-dial-notice" role="alert">{proj.blockingReason}</div>
            )}
          </aside>
        )}
        {!heritage && dialMode === 'jour' && (
          <aside className="un-dial-panel" aria-label="Programme du jour J" data-testid="dial-day-panel">
            {renderDayPanel()}
          </aside>
        )}
        {sideOpen && <aside id={hintId + "-panel"} className="ud-side-panel" aria-labelledby={hintId + "-panel-title"} data-testid="dial-side-panel">
          <div className="ud-side-heading">
            <h2 id={hintId + "-panel-title"}>{panelApp ? panelApp.id==='music'?(panelApp.trackId?'Modifier le titre':'Ajouter un titre'):panelApp.id==='seating'?'Invités à placer':getAppLabel(panelApp.id, mode) : dialMode === 'jour' ? 'Programme du jour J' : dialMode === 'simuler' ? toolLabel(Math.max(0, selectedTool), mode) : 'Brouillon'}</h2>
            <button type="button" className="ud-focus-close" aria-label="Fermer le panneau" onClick={() => closePanel(true)}>×</button>
          </div>
          <div className="ud-side-content" key={panelApp?.id || dialMode} data-testid={panelApp ? 'dial-app-panel' : dialMode === 'simuler' ? 'dial-sim-panel' : dialMode === 'jour' ? 'dial-day-panel' : 'dial-focus-status'}>
            {panelApp?.id==='seating' ? scopeReady&&!isDirty&&<PlacementPanel contacts={depthData.contacts} mode={mode} selected={placementSelected} busy={instrumentBusy||workspaceLoading} onSelect={selectPerson} onHover={setPlacementHover} onDrop={(id,target)=>void placeGuest(id,target)} onNew={createTable} canCreate={placementRoot} status={placementStatus}/> : panelApp?.id==='music' ? scopeReady&&!isDirty&&<PlaylistEditor key={workspaceSlug+':'+(panelApp.trackId||'new')} track={music.find(t=>t.id===panelApp.trackId)} defaultPhase={depthPhase?.title||''} phases={actualPhases} position={music.findIndex(t=>t.id===panelApp.trackId)} total={music.length} busy={instrumentBusy||workspaceLoading} onSave={async t=>{const identity=instrumentIdentity.current,path=pathIdentity.current;await savePlaylist(panelApp.trackId?music.map(x=>x.id===t.id?t:x):[...music,t]);if(identity!==instrumentIdentity.current||path!==pathIdentity.current)return;setPanelApp(null);if(depthPhase&&t.phase!==depthPhase.title){if(depthLeaf?.kind==='track')depthParentsBack();return;}setDepthPath(prev=>prev.at(-1)?.kind==='track'?[...prev.slice(0,-1),{kind:'track',id:t.id}]:[...prev,{kind:'track',id:t.id}]);setDepthPage(Math.max(0,Math.floor((panelApp.trackId?music.filter(x=>!depthPhase||x.phase===depthPhase.title).findIndex(x=>x.id===t.id):music.filter(x=>!depthPhase||x.phase===depthPhase.title).length)/12)));}} onRemove={async()=>{const identity=instrumentIdentity.current,path=pathIdentity.current;await savePlaylist(music.filter(t=>t.id!==panelApp.trackId));if(identity===instrumentIdentity.current&&path===pathIdentity.current)depthParentsBack();}} onMove={direction=>switchTrack(panelApp.trackId||'',direction)}/> : panelApp ? scopeReady && !isDirty && <React.Suspense fallback={<p role="status">Chargement de l’outil…</p>}>
              <DialToolContent key={workspaceSlug + ':' + panelApp.id + ':' + Boolean(panelApp.credit) + ':' + (panelApp.focusId ?? '') + ':' + Boolean(panelApp.reminder)} appId={panelApp.id} credit={panelApp.credit} focusId={panelApp.focusId} reminder={panelApp.reminder} />
            </React.Suspense> : <div className="ud-side-settings">
              {dialMode === 'simuler' && renderSimPanel()}
              {dialMode === 'simuler' && proj.blockingReason && draft.planned !== proj.baseHeadcount && <div className="un-dial-notice" role="alert">{proj.blockingReason}</div>}
              {dialMode === 'jour' && renderDayPanel()}
            </div>}
          </div>
          {!panelApp && (isDirty || coherenceBlock || successMsg || localNotice) && <div className="ud-side-footer">{renderStatus()}</div>}
        </aside>}
      </div>

      {heritage ? (
        <>
          <span className="ud-sr-only" id={hintId}>{hintText}</span>
          <div className={unified ? 'ud-context-nav' : ''} hidden={unified && overview}>
          {hasContext && <nav className="ud-depth-trail" aria-label="Navigation radiale" data-testid="depth-trail">
            <button type="button" aria-label="Retour à la racine" onClick={depthRoot}><DialIcon name="layout-grid" size={14}/></button>
            <div className="ud-depth-crumbs">{depthPath.map((step,i)=><React.Fragment key={i}><span aria-hidden="true">›</span><button type="button" aria-current={i===depthPath.length-1?"location":undefined} title={stepLabel(step,depthData)} onClick={()=>{closePanel();const next=depthPath.slice(0,i+1);setDepthPath(next);setDepthPage(0);setListOpen(false);const tool=next.find((x):x is Extract<DepthStep,{kind:'tool'}>=>x.kind==='tool');setSelectedTool(tool?.index??-1);}}>{step.kind==='phase'&&depthPhase?hm(depthPhase.t)+' · ':''}{stepLabel(step,depthData)}</button></React.Fragment>)}</div>
            {pageCount>1&&<div className="ud-depth-pages"><button type="button" disabled={activePage===0} aria-label="Page précédente" onClick={()=>setDepthPage(activePage-1)}>‹</button><span>{activePage+1}/{pageCount}</span><button type="button" disabled={activePage>=pageCount-1} aria-label="Page suivante" onClick={()=>setDepthPage(activePage+1)}>›</button></div>}
          </nav>}
          {!sideOpen && ((isDirty && dialMode !== 'simuler') || coherenceBlock || successMsg || localNotice) && (
            <div className={`ud-draft-indicator ${depthActive&&(depthPath.length>0||pageCount>1)?'ud-above-trail':''}`}>
              <button type="button" onClick={openDetails} aria-expanded={sideOpen && detailsOpen} aria-controls={sideOpen ? hintId + "-panel" : undefined}>
                {coherenceBlock ? 'Vérification nécessaire' : isDirty ? 'Brouillon non appliqué' : successMsg ? 'Modifications vérifiées' : 'Information'} <span aria-hidden="true">›</span>
              </button>
            </div>
          )}
          </div>
          {unified && <nav className="ud-unified-dock" aria-label="Raccourcis de l’espace" data-testid="unified-dock">
            <button type="button" aria-pressed={!overview && !depthPath.length && !panelApp} onClick={() => {setOverview(false); if (dialMode === 'jour') depthRoot(); else {enterBureau();setSelectedTool(-1);}}}><CircleDot size={20}/><span>Cadran</span></button>
            <button type="button" aria-pressed={overview} onClick={showOverview}><DialIcon name="layout-grid" size={20}/><span>Synthèse</span></button>
            <button type="button" aria-pressed={panelApp?.id==='accessibility'} onClick={()=>openDockApp('accessibility')}><Accessibility size={20}/><span>Accès</span></button>
          </nav>}
        </>
      ) : (
        <div className="un-dial-bottom-slot" id={hintId}>
          <div className="un-dial-bottom-slot-inner">{renderStatus()}</div>
        </div>
      )}
    </div>
  );
}
