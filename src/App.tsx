import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { WorkspaceProvider, useWorkspace } from './contexts/WorkspaceContext';
import { LaunchProvider } from './contexts/LaunchContext';
import { AdminPage } from './pages/AdminPage';
import { PersonalSpacePage } from './pages/PersonalSpacePage';
import { AuthProvider } from './contexts/AuthContext';
import { LegalPage } from './pages/LegalPage';
import { TermsPage } from './pages/TermsPage';
import { DisponibilitesPage } from './pages/DisponibilitesPage';

const CadranPageLazy = React.lazy(() => import('./pages/CadranPage').then((m) => ({ default: m.CadranPage })));
import { HomePage } from './pages/HomePage';
import { DesktopPage } from './pages/DesktopPage';
import { AimeAssistant } from './components/AimeAssistant';
import { NewWorkspaceModal } from './components/NewWorkspaceModal';
import { Toasts } from './components/Toasts';
import { PublicInviteView } from './components/PublicInviteView';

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
      : 'AIME® — Expérimentation publique · Et si aimer commençait par comprendre ?';
  }, [location.pathname]);

  return (
    <>
      <Routes>
        <Route path="/" element={window.location.hostname === 'cadran.lemondeaime.com' && !location.search.includes('invite=') ? <Navigate to="/cadran" replace /> : <HomePage />} />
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
