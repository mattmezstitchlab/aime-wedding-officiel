import React from 'react';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import { UniverseContextBanner } from '../components/landing/UniverseContextBanner';
import { BudgetApp } from '../components/apps/BudgetApp';
import { PageGuide } from '../components/PageGuide';

export function BudgetPage() {
  return (
    <EditorialPageShell section="budget">
      <PageGuide label="Financement du mariage" contextKey="page-budget" detail="Simulation indicative, sans souscription" appId="budget" />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <UniverseContextBanner />
        <BudgetApp initialTab="credit" showWorkflow />
      </div>
    </EditorialPageShell>
  );
}