import React from 'react';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import { BudgetApp } from '../components/apps/BudgetApp';

export function BudgetPage() {
  return (
    <EditorialPageShell>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-[#0064C8]">Budget & financement</p>
        <h1 className="sf-headline mt-3 max-w-3xl text-[40px] sm:text-[58px]">Un budget, des choix clairs.</h1>
        <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[18px]">Observe les données actuelles, simule les hypothèses, comprends les impacts, puis valide ou enregistre explicitement.</p>
        <div className="mt-8">
          <BudgetApp initialTab="credit" showWorkflow />
        </div>
      </div>
    </EditorialPageShell>
  );
}
