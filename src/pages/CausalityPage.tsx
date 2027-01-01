import React from 'react';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import { CausalityApp } from '../components/apps/CausalityApp';

export function CausalityPage() {
  return (
    <EditorialPageShell>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-[#0064C8]">Causalité</p>
        <h1 className="sf-headline mt-3 max-w-3xl text-[40px] sm:text-[58px]">Une information. Tout évolue.</h1>
        <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[18px]">Modifiez l’effectif, la date, le lieu ou le budget de référence. La propagation utilise le même moteur que le budget et le financement.</p>
        <div className="mt-8 rounded-[28px] bg-[#f5f5f7] p-3 sm:p-6">
          <CausalityApp />
        </div>
      </div>
    </EditorialPageShell>
  );
}
