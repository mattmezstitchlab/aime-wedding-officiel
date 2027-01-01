import React from 'react';
import { CausalityApp } from '../apps/CausalityApp';

export function CausalitySection() {
  return (
    <section id="causalite" className="scroll-mt-0 bg-white pt-14 pb-10 sm:pt-20 sm:pb-12">
      <div className="mx-auto max-w-3xl px-6 text-center">
        <p className="text-[15px] font-semibold text-[#0071e3] sm:text-[17px]">Causalité intelligente</p>
        <h2 className="sf-headline mt-3 text-[32px] text-[#1d1d1f] sm:text-[48px]">
          Saisissez une fois. Tout se met à jour.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[19px]">
          L’effectif ou la date change ? Les invitations, le budget traiteur, les briefs et le rétroplanning suivent dans la démonstration, sans rien modifier dans les données réelles.
        </p>
      </div>

      <div className="mt-10 w-full bg-[#f5f5f7] py-8 sm:py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <CausalityApp compact />
        </div>
      </div>
    </section>
  );
}
