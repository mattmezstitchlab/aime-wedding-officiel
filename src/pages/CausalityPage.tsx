import React from 'react';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import { CausalityApp } from '../components/apps/CausalityApp';

export function CausalityPage() {
  return (
    <EditorialPageShell section="causality">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-[28px] bg-[#f5f5f7] p-3 sm:p-6">
          <CausalityApp />
        </div>
      </div>
    </EditorialPageShell>
  );
}
