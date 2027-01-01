import React from 'react';
import { Navbar } from '../components/landing/Navbar';
import { HeroSection } from '../components/landing/HeroSection';
import { useLaunch } from '../contexts/LaunchContext';
import { editorials } from '../lib/editorials';
import { EditorialSection } from '../components/landing/EditorialSection';
import { UniverseDoors } from '../components/landing/UniverseDoors';
import { Footer } from '../components/landing/Footer';

export function HomePage() {
  const { cockpit } = useLaunch();
  const ensemble = editorials.find((page) => page.section === 'ensemble');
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
        <UniverseDoors />
        {editorials.filter((page) => page.section !== 'ensemble').map(page => cockpit.sections[page.section] && (
          <EditorialSection key={page.id} page={page} />
        ))}
        {ensemble && cockpit.sections.ensemble && (
          <section id="ensemble" className="scroll-mt-11 bg-[#f5f5f7]">
            <div className="mx-auto grid max-w-[1120px] items-center gap-8 px-6 py-16 md:grid-cols-[1.2fr_.8fr] md:py-24">
              <div>
                <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-[#0064C8]">Récit commun</p>
                <h2 className="sf-headline mt-4 text-[36px] sm:text-[52px]">{ensemble.title}</h2>
                <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#515159]">{ensemble.subtitle}</p>
              </div>
              <a href="/ensemble" className="apple-pill justify-center px-6 py-4 text-center text-[15px]">Lire le manifeste Ensemble</a>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}