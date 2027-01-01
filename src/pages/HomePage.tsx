import React from 'react';
import { Navbar } from '../components/landing/Navbar';
import { HeroSection } from '../components/landing/HeroSection';
import { useLaunch } from '../contexts/LaunchContext';
import { editorials } from '../lib/editorials';
import { EditorialSection } from '../components/landing/EditorialSection';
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
        {editorials.map(page => cockpit.sections[page.section] && (
          <EditorialSection key={page.id} page={page} />
        ))}
      </main>
      <Footer />
    </div>
  );
}
