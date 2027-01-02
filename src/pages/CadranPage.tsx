import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CircleHelp, ChevronDown, Loader2, LogOut, MessageSquarePlus, X } from 'lucide-react';
import { ProfileAvatar } from '../components/ui/ProfileAvatar';
import { useNavigate } from 'react-router-dom';
import { apiFetch, useWorkspace } from '../contexts/WorkspaceContext';
import { useAuth } from '../contexts/AuthContext';
import { useLaunch } from '../contexts/LaunchContext';
import { FeedbackModal } from '../components/FeedbackModal';
import { siteHomeHref } from '../lib/safeNext';
import type { AppId } from '../types';

const UniversalDialLazy = React.lazy(() =>
  import('../components/dial/UniversalDial').then((m) => ({ default: m.UniversalDial }))
);

// Lien profond du cadran : /cadran?mode=bureau|simuler|jour&tool=0..11&app=<panneau>&view=public|personal
const CADRAN_MODES = ['bureau', 'simuler', 'jour'] as const;
type CadranMode = (typeof CADRAN_MODES)[number];
const CADRAN_PANEL_APPS: AppId[] = ['planning', 'contacts', 'seating', 'budget', 'vendors', 'briefs', 'contracts', 'logistics', 'website', 'album', 'accessibility'];

/**
 * Unique système de dialogue du cadran (guide + confirmations de sortie).
 * Piège le focus, Échap ferme, le clic sur le fond ferme, le focus revient à l’élément déclencheur.
 */
function CadranDialog({ open, titleId, onClose, children }: { open: boolean; titleId: string; onClose: () => void; children: React.ReactNode }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    lastFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const focusable = () => Array.from(panel?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])') ?? []);
    focusable()[0]?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !panel) return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus({ preventScroll: true }); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus({ preventScroll: true }); }
    };
    document.addEventListener('keydown', onKey, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prevOverflow;
      if (lastFocusRef.current?.isConnected) lastFocusRef.current.focus({ preventScroll: true });
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-3" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="max-h-[84dvh] w-full max-w-[440px] overflow-y-auto rounded-[24px] border border-[#51505a] bg-[#222129] p-[22px] text-[#f5f4f8] shadow-[0_16px_70px_rgba(0,0,0,0.6)]">
        {children}
      </div>
    </div>
  );
}

export function CadranPage() {
  const navigate = useNavigate();
  const { user, session, signOut, loading:authLoading } = useAuth();
  const { launch } = useLaunch();
  const { enterPersonalWorkspace, enterLocalDemo, setAimeOpen } = useWorkspace();

  const url = new URLSearchParams(window.location.search);
  const initialToolValue = url.get('tool');
  const initialTool = initialToolValue !== null && /^([0-9]|1[01])$/.test(initialToolValue) ? Number(initialToolValue) : -1;
  const modeParam = url.get('mode');
  const initialMode: CadranMode | undefined = (CADRAN_MODES as readonly string[]).includes(modeParam ?? '') ? (modeParam as CadranMode) : undefined;
  const appParam = url.get('app');
  const initialApp: AppId | null = appParam && CADRAN_PANEL_APPS.includes(appParam as AppId) ? (appParam as AppId) : appParam === 'overview' ? 'overview' : null;
  const [view, setView] = useState<'public' | 'personal'>(url.get('view') === 'public' ? 'public' : user ? 'personal' : 'public');
  const [personalSlug, setPersonalSlug] = useState<string | null>(null);
  const [personalReady, setPersonalReady] = useState(false);
  const [personalErr, setPersonalErr] = useState<string | null>(null);
  const [publicSandboxReady, setPublicSandboxReady] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{ message: string; confirmLabel: string; action: () => void } | null>(null);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const closeConfirm = useCallback(() => setConfirmState(null), []);
  const guarded = useCallback((message: string, action: () => void, confirmLabel = 'Quitter le cadran') => {
    if (!dirty) { action(); return; }
    setConfirmState({ message, confirmLabel, action });
  }, [dirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(()=>{const show=()=>setGuideOpen(true);window.addEventListener('aime:cadran-info',show);return()=>window.removeEventListener('aime:cadran-info',show);},[]);
  const initialAuthResolved=useRef(false);
  const personalRequest=useRef(0);
  useEffect(()=>{
    if(authLoading||initialAuthResolved.current)return;
    initialAuthResolved.current=true;
    if(user&&new URLSearchParams(window.location.search).get('view')!=='public')setView('personal');
  },[authLoading,user?.id]);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountToggleRef = useRef<HTMLButtonElement>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountProfile,setAccountProfile] = useState<{id:string;name:string}|null>(null);
  const [accountName,setAccountName]=useState('');
  const [accountBusy,setAccountBusy]=useState(false);
  const [accountMessage,setAccountMessage]=useState('');
  const accountIsMine=Boolean(user&&accountProfile?.id===user.id);
  const currentName=accountIsMine?(accountProfile?.name||'Mon profil'):(user?.email?.split('@')[0]||'Mon profil');

  useEffect(()=>{
    setAccountProfile(null);setAccountName('');setAccountMessage('');
    setAccountOpen(false);
  },[user?.id]);
  useEffect(()=>{
    const outside=(e:PointerEvent)=>{if(accountRef.current&&!accountRef.current.contains(e.target as Node))setAccountOpen(false);};
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[]);
  const saveAccountName=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(!user||!session?.access_token||!accountIsMine||accountBusy||!accountName.trim())return;
    const owner=user.id;
    setAccountBusy(true);setAccountMessage('');
    try{
      const data=await apiFetch('/api/personal-profile',{method:'PUT',headers:{Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({display_name:accountName.trim()})},{retries:0}) as {profile?:{user_id:string;display_name:string}};
      if(data.profile?.user_id!==owner)throw new Error('Profil indisponible.');
      setAccountProfile({id:owner,name:data.profile.display_name});setAccountMessage('Nom enregistré.');
    }catch(e){setAccountMessage(e instanceof Error?e.message:'Enregistrement impossible.');}
    finally{setAccountBusy(false);}
  };

  useEffect(() => {
    document.title = 'AIME® — Mon cadran';
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'robots');
    meta.setAttribute('content', 'noindex, nofollow');
    document.head.appendChild(meta);
    return () => { meta.remove(); };
  }, []);

  // Bascule en vue publique : charger exclusivement le bac à sable local fictif public avant de monter UniversalDial.
  useEffect(() => {
    if (!user || view === 'public') {
      personalRequest.current++;
      setPersonalReady(false);
      setPersonalSlug(null);
      setPublicSandboxReady(false);
      try {
        enterLocalDemo();
        setPublicSandboxReady(true);
      } catch {
        setPublicSandboxReady(true);
      }
    }
  }, [user?.id, view, enterLocalDemo]);

  // État connecté : charger uniquement l’espace appartenant à l’utilisateur renvoyé par le serveur (jamais un slug de l’URL).
  const loadPersonal = useCallback(async () => {
    if (!session?.access_token || !user?.id) return;
    const request=++personalRequest.current;
    setPersonalErr(null);
    setPersonalReady(false);
    try {
      const res = (await apiFetch('/api/personal-profile', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }, { retries: 0 })) as { personalWorkspaceSlug?: string; profile?: {user_id:string;display_name:string} };
      if(request!==personalRequest.current)return;
      if (!res.personalWorkspaceSlug) throw new Error('Espace personnel introuvable.');
      if(res.profile?.user_id===user.id){setAccountProfile({id:user.id,name:res.profile.display_name});setAccountName(res.profile.display_name);}
      setPersonalSlug(res.personalWorkspaceSlug);
      enterPersonalWorkspace(res.personalWorkspaceSlug);
      setPersonalReady(true);
    } catch (e) {
      if(request!==personalRequest.current)return;
      setPersonalErr(e instanceof Error ? e.message : 'Données personnelles indisponibles.');
      setPersonalReady(false);
    }
  }, [session?.access_token, user?.id, enterPersonalWorkspace]);

  useEffect(() => {
    if (user && session?.access_token && view === 'personal') {
      void loadPersonal();
    }
    return ()=>{personalRequest.current++;};
  }, [user?.id, session?.access_token, view, loadPersonal]);

  const showPublicView = !user || view === 'public';
  const openBusinessApp = (appId?: AppId, customContext?: string) => {
    const navigateToClassicBureau = () => {
    const params = new URLSearchParams({ from: 'cadran', classic: '1', view: showPublicView ? 'public' : 'personal' });
    if (appId) params.set('app', appId);
    const match = customContext?.match(/^Cadran : (\d+)$/);
    if (match) params.set('tool', match[1]);
    navigate(`/bureau?${params}`);
    };
    guarded('Le brouillon est local et reste enregistré dans cet onglet. Ouvrir le bureau classique sans l’appliquer ?', navigateToClassicBureau, 'Ouvrir le bureau classique');
  };

  return (
    <main className="aime-cadran-heritage flex h-[max(500px,100dvh)] min-h-screen flex-col bg-[#131217] text-[#f5f4f8]">
      <header className="shrink-0 border-b border-white/10 bg-[#131217] px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <a href={siteHomeHref()} onClick={(event) => { if (dirty) { event.preventDefault(); guarded('Revenir à l’accueil sans appliquer le brouillon local ? Votre brouillon reste enregistré dans cet onglet.', () => { window.location.href = siteHomeHref(); }, 'Revenir à l’accueil'); } }} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#f5f4f8] hover:underline" aria-label="AIME® — Retour à l’accueil" title="Retour à lemondeaime.com">AIME<sup className="text-[8px] text-[#a6cfff]">®</sup><span className="ml-1 text-[12px] font-normal text-[#d5d3dd]">Accueil</span></a>
            <span className="h-4 w-px bg-white/15" />
            <strong className="text-[13px] font-semibold text-[#f5f4f8]">Mon cadran</strong>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${showPublicView ? 'bg-[#222129] text-[#d5d3dd]' : 'bg-[#1d2b3a] text-[#a6dfff]'}`}>
              {showPublicView ? 'Démo publique' : 'Espace personnel'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <button type="button" onClick={() => guarded('Changer d’espace sans appliquer le brouillon local ?', () => setView(view === 'public' ? 'personal' : 'public'), 'Changer d’espace')} className="rounded-full bg-[#222129] px-3 py-1.5 text-[12px] font-semibold text-[#f5f4f8]" data-testid="cadran-toggle-view">
                {view === 'public' ? 'Mes données' : 'Démo publique'}
              </button>
            )}
            <button type="button" onClick={() => setFeedbackOpen(true)} className="inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-[12px] font-semibold text-[#a6cfff] hover:bg-[#222129]" data-testid="cadran-feedback-btn">
              <MessageSquarePlus size={14} /> <span className="hidden sm:inline">Remarque</span><span className="sr-only sm:hidden">Remarque</span>
            </button>
            <button type="button" onClick={() => setAimeOpen(true)} className="rounded-full p-2 text-[#d5d3dd] hover:bg-[#222129]" aria-label="Ouvrir le guide Rosace" aria-haspopup="dialog"><CircleHelp size={18}/></button>
            {user ? (
              <div ref={accountRef} className="aime-account-menu" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setAccountOpen(false);accountToggleRef.current?.focus();}}}>
                <button type="button" ref={accountToggleRef} className="aime-account-toggle" aria-label="Mon profil" title="Mon profil" aria-haspopup="menu" aria-expanded={accountOpen} onClick={()=>setAccountOpen((o)=>!o)} data-testid="account-profile-toggle"><ProfileAvatar name={currentName}/><span className="hidden sm:inline">{currentName}</span><ChevronDown size={13} aria-hidden="true"/></button>
                {accountOpen && <div className="aime-account-card" role="menu" data-testid="account-profile-card">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3"><ProfileAvatar name={currentName}/><div className="min-w-0"><strong className="block break-words text-[17px] font-semibold">{currentName}</strong><span className="block break-all text-[12px] text-[#c5c2cf]">{user.email}</span></div></div>
                    <button type="button" onClick={()=>{setAccountOpen(false);accountToggleRef.current?.focus();}} aria-label="Fermer mon profil"><X size={17}/></button>
                  </div>
                  {accountIsMine ? <form onSubmit={saveAccountName} className="flex flex-col gap-2">
                    <div><label htmlFor="account-display-name">Nom affiché</label><input id="account-display-name" value={accountName} onChange={e=>{setAccountName(e.target.value);setAccountMessage('');}} maxLength={80} required autoComplete="name" disabled={accountBusy}/></div>
                    <button type="submit" className="aime-account-primary" disabled={accountBusy||!accountName.trim()||accountName.trim()===accountProfile?.name}>{accountBusy?'En cours…':'Enregistrer'}</button>
                    {accountMessage&&<p role="status">{accountMessage}</p>}
                  </form> : <button type="button" className="aime-account-primary" onClick={()=>{if(view==='public')guarded('Changer d’espace sans appliquer le brouillon local ?',()=>{setAccountOpen(false);setView('personal');},'Changer d’espace');else if(view==='personal'){setAccountOpen(false);void loadPersonal();}}}> {personalErr?'Réessayer':'Mon espace personnel'}</button>}
                  <button type="button" className="aime-account-subtle" onClick={()=>guarded('Quitter sans appliquer le brouillon local ?',()=>{setAccountOpen(false);navigate('/espace-personnel?next=/cadran');})}>Paramètres du compte</button>
                  <button type="button" className="aime-account-subtle" aria-label="Déconnexion" onClick={() => guarded('Quitter sans appliquer le brouillon local ?', () => { setAccountOpen(false); void signOut().then(() => { enterLocalDemo(); setView('public'); }); })}><LogOut size={14}/> Déconnexion</button>
                </div>}
              </div>
            ) : (
              <button type="button" onClick={() => guarded('Quitter sans appliquer le brouillon local ?', () => navigate('/espace-personnel?next=/cadran'))} className="rounded-full bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#131217] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a6cfff]" data-testid="cadran-login-btn">Me connecter</button>
            )}
          </div>
        </div>
      </header>

      {showPublicView ? (
        <div data-testid="cadran-public-dial-state" className="flex min-h-0 flex-1 flex-col">
          <div className="mx-auto flex w-full max-w-[1920px] min-h-0 flex-1 flex-col px-2 sm:px-4">
            <div className="min-h-0 flex-1">
              {publicSandboxReady ? (
                <React.Suspense fallback={<div className="flex min-h-[380px] items-center justify-center gap-2 text-[14px] text-[#aaa9b6]"><Loader2 size={20} className="animate-spin text-[#a6cfff]" /> Chargement de la rosace…</div>}>
                  <UniversalDialLazy openApp={openBusinessApp} onDraftChange={setDirty} initialTool={initialTool} initialOverview={url.get('surface') === 'overview'} initialMode={initialMode} initialApp={initialApp} actionScope={{ kind: 'demo' }} />
                </React.Suspense>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div data-testid="cadran-personal-state" className="flex min-h-0 flex-1 flex-col">
          {personalErr && (
            <div className="mx-auto mt-3 max-w-3xl rounded-2xl bg-[#30243a] px-4 py-3 text-[13px] text-[#f5a8d7]" role="alert">
              <p>Données personnelles indisponibles : {personalErr} (le bureau classique n’est pas affecté).</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => void loadPersonal()} className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#131217]">Réessayer</button>
                <button type="button" onClick={() => setView('public')} className="rounded-full bg-white px-3 py-1 text-[12px] font-medium text-[#131217]">Voir les données publiques</button>
              </div>
            </div>
          )}
          {personalReady && !personalErr && personalSlug ? (
            <>
              <div className="mx-auto flex w-full max-w-[1920px] min-h-0 flex-1 flex-col px-2 sm:px-4">
                <div className="min-h-0 flex-1">
                  <React.Suspense fallback={<div className="flex min-h-[380px] items-center justify-center gap-2 text-[14px] text-[#aaa9b6]"><Loader2 size={20} className="animate-spin text-[#a6cfff]" /> Chargement de la rosace…</div>}>
                    <UniversalDialLazy openApp={openBusinessApp} onDraftChange={setDirty} initialTool={initialTool} initialOverview={url.get('surface') === 'overview'} initialMode={initialMode} initialApp={initialApp} actionScope={{ kind: 'personal', slug: personalSlug }} />
                  </React.Suspense>
                </div>
              </div>
            </>
          ) : (
            !personalErr && (
              <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-[14px] text-[#aaa9b6]">
                <Loader2 size={24} className="animate-spin text-[#a6cfff]" />
                Chargement de vos propres données…
              </div>
            )
          )}
        </div>
      )}

      <CadranDialog open={guideOpen} titleId="cadran-guide-title" onClose={closeGuide}>
        <div className="flex items-center justify-between gap-4">
          <h2 id="cadran-guide-title" className="text-[20px] font-semibold">Guide du cadran</h2>
          <button type="button" className="rounded-full bg-white/10 px-3 py-1 text-[20px]" aria-label="Fermer le guide" onClick={closeGuide}>×</button>
        </div>
        <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-[#d5d3dd]">
          <p><strong className="text-white">Bureau</strong> · Sélectionnez un pictogramme pour explorer les données ou agir directement au centre. Les catégories, tables et personnes remplacent les instruments autour de la rosace. Les actions principales se trouvent au centre ; le crayon à 12 heures permet de modifier et les détails s’ouvrent dans un panneau sans déplacer la rosace. La flèche sous le centre remonte d’un niveau. Sur les écrans étroits, le panneau est placé sous le cadran.</p>
          <p><strong className="text-white">Simuler</strong> · Modifiez une hypothèse avec la couronne ou les boutons − et +. Les résultats se lisent au centre. « Réglages et impacts » ouvre les détails à côté de la rosace. Le brouillon reste local tant qu’il n’est pas appliqué ; il est conservé dans cet onglet si vous rechargez la page.</p>
          <p><strong className="text-white">Jour J</strong> · Les horaires du programme réel remplacent les outils. Choisissez une phase, puis un instrument, une table et un invité. Le marqueur reste à l’heure de la phase. Les arrivées sont pointées en mémoire de session uniquement ; le placement et le RSVP sont enregistrés via le panneau du cadran.</p>
          <p>Navigation clavier : Tab et flèches entre pictogrammes, Entrée pour sélectionner, Échap pour fermer le panneau puis remonter d’un niveau. Le fil d’Ariane en haut permet de revenir à chaque niveau. Le dock donne accès au cadran, à la synthèse et à l’accessibilité.</p>
          <div className="border-t border-white/10 pt-3" data-testid="cadran-collective-strip">
            <strong className="text-white">Expérimentation publique</strong>
            <p>Du 1er au 17 janvier 2027 inclus (heure de Paris). Présentation envisagée le 18 janvier à 13 h 13.</p>
            <p>Retours enregistrés : <strong data-testid="cadran-public-count">{launch?.community?.totalContributions ?? '—'}</strong></p>
          </div>
          <p>{showPublicView ? 'Démonstration fictive, aucune donnée personnelle réelle ni écriture serveur. Connectez-vous pour retrouver vos données.' : 'Espace personnel chargé selon les permissions de votre compte connecté.'}</p>
          <div className="flex flex-wrap gap-4 text-[#a6cfff]">
            <button type="button" onClick={() => openBusinessApp()} className="hover:underline">Bureau classique — vue fenêtres</button>
            <a href="/confidentialite" className="hover:underline">Confidentialité</a>
            <a href="/conditions" className="hover:underline">Conditions</a>
          </div>
        </div>
      </CadranDialog>

      <CadranDialog open={confirmState !== null} titleId="cadran-confirm-title" onClose={closeConfirm}>
        {confirmState && (
          <>
            <h2 id="cadran-confirm-title" className="text-[18px] font-semibold">Brouillon local non appliqué</h2>
            <p className="mt-3 text-[14px] leading-relaxed text-[#d5d3dd]">{confirmState.message}</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={closeConfirm} className="rounded-full bg-white/10 px-4 py-2 text-[13px] font-semibold">Rester sur le cadran</button>
              <button type="button" onClick={() => { const action = confirmState.action; setConfirmState(null); action(); }} className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#131217]">{confirmState.confirmLabel}</button>
            </div>
          </>
        )}
      </CadranDialog>

      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} surface="cadran" contextLabel={showPublicView ? 'Cadran — visiteur (données publiques)' : 'Cadran — utilisateur connecté'} />
    </main>
  );
}
