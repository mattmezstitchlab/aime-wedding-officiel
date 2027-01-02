import { useEffect } from 'react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import type { AppId } from '../types';

/**
 * Signale à la rosace sur quelle page la personne se trouve, pour que ses
 * conseils soient justes aussi hors du cadran (pages éditoriales incluses).
 * Ne rend rien : un seul effet au montage.
 */
export function PageGuide({ label, contextKey, detail, appId }: { label: string; contextKey: string; detail?: string; appId?: AppId }) {
  const { reportContext } = useWorkspace();
  useEffect(() => {
    reportContext(label, contextKey, detail, appId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
