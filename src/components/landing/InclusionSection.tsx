import React from 'react';
import { ExternalLink, Keyboard, Mic2, Users } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { AccessibilityPanel } from '../apps/AccessibilityPanel';

export function InclusionSection() {
  const { openPublicInvite } = useWorkspace();

  return (
    <section id="accessibilite" className="scroll-mt-0 bg-white pt-14 pb-16 sm:pt-20 sm:pb-20">
      <div className="mx-auto max-w-3xl px-6 text-center">
        <p className="text-[15px] font-semibold text-[#0071e3] sm:text-[17px]">Transmission et inclusion</p>
        <h2 className="sf-headline mt-3 text-[34px] text-[#1d1d1f] sm:text-[50px]">
          Pour Mamie. Et pour les ados.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[19px]">
          Une grand-mère qui découvre l’outil, un adolescent qui va vite : les réglages de confort s’appliquent immédiatement à tout le site et au bureau.
        </p>
      </div>

      {/* Grand visuel photographique pleine largeur, lumineux, sans filtre noir */}
      <div className="mt-9 w-full bg-[#f5f5f7]">
        <img
          src="/images/intergenerational.webp"
          alt="Une grand-mère et sa petite-fille sourient en découvrant ensemble une application sur un téléphone"
          className="block h-[300px] w-full object-cover object-center sm:h-[520px]"
          loading="lazy"
        />
      </div>

      <div className="mx-auto mt-8 max-w-3xl px-6">
        <div className="rounded-[28px] bg-[#f5f5f7] p-5 sm:p-8">
          <AccessibilityPanel compact />
          <div className="mt-6 text-center">
            <button type="button" onClick={() => openPublicInvite()} className="apple-pill inline-flex items-center gap-2 px-5 py-3 text-[14px]">
              Découvrir la vue invité sans compte <ExternalLink size={15} />
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[24px] bg-[#f5f5f7] p-5">
            <Mic2 size={22} className="text-[#0071e3]" />
            <h3 className="mt-3 text-[17px] font-semibold text-[#1d1d1f]">Écouter ou parler.</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#6e6e73]">Lecture à voix haute et dictée quand votre appareil le permet.</p>
          </div>
          <div className="rounded-[24px] bg-[#f5f5f7] p-5">
            <Keyboard size={22} className="text-[#0071e3]" />
            <h3 className="mt-3 text-[17px] font-semibold text-[#1d1d1f]">Tout au clavier.</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#6e6e73]">Focus bien visibles et touches Entrée ou Échap pour naviguer sans souris.</p>
          </div>
          <div className="rounded-[24px] bg-[#f5f5f7] p-5">
            <Users size={22} className="text-[#0071e3]" />
            <h3 className="mt-3 text-[17px] font-semibold text-[#1d1d1f]">Sans compte en essai.</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#6e6e73]">La vue invité de démonstration s’ouvre en un geste, rien à installer.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
