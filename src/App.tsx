import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { WorkspaceProvider, useWorkspace, isPublicEditorialRoute } from './contexts/WorkspaceContext';
import { LaunchProvider } from './contexts/LaunchContext';
import { AdminPage } from './pages/AdminPage';
import { PersonalSpacePage } from './pages/PersonalSpacePage';
import { AuthProvider } from './contexts/AuthContext';
import { LegalPage } from './pages/LegalPage';
import { TermsPage } from './pages/TermsPage';
import { DisponibilitesPage } from './pages/DisponibilitesPage';
import { EnsemblePage } from './pages/EnsemblePage';
import { CausalityPage } from './pages/CausalityPage';
import { BudgetPage } from './pages/BudgetPage';
import { AccessibilityPage } from './pages/AccessibilityPage';
import { ParticipationPage } from './pages/ParticipationPage';
import { UniversePage } from './pages/UniversePage';
import { ArchitecturePage } from './pages/ArchitecturePage';
import { MemoirePage } from './pages/MemoirePage';
import { universeFromPath } from './lib/universes';

const CadranPageLazy = React.lazy(() => import('./pages/CadranPage').then((m) => ({ default: m.CadranPage })));
import { HomePage } from './pages/HomePage';
import { DesktopPage } from './pages/DesktopPage';
import { AimeAssistant } from './components/AimeAssistant';
import { NewWorkspaceModal } from './components/NewWorkspaceModal';
import { Toasts } from './components/Toasts';
import { PublicInviteView } from './components/PublicInviteView';
import { PublicDemoGuard } from './components/PublicDemoGuard';

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; message: string }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
          <p className="text-[28px] font-semibold tracking-tight text-[#1d1d1f]">Un petit grain de sable.</p>
          <p className="mt-2 max-w-md text-[15px] text-[#6e6e73]">{this.state.message || 'Une erreur inattendue est survenue.'}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.href = '/';
            }}
            className="apple-pill mt-6 px-6 py-3 text-[15px]"
          >
            Revenir à l’accueil
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  const { publicInviteSlug, closePublicInvite } = useWorkspace();
  const location = useLocation();

  React.useEffect(() => {
    const anchor = document.getElementById(location.hash.slice(1));
    if (anchor) {
      anchor.scrollIntoView({ behavior: 'instant' });
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  React.useEffect(() => {
    document.title = location.pathname === '/bureau'
      ? 'AIME® Wedding — Bureau classique'
      : location.pathname === '/cadran'
      ? 'AIME® — Cadran expérimental'
      : location.pathname === '/admin'
      ? 'AIME® — Administration privée'
      : location.pathname === '/connexion' || location.pathname === '/espace-personnel'
      ? 'AIME® Wedding — Espace personnel'
      : location.pathname === '/confidentialite'
      ? 'AIME® — Politique de confidentialité'
      : location.pathname === '/conditions'
      ? 'AIME® — Conditions d’utilisation'
      : location.pathname === '/disponibilites'
      ? 'AIME® Wedding — Disponibilités des fonctions'
      : /^\/ensemble\/*$/i.test(location.pathname)
      ? 'AIME® — Ensemble · Le récit commun'
      : universeFromPath(location.pathname)
      ? `AIME® — ${universeFromPath(location.pathname) === 'mariage' ? 'Mariage' : universeFromPath(location.pathname) === 'famille' ? 'Famille' : universeFromPath(location.pathname) === 'association' ? 'Association' : 'Entreprise'}`
      : location.pathname === '/architecture'
      ? 'AIME® — Architecture'
      : location.pathname === '/memoire'
      ? 'AIME® — Mémoire'
      : location.pathname === '/intelligence' || location.pathname === '/causalite'
      ? 'AIME® — Causalité'
      : location.pathname === '/budget'
      ? 'AIME® — Budget et financement'
      : location.pathname === '/accessibilite'
      ? 'AIME® — Accessibilité'
      : location.pathname === '/participer'
      ? 'AIME® — Participer à l’expérimentation'
      : 'AIME® — Expérimentation publique · Et si aimer commençait par comprendre ?';
  }, [location.pathname]);

  const content = (
    <>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/mariage" element={<UniversePage id="mariage" />} />
        <Route path="/famille" element={<UniversePage id="famille" />} />
        <Route path="/association" element={<UniversePage id="association" />} />
        <Route path="/entreprise" element={<UniversePage id="entreprise" />} />
        <Route path="/architecture" element={<ArchitecturePage />} />
        <Route path="/memoire" element={<MemoirePage />} />
        <Route path="/intelligence" element={<CausalityPage />} />
        <Route path="/ensemble" element={<EnsemblePage />} />
        <Route path="/causalite" element={<CausalityPage />} />
        <Route path="/budget" element={<BudgetPage />} />
        <Route path="/accessibilite" element={<AccessibilityPage />} />
        <Route path="/participer" element={<ParticipationPage />} />
        <Route path="/bureau" element={<DesktopPage />} />
        <Route
          path="/cadran"
          element={(
            <React.Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-white text-[14px] text-[#6e6e73]">Ouverture de la prévisualisation…</div>}>
              <CadranPageLazy />
            </React.Suspense>
          )}
        />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/connexion" element={<Navigate to="/espace-personnel" replace />} />
        <Route path="/espace-personnel" element={<PersonalSpacePage />} />
        <Route path="/confidentialite" element={<LegalPage />} />
        <Route path="/conditions" element={<TermsPage />} />
        <Route path="/disponibilites" element={<DisponibilitesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <AimeAssistant />
      <NewWorkspaceModal />
      <Toasts />

      {publicInviteSlug && (
        <PublicInviteView slug={publicInviteSlug} onClose={closePublicInvite} />
      )}
    </>
  );

  // Le cadran subdomain redirect reste hors du garde-fou public.
  if (location.pathname === '/' && window.location.hostname === 'cadran.lemondeaime.com' && !location.search.includes('invite=')) {
    return <Navigate to="/cadran" replace />;
  }
  return isPublicEditorialRoute(location.pathname) ? <PublicDemoGuard>{content}</PublicDemoGuard> : content;
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <WorkspaceProvider>
            <LaunchProvider>
              <AppShell />
            </LaunchProvider>
          </WorkspaceProvider>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
