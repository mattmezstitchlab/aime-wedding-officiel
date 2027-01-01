import React from 'react';
import { ExternalLink, Keyboard, Mic2, Users } from 'lucide-react';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import { AccessibilityPanel } from '../components/apps/AccessibilityPanel';
import { useWorkspace } from '../contexts/WorkspaceContext';

export function AccessibilityPage() {
  const { openPublicInvite } = useWorkspace();

  return (
    <EditorialPageShell>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-[#0064C8]">Accessibilité</p>
        <h1 className="sf-headline mt-3 max-w-3xl text-[40px] sm:text-[58px]">Pour Mamie. Et pour les ados.</h1>
        <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[18px]">Réglez le confort de lecture, de navigation et de guidage. Les préférences s’appliquent à tout le site et au bureau.</p>
        <div className="mt-8 rounded-[28px] bg-[#f5f5f7] p-3 sm:p-6">
          <AccessibilityPanel />
          <div className="mt-6 text-center">
            <button type="button" onClick={() => openPublicInvite()} className="apple-pill inline-flex items-center gap-2 px-5 py-3 text-[14px]">
              Découvrir la vue invité sans compte <ExternalLink size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[24px] bg-[#f5f5f7] p-5">
            <Mic2 size={22} className="text-[#0071e3]" aria-hidden="true" />
            <h2 className="mt-3 text-[17px] font-semibold text-[#1d1d1f]">Écouter ou parler.</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#6e6e73]">Lecture à voix haute et dictée quand votre appareil le permet.</p>
          </div>
          <div className="rounded-[24px] bg-[#f5f5f7] p-5">
            <Keyboard size={22} className="text-[#0071e3]" aria-hidden="true" />
            <h2 className="mt-3 text-[17px] font-semibold text-[#1d1d1f]">Tout au clavier.</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#6e6e73]">Focus bien visibles et touches Entrée ou Échap pour naviguer sans souris.</p>
          </div>
          <div className="rounded-[24px] bg-[#f5f5f7] p-5">
            <Users size={22} className="text-[#0071e3]" aria-hidden="true" />
            <h2 className="mt-3 text-[17px] font-semibold text-[#1d1d1f]">Sans compte en essai.</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#6e6e73]">La vue invité de démonstration s’ouvre en un geste, rien à installer.</p>
          </div>
        </div>
      </div>
    </EditorialPageShell>
  );
}
