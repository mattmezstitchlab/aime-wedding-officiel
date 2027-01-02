import React from 'react';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import { PublicParticipationSection } from '../components/landing/PublicParticipationSection';
import { PageGuide } from '../components/PageGuide';

export function ParticipationPage() {
  return (
    <EditorialPageShell section="participation">
      <PageGuide label="Participer à l’expérimentation publique" contextKey="page-participation" detail="Contributions du 1er au 17 janvier 2027, heure de Paris" />
      <PublicParticipationSection />
    </EditorialPageShell>
  );
}
