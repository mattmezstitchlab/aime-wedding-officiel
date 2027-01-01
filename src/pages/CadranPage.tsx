import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, LogOut, MessageSquarePlus, ShieldCheck } from 'lucide-react';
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
  const { isDemoSandbox, enterPersonalWorkspace, enterLocalDemo } = useWorkspace();

  const [view, setView] = useState<'public' | 'personal'>(user ? 'personal' : 'public');
  const [personalSlug, setPersonalSlug] = useState<string | null>(null);
  const [personalReady, setPersonalReady] = useState(false);
  const [personalErr, setPersonalErr] = useState<string | null>(null);
  const [publicSandboxReady, setPublicSandboxReady] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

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

  const openBusinessApp = (appId: AppId) => navigate(`/bureau?app=${encodeURIComponent(appId)}`);

  const showPublicView = !user || view === 'public';

  return (
    <main className="min-h-screen bg-white text-[#1d1d1f]">
      <header className="border-b border-black/[0.08] bg-white px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <a href="/" className="text-[13px] font-bold text-[#1d1d1f]">AIME<sup className="text-[8px] text-[#0071e3]">®</sup></a>
            <span className="h-4 w-px bg-black/15" />
            <strong className="text-[13px] font-semibold text-[#1d1d1f]">Cadran indépendant</strong>
            <span className="rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[11px] font-semibold text-[#0071e3]">Expérimental · 18 janvier 2027, 13 h 13</span>
            {showPublicView ? (
              <span className="rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[11px] font-semibold text-[#424245]">Données publiques uniquement</span>
            ) : (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">Données personnelles de votre compte</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <button type="button" onClick={() => setView(view === 'public' ? 'personal' : 'public')} className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-[12px] font-semibold text-[#1d1d1f]" data-testid="cadran-toggle-view">
                {view === 'public' ? 'Mes données personnelles' : 'Données publiques'}
              </button>
            )}
            <button type="button" onClick={() => setFeedbackOpen(true)} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0071e3] ring-1 ring-[#0071e3]/25" data-testid="cadran-feedback-btn">
              <MessageSquarePlus size={13} /> Remarque
            </button>
            <button type="button" onClick={() => navigate('/bureau')} className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-[12px] font-semibold text-[#1d1d1f]">Bureau classique</button>
            {user ? (
              <button type="button" onClick={() => { void signOut().then(() => { enterLocalDemo(); setView('public'); }); }} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-[#424245] ring-1 ring-black/10">
                <LogOut size={12} /> Déconnexion
              </button>
            ) : (
              <button type="button" onClick={() => navigate('/espace-personnel?next=/cadran')} className="apple-pill px-3.5 py-1.5 text-[12px]" data-testid="cadran-login-btn">Me connecter pour mes données</button>
            )}
          </div>
        </div>
      </header>

      {/* Bandeau d’information collective commune (dates officielles Europe/Paris, compteur agrégé réel) */}
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 pt-3 text-[12px] text-[#424245] sm:px-6" data-testid="cadran-collective-strip">
        <span>
          Expérimentation publique : <strong>1er janvier 2027 à 00 h 00</strong> → <strong>17 janvier 2027 à 23 h 59</strong> (heure de Paris) · Présentation collective envisagée le <strong>18 janvier 2027 à 13 h 13</strong>.
        </span>
        <span>Retours enregistrés (total collectif) : <strong data-testid="cadran-public-count">{launch?.community?.totalContributions ?? 0}</strong></span>
      </div>

      {showPublicView ? (
        <div data-testid="cadran-public-dial-state">
          <p className="mx-auto max-w-[1360px] px-4 pt-1 text-[12px] text-[#6e6e73] sm:px-6">
            Visiteur non connecté : la rosace fonctionne sur un jeu de données public fictif de démonstration (aucune donnée personnelle réelle et aucune écriture serveur). Connectez-vous pour retrouver vos propres données.
          </p>
          <div className="mx-auto flex max-w-[1360px] flex-col px-2 py-3 sm:px-4" style={{ height: 'max(600px, calc(100dvh - 210px))' }}>
            <div className="min-h-0 flex-1">
              {publicSandboxReady ? (
                <React.Suspense fallback={<div className="flex min-h-[380px] items-center justify-center gap-2 text-[14px] text-[#6e6e73]"><Loader2 size={20} className="animate-spin text-[#0071e3]" /> Chargement de la rosace…</div>}>
                  <UniversalDialLazy openApp={openBusinessApp} />
                </React.Suspense>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div data-testid="cadran-personal-state">
          {personalErr && (
            <div className="mx-auto mt-3 max-w-3xl rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900" role="alert">
              <p>Données personnelles indisponibles : {personalErr} (le bureau classique n’est pas affecté).</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => void loadPersonal()} className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold">Réessayer</button>
                <button type="button" onClick={() => setView('public')} className="rounded-full bg-white px-3 py-1 text-[12px] font-medium">Voir les données publiques</button>
              </div>
            </div>
          )}
          {personalReady && !personalErr && personalSlug ? (
            <>
              <p className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-1.5 px-4 pt-1 text-[12px] text-[#424245] sm:px-6">
                <ShieldCheck size={13} className="text-emerald-600" /> État personnel : chargé uniquement pour votre compte connecté, selon vos permissions serveur. Échelle temporelle adaptée à votre espace (mode Bureau, Simuler ou Jour J — la date J est celle de votre événement).
              </p>
              <div className="mx-auto flex max-w-[1360px] flex-col px-2 py-3 sm:px-4" style={{ height: 'max(600px, calc(100dvh - 210px))' }}>
                <div className="min-h-0 flex-1">
                  <React.Suspense fallback={<div className="flex min-h-[380px] items-center justify-center gap-2 text-[14px] text-[#6e6e73]"><Loader2 size={20} className="animate-spin text-[#0071e3]" /> Chargement de la rosace…</div>}>
                    <UniversalDialLazy openApp={openBusinessApp} />
                  </React.Suspense>
                </div>
              </div>
            </>
          ) : (
            !personalErr && (
              <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-[14px] text-[#6e6e73]">
                <Loader2 size={24} className="animate-spin text-[#0071e3]" />
                Chargement de vos propres données…
              </div>
            )
          )}
        </div>
      )}

      {/* Guide Rosace pour tous les visiteurs */}
      <section className="mx-auto max-w-5xl px-5 pb-8 sm:px-8" aria-label="Guide Rosace">
        <div className="rounded-[28px] bg-[#f5f5f7] p-6">
          <h2 className="text-[17px] font-semibold text-[#1d1d1f]">Guide Rosace</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#424245]">
            • <strong>Mode Bureau</strong> : cliquez sur un pictogramme ou utilisez Entrée pour ouvrir l’outil ; la couronne se pilote aussi au clavier (flèches, Échap pour fermer l’ouverture guidée).<br />
            • <strong>Mode Simuler</strong> : modifie un brouillon local sans rien enregistrer ; le bouton explicite « Ouvrir Budget » seul ouvre une fenêtre.<br />
            • <strong>Mode Jour J</strong> : échelle adaptative sur les 144 crans de 10 minutes, avec horaires exacts des événements saisis. L’échelle de compte à rebours suit la date de l’espace affiché (événement fictif public en visiteur, votre propre date d’événement en connecté).
          </p>
        </div>
        <p className="mt-4 text-center text-[12px] text-[#6e6e73]">
          Espace indépendant · le bureau classique fonctionne séparément · {isDemoSandbox && showPublicView ? 'mode local public' : ''} · <a href="/confidentialite" className="apple-link">Confidentialité</a> · <a href="/conditions" className="apple-link">Conditions</a>
        </p>
      </section>

      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} surface="cadran" contextLabel={showPublicView ? 'Cadran — visiteur (données publiques)' : 'Cadran — utilisateur connecté'} />
    </main>
  );
}
