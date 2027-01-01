import React from 'react';
import { useLaunch } from '../../contexts/LaunchContext';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

export function EditorialPageShell({ children }: { children: React.ReactNode }) {
  const { cockpit } = useLaunch();
  return (
    <div className="aime-home min-h-screen bg-white text-[#1d1d1f]" style={{ '--aime-accent': cockpit.design.accent, '--aime-radius': `${cockpit.design.radius}px` } as React.CSSProperties}>
      <Navbar />
      <main className="pt-11">
        <div className="border-b border-black/[0.06] bg-white">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] sm:px-6">
            <a href="/" className="font-medium text-[#0064C8] hover:underline">← Retour à l’accueil</a>
            <p className="text-[#6e6e73]" data-testid="public-demo-isolation">Démonstration publique isolée · aucune écriture dans un projet réel</p>
          </div>
        </div>
        {children}
      </main>
      <Footer />
    </div>
  );
}
