import React, { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { isPublicEditorialRoute, useWorkspace } from '../contexts/WorkspaceContext';
import { LOCAL_DEMO_WEDDING_SLUG } from '../lib/localDemoStore';

/** Force the complete public shell onto the fictional, local-only wedding demo. */
export function PublicDemoGuard({ children }: { children: React.ReactNode }) {
  const { dataSource, workspaceSlug, enterLocalDemo } = useWorkspace();
  const location = useLocation();
  const currentPathRef = useRef(location.pathname);
  currentPathRef.current = location.pathname;
  const needsDemo = dataSource !== 'local-demo' || workspaceSlug !== LOCAL_DEMO_WEDDING_SLUG;

  // A layout effect schedules the correction before the public shell is painted.
  // The timeout lets an explicit navigation to a personal workspace finish first:
  // otherwise selecting that workspace from a public page would immediately be
  // undone by this guard before the router reaches the private route.
  useLayoutEffect(() => {
    if (!needsDemo) return;
    const timer = window.setTimeout(() => {
      if (isPublicEditorialRoute(currentPathRef.current)) enterLocalDemo();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [needsDemo, enterLocalDemo, location.pathname]);

  if (needsDemo) {
    return <div className="flex min-h-screen items-center justify-center bg-white px-6 text-center text-[14px] text-[#6e6e73]">Ouverture de la démonstration publique isolée…</div>;
  }
  return <>{children}</>;
}
