import React from 'react';
import { ArrowDown, ArrowLeft } from 'lucide-react';
import { useLaunch } from '../../contexts/LaunchContext';
import { editorials, type Editorial } from '../../lib/editorials';
import { EditorialImage } from './EditorialSection';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

export function EditorialPageShell({ section, children }: { section: Editorial['section']; children: React.ReactNode }) {
  const { cockpit } = useLaunch();
  const page = editorials.find(item => item.section === section)!;
  return (
    <div className="aime-home min-h-screen bg-white text-[#1d1d1f]" style={{ '--aime-accent': cockpit.design.accent, '--aime-radius': `${cockpit.design.radius}px` } as React.CSSProperties}>
      <Navbar />
      <main className="pt-11">
        <div className="editorial-frame relative isolate flex items-end overflow-hidden bg-[#16191e] text-white sm:items-center">
          <EditorialImage page={page} hero />
          <div className="relative mx-auto w-full max-w-[1240px] px-6 pb-10 pt-32 sm:px-10 sm:py-14" style={{ textShadow: '0 2px 18px rgba(0,0,0,0.45), 0 1px 4px rgba(0,0,0,0.45)' }}>
            <p className="text-[13px] font-semibold uppercase tracking-[.16em]">{page.eyebrow}</p>
            <h1 className="sf-headline mt-4 max-w-[14ch] text-balance text-[clamp(2.4rem,5vw,4.6rem)]">{page.title}</h1>
            <p className="mt-5 max-w-[29rem] text-pretty leading-relaxed sm:text-[18px]">{page.intro}</p>
            <a href="#experience" className="mt-7 inline-flex min-h-12 items-center gap-3 rounded-full bg-white px-6 text-[15px] font-semibold text-black hover:bg-[#eaf4ff]">
              {page.action}<ArrowDown size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div id="experience" className="scroll-mt-11" tabIndex={-1}>
          {(section === 'budget' || section === 'causality') && (
            <p className="bg-[#f5f5f7] px-5 py-3 text-center text-sm text-[#515159]" data-testid="public-demo-isolation">
              Démonstration publique isolée · aucune écriture dans un projet réel
            </p>
          )}
          {children}
        </div>
        <div className="mx-auto max-w-6xl px-6 pb-12">
          <a href={cockpit.sections[section] ? '/#' + page.id : '/'} className="apple-link inline-flex items-center gap-2 hover:underline">
            <ArrowLeft size={16} aria-hidden="true" /> Retour à l’accueil
          </a>
        </div>
      </main>
      <Footer />
    </div>
  );
}
