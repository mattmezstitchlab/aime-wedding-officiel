import React from 'react';
import { useNavigate } from 'react-router-dom';
import { OSDesktop } from '../OSDesktop';

export function BureauSection() {
  const navigate = useNavigate();

  return (
    <section id="bureau" className="scroll-mt-0 bg-white pt-8 pb-16 sm:pt-12 sm:pb-20">
      <div className="mx-auto max-w-3xl px-6 text-center">
        <p className="text-[15px] font-semibold text-[#0071e3] sm:text-[17px]">Le bureau AIME® Wedding</p>
        <h2 className="sf-headline mt-3 text-[32px] text-[#1d1d1f] sm:text-[46px]">
          Trois dossiers clairs. Un seul endroit.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[19px]">
          Mariés, Prestataires, Invités : ouvrez une icône comme sur une tablette, trouvez vos outils, et laissez le bureau relier les informations. Une démonstration libre, directement à l’écran.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/bureau')}
            className="apple-pill px-5 py-2.5 text-[14px]"
          >
            Ouvrir le bureau en plein écran
          </button>
          <a href="#participer" className="apple-link text-[14px] font-medium">Faire une remarque sur le bureau →</a>
        </div>
      </div>

      {/* Présentation interactive immersive pleine largeur, sans cadre superposé */}
      <div id="bureau-interactif" className="mt-10 w-full bg-white" data-testid="immersive-bureau">
        <div className="w-full border-y border-black/[0.08]">
          <OSDesktop embedded />
        </div>
      </div>
    </section>
  );
}
