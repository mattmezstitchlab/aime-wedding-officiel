import React, { createContext, useContext } from 'react';

/** Existing tools can adapt their presentation without changing their business actions. */
export const PanelSurfaceContext = createContext(false);
export const usePanelSurface = () => useContext(PanelSurfaceContext);
export const PanelInviteContext = createContext<(() => void) | null>(null);
export const usePanelInvite = () => useContext(PanelInviteContext);

export function PanelDetails({ title, children }: { title: string; children: React.ReactNode }) {
  const panel = usePanelSurface();
  return panel ? <details className="ud-disclosure"><summary>{title}</summary><div className="ud-disclosure-content">{children}</div></details> : <>{children}</>;
}
