import React from 'react';
import { useLocation } from 'react-router-dom';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import { UniverseContextBanner } from '../components/landing/UniverseContextBanner';
import { CausalityApp } from '../components/apps/CausalityApp';

export function CausalityPage() {
  const { pathname } = useLocation();
  return (
    <EditorialPageShell section="causality">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        {pathname === '/intelligence' && (
          <p className="mb-6 text-[15px] leading-relaxed text-[#424245]">L’intelligence d’AIME®, ici, c’est la causalité : une information saisie une fois, et les conséquences se relisent. Aucun agent ne décide à votre place sur cette page.</p>
        )}
        <UniverseContextBanner />
        <div className="rounded-[28px] bg-[#f5f5f7] p-3 sm:p-6">
          <CausalityApp />
        </div>
      </div>
    </EditorialPageShell>
  );
}