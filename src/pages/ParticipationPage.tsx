import React from 'react';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import { PublicParticipationSection } from '../components/landing/PublicParticipationSection';

export function ParticipationPage() {
  return (
    <EditorialPageShell section="participation">
      <PublicParticipationSection />
    </EditorialPageShell>
  );
}
