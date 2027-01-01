import React from 'react';
import { Navbar } from '../components/landing/Navbar';
import { HeroSection } from '../components/landing/HeroSection';
import { BureauSection } from '../components/landing/BureauSection';
import { CausalitySection } from '../components/landing/CausalitySection';
import { BudgetSection } from '../components/landing/BudgetSection';
import { InclusionSection } from '../components/landing/InclusionSection';
import { PublicParticipationSection } from '../components/landing/PublicParticipationSection';
import { Footer } from '../components/landing/Footer';

export function HomePage() {
  return (
    <div className="bg-white text-[#1d1d1f]">
      <a
        href="#bureau-interactif"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:rounded-full focus:bg-[#0071e3] focus:px-4 focus:py-2 focus:text-white"
      >
        Aller directement au bureau interactif
      </a>
      <Navbar />
      <main>
        <HeroSection />
        <BureauSection />
        <CausalitySection />
        <BudgetSection />
        <InclusionSection />
        <PublicParticipationSection />
      </main>
      <Footer />
    </div>
  );
}
