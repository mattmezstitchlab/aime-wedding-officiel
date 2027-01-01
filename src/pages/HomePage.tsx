import React from 'react';
import { Navbar } from '../components/landing/Navbar';
import { HeroSection } from '../components/landing/HeroSection';
import { useLaunch } from '../contexts/LaunchContext';
import { CausalitySection } from '../components/landing/CausalitySection';
import { BudgetSection } from '../components/landing/BudgetSection';
import { InclusionSection } from '../components/landing/InclusionSection';
import { ParticipationEditorialSection } from '../components/landing/ParticipationEditorialSection';
import { Footer } from '../components/landing/Footer';

export function HomePage() {
  const { cockpit } = useLaunch();
  return (
    <div className="aime-home bg-white text-[#1d1d1f]" style={{'--aime-accent':cockpit.design.accent,'--aime-radius':cockpit.design.radius+'px'} as React.CSSProperties}>
      <a
        href="/cadran"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:rounded-full focus:bg-[#0071e3] focus:px-4 focus:py-2 focus:text-white"
      >
        Aller directement au cadran
      </a>
      <Navbar />
      <main>
        <HeroSection />
        {cockpit.sections.causality && <CausalitySection />}
        {cockpit.sections.budget && <BudgetSection />}
        {cockpit.sections.inclusion && <InclusionSection />}
        {cockpit.sections.participation && <ParticipationEditorialSection />}
      </main>
      <Footer />
    </div>
  );
}
