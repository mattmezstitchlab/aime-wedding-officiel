import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CircleHelp, Loader2, LogOut, MessageSquarePlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, useWorkspace } from '../contexts/WorkspaceContext';
import { useAuth } from '../contexts/AuthContext';
import { useLaunch } from '../contexts/LaunchContext';
import { FeedbackModal } from '../components/FeedbackModal';
import type { AppId } from '../types';

const UniversalDialLazy = React.lazy(() =>
  import('../components/dial/UniversalDial').then((m) => ({ default: m.UniversalDial }))
);

export function CadranPage() {
  const navigate = useNavigate();
  const { user, session, signOut } = useAuth();
  const { launch } = useLaunch();
  const { enterPersonalWorkspace, enterLocalDemo } = useWorkspace();

  const url = new URLSearchParams(window.location.search);
  const initialToolValue = url.get('tool');
  const initialTool = initialToolValue !== null && /^([0-9]|1[01])$/.test(initialToolValue) ? Number(initialToolValue) : -1;
  const [view, setView] = useState<'public' | 'personal'>(url.get('view') === 'public' ? 'public' : user ? 'personal' : 'public');
  const [personalSlug, setPersonalSlug] = useState<string | null>(null);
  const [personalReady, setPersonalReady] = useState(false);
  const [personalErr, setPersonalErr] = useState<string | null>(null);
  const [publicSandboxReady, setPublicSandboxReady] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const infoRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    document.title = 'AIME® — Cadran indépendant (public / personnel)';
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'robots');
    meta.setAttribute('content', 'noindex, nofollow');
    document.head.appendChild(meta);
    return () => { meta.remove(); };
  }, []);

  // Bascule en vue publique : charger exclusivement le bac à sable local fictif public avant de monter UniversalDial.
  useEffect(() => {
    if (!user || view === 'public') {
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
    setPersonalErr(null);
    setPersonalReady(false);
    try {
      const res = (await apiFetch('/api/personal-profile', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }, { retries: 0 })) as { personalWorkspaceSlug?: string };
      if (!res.personalWorkspaceSlug) throw new Error('Espace personnel introuvable.');
      setPersonalSlug(res.personalWorkspaceSlug);
      enterPersonalWorkspace(res.personalWorkspaceSlug);
      setPersonalReady(true);
    } catch (e) {
      setPersonalErr(e instanceof Error ? e.message : 'Données personnelles indisponibles.');
      setPersonalReady(false);
    }
  }, [session?.access_token, user?.id, enterPersonalWorkspace]);

  useEffect(() => {
    if (user && session?.access_token && view === 'personal') {
      void loadPersonal();
    }
  }, [user?.id, session?.access_token, view, loadPersonal]);

  const showPublicView = !user || view === 'public';
  const openBusinessApp = (appId?: AppId, customContext?: string) => {
    if (dirty && !window.confirm('Le brouillon est local. Quitter le cadran sans l’appliquer ?')) return;
    const params = new URLSearchParams({ from: 'cadran', classic: '1', view: showPublicView ? 'public' : 'personal' });
    if (appId) params.set('app', appId);
    const match = customContext?.match(/^Cadran : (\d+)$/);
    if (match) params.set('tool', match[1]);
    navigate(`/bureau?${params}`);
  };

  return (
    <main className="aime-cadran-heritage flex h-[max(500px,100dvh)] min-h-screen flex-col bg-[#131217] text-[#f5f4f8]">
      <header className="shrink-0 border-b border-white/10 bg-[#131217] px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <a href="https://lemondeaime.com/" onClick={(event) => { if (dirty && !window.confirm('Revenir à l’accueil sans appliquer le brouillon local ?')) event.preventDefault(); }} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#f5f4f8] hover:underline" aria-label="AIME® — Retour à l’accueil" title="Retour à lemondeaime.com">AIME<sup className="text-[8px] text-[#a6cfff]">®</sup><span className="ml-1 text-[12px] font-normal text-[#d5d3dd]">Accueil</span></a>
            <span className="h-4 w-px bg-white/15" />
            <strong className="text-[13px] font-semibold text-[#f5f4f8]">Mon espace</strong>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${showPublicView ? 'bg-[#222129] text-[#d5d3dd]' : 'bg-[#1d2b3a] text-[#a6dfff]'}`}>
              {showPublicView ? 'Démo publique' : 'Espace personnel'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <button type="button" onClick={() => { if (!dirty || window.confirm('Changer d’espace sans appliquer le brouillon local ?')) setView(view === 'public' ? 'personal' : 'public'); }} className="rounded-full bg-[#222129] px-3 py-1.5 text-[12px] font-semibold text-[#f5f4f8]" data-testid="cadran-toggle-view">
                {view === 'public' ? 'Mes données' : 'Démo publique'}
              </button>
            )}
            <button type="button" onClick={() => setFeedbackOpen(true)} className="inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-[12px] font-semibold text-[#a6cfff] hover:bg-[#222129]" data-testid="cadran-feedback-btn">
              <MessageSquarePlus size={14} /> <span className="hidden sm:inline">Remarque</span><span className="sr-only sm:hidden">Remarque</span>
            </button>
            <button type="button" onClick={() => infoRef.current?.showModal()} className="rounded-full p-2 text-[#d5d3dd] hover:bg-[#222129]" aria-label="Guide Rosace et informations" aria-haspopup="dialog"><CircleHelp size={18}/></button>
            {user ? (
              <button type="button" onClick={() => { if (!dirty || window.confirm('Quitter sans appliquer le brouillon local ?')) void signOut().then(() => { enterLocalDemo(); setView('public'); }); }} className="inline-flex items-center gap-1 rounded-full bg-[#222129] px-3 py-1.5 text-[12px] font-medium text-[#d5d3dd]" aria-label="Déconnexion">
                <LogOut size={14} /> <span className="hidden sm:inline">Déconnexion</span>
              </button>
            ) : (
              <button type="button" onClick={() => { if (!dirty || window.confirm('Quitter sans appliquer le brouillon local ?')) navigate('/espace-personnel?next=/cadran'); }} className="rounded-full bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#131217] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a6cfff]" data-testid="cadran-login-btn">Me connecter</button>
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
                  <UniversalDialLazy openApp={openBusinessApp} theme="heritage" onDraftChange={setDirty} initialTool={initialTool} initialOverview={url.get('surface') === 'overview'} actionScope={{ kind: 'demo' }} />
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
                    <UniversalDialLazy openApp={openBusinessApp} theme="heritage" onDraftChange={setDirty} initialTool={initialTool} initialOverview={url.get('surface') === 'overview'} actionScope={{ kind: 'personal', slug: personalSlug }} />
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

      <dialog ref={infoRef} aria-labelledby="cadran-guide-title" className="aime-heritage-guide">
        <div className="flex items-center justify-between gap-4">
          <h2 id="cadran-guide-title" className="text-[20px] font-semibold">Guide Rosace</h2>
          <button type="button" className="rounded-full bg-white/10 px-3 py-1 text-[20px]" aria-label="Fermer le guide" onClick={() => infoRef.current?.close()}>×</button>
        </div>
        <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-[#d5d3dd]">
          <p><strong className="text-white">Bureau</strong> · Sélectionnez un pictogramme pour explorer les données ou agir directement au centre. Les catégories, tables et personnes remplacent les instruments autour de la rosace. « Détails et actions » ouvre le panneau latéral sans déplacer la rosace. Sur les écrans étroits, le panneau est placé sous le cadran.</p>
          <p><strong className="text-white">Simuler</strong> · Modifiez une hypothèse avec la couronne ou les boutons − et +. Les résultats se lisent au centre. « Réglages et impacts » ouvre les détails à côté de la rosace. Le brouillon reste local tant qu’il n’est pas appliqué.</p>
          <p><strong className="text-white">Jour J</strong> · Les horaires du programme réel remplacent les outils. Choisissez une phase, puis un instrument, une table et un invité. Le marqueur reste à l’heure de la phase. Les arrivées sont pointées en mémoire de session uniquement ; le placement et le RSVP sont enregistrés via le bureau existant.</p>
          <p>Navigation clavier : Tab et flèches entre pictogrammes, Entrée pour sélectionner, Échap pour fermer le panneau puis remonter d’un niveau. Le fil d’Ariane en haut permet de revenir à chaque niveau. Le dock donne accès au cadran, à la synthèse et aux instruments utiles.</p>
          <div className="border-t border-white/10 pt-3" data-testid="cadran-collective-strip">
            <strong className="text-white">Expérimentation publique</strong>
            <p>Du 1er au 17 janvier 2027 inclus (heure de Paris). Présentation envisagée le 18 janvier à 13 h 13.</p>
            <p>Retours enregistrés : <strong data-testid="cadran-public-count">{launch?.community?.totalContributions ?? '—'}</strong></p>
          </div>
          <p>{showPublicView ? 'Démonstration fictive, aucune donnée personnelle réelle ni écriture serveur. Connectez-vous pour retrouver vos données.' : 'Espace personnel chargé selon les permissions de votre compte connecté.'}</p>
          <div className="flex flex-wrap gap-4 text-[#a6cfff]">
            <button type="button" onClick={() => openBusinessApp()} className="hover:underline">Ancien bureau (compatibilité)</button>
            <a href="/confidentialite" className="hover:underline">Confidentialité</a>
            <a href="/conditions" className="hover:underline">Conditions</a>
          </div>
        </div>
      </dialog>

      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} surface="cadran" contextLabel={showPublicView ? 'Cadran — visiteur (données publiques)' : 'Cadran — utilisateur connecté'} />
    </main>
  );
}
