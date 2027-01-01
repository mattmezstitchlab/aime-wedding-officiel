import React, { useState } from 'react';
import type { AppId } from '../../types';
import { PanelSurfaceContext, PanelInviteContext } from '../ui/PanelSurface';
import { AccessibilityPanel } from '../apps/AccessibilityPanel';
import { BudgetApp } from '../apps/BudgetApp';
import { ContactsApp } from '../apps/ContactsApp';
import { VendorsApp } from '../apps/VendorsApp';
import { TasksApp } from '../apps/TasksApp';
import { AlbumApp } from '../apps/AlbumApp';
import { WebsiteApp } from '../apps/WebsiteApp';
import { SeatingChart } from '../SeatingChart';
import { PublicInviteView } from '../PublicInviteView';
import { useWorkspace } from '../../contexts/WorkspaceContext';

export function DialToolContent({ appId, credit, focusId, reminder }: { appId: AppId; credit?: boolean; focusId?: number; reminder?: boolean }) {
  const [preview, setPreview] = useState(false);
  const { workspaceSlug } = useWorkspace();
  let content: React.ReactNode;
  switch (appId) {
    case 'contacts': content = <ContactsApp focusId={focusId} initialReminder={reminder} />; break;
    case 'budget': content = <BudgetApp focusCreditNonce={credit ? 1 : 0} focusId={focusId} />; break;
    case 'seating': content = <SeatingChart />; break;
    case 'planning': content = <TasksApp variant="planning" focusId={focusId} />; break;
    case 'logistics': content = <TasksApp variant="logistics" focusId={focusId} />; break;
    case 'vendors': content = <VendorsApp initialTab="list" focusId={focusId} />; break;
    case 'contracts': content = <VendorsApp initialTab="contracts" />; break;
    case 'briefs': content = <VendorsApp initialTab="briefs" />; break;
    case 'album': content = <AlbumApp focusId={focusId} />; break;
    case 'accessibility': content = <AccessibilityPanel compact />; break;
    case 'website': content = <WebsiteApp />; break;
    default: content = <p>Instrument non disponible dans ce panneau.</p>;
  }
  return <PanelSurfaceContext.Provider value={true}><PanelInviteContext.Provider value={() => setPreview(true)}>
    <div className="ud-app-content" data-testid="dial-tool-content">
      <div hidden={preview}>{content}</div>
      {preview && <PublicInviteView embedded slug={workspaceSlug} onClose={() => setPreview(false)} />}
    </div>
  </PanelInviteContext.Provider></PanelSurfaceContext.Provider>;
}
