import React from 'react';
import { ArrowRight, Building2, Check, PlusCircle, UserRound } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { WorkspaceMode } from '../../types';

export function UniversalSection() {
  const { mode, switchMode, requestOpenApp, setNewWorkspaceModalOpen } = useWorkspace();

  const launchUniversal = (app: 'overview' | 'budget' | 'vendors') => {
    if (mode !== 'universal') switchMode('universal');
    setTimeout(() => requestOpenApp(app), 60);
  };

  const sectors: { title: string; desc: string; folderNames: string; icon: React.ComponentType<{ size?: number; className?: string }>; app: 'overview' | 'budget' | 'vendors' }[] = [
    {
      title: 'Entreprises & équipes.',
      desc: 'Lancements, séminaires, réunions annuelles. Un seul point de vérité partagé entre coordination, prestataires et participants.',
      folderNames: 'Équipe · Partenaires · Communauté',
      icon: Building2,
      app: 'overview',
    },
    {
      title: 'Professionnels & agences.',
      desc: 'Simplifiez la coordination client. Les budgets, briefs, contrats et validations restent au même endroit, toujours cohérents.',
      folderNames: 'Projets · Prestations · Clients',
      icon: Check,
      app: 'vendors',
    },
    {
      title: 'Particuliers & associations.',
      desc: 'Une création de l’association, un déménagement, un anniversaire de 50 ans : la même puissance, la même simplicité.',
      folderNames: 'Famille · Prestataires · Proches',
      icon: UserRound,
      app: 'budget',
    },
  ];

  const setModeAndNotify = (m: WorkspaceMode) => switchMode(m);

  return (
    <section id="universel" className="scroll-mt-0 bg-white py-16 sm:py-28">
      <div className="mx-auto max-w-[1080px] px-6 text-center">
        <p className="text-[21px] font-semibold text-[#0071e3]">Mode Universel</p>
        <h2 className="sf-headline mt-3 text-[40px] text-[#1d1d1f] sm:text-[64px]">
          Né d’un mariage.
          <br />
          Pensé pour tout.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-[19px] leading-relaxed text-[#6e6e73] sm:text-[23px]">
          iOS est né sur iPhone, puis a grandi sur Mac. AIME® naît du mariage — un casse-tête humain et logistique parfait — puis devient le bureau de tous vos projets.
        </p>

        <div className="mt-8 inline-flex items-center rounded-full bg-[#f5f5f7] p-1">
          <button
            type="button"
            onClick={() => setModeAndNotify('wedding')}
            className={`rounded-full px-5 py-2 text-[14px] font-medium transition ${mode === 'wedding' ? 'bg-white shadow-sm' : 'text-[#6e6e73]'}`}
          >
            Mariage
          </button>
          <button
            type="button"
            onClick={() => setModeAndNotify('universal')}
            className={`rounded-full px-5 py-2 text-[14px] font-medium transition ${mode === 'universal' ? 'bg-white shadow-sm' : 'text-[#6e6e73]'}`}
          >
            Universel
          </button>
        </div>
      </div>

      <div className="mt-12 w-full bg-white text-center">
        <div className="mx-auto max-w-[900px] px-6">
          <p className="sf-title text-[28px] text-[#1d1d1f] sm:text-[38px]">Mêmes fondations. D’autres horizons.</p>
          <p className="mt-2 text-[16px] text-[#6e6e73]">Causalité intelligente, budgets et crédit simulés, dossiers métiers, AIME : tout reste. Seuls les dossiers s’adaptent à votre monde.</p>
        </div>
        <img
          src="/images/universal-team.webp"
          alt="Équipe intergénérationnelle travaillant ensemble autour d’une tablette"
          className="mt-8 block h-[280px] w-full object-cover sm:h-[560px]"
          loading="lazy"
        />
      </div>

      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {sectors.map((s) => (
            <div key={s.title} className="flex flex-col justify-between rounded-[32px] bg-[#f5f5f7] p-7 sm:p-8">
              <div>
                <s.icon size={30} className="text-[#0071e3]" />
                <h3 className="sf-title mt-5 text-[25px] text-[#1d1d1f]">{s.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[#6e6e73]">{s.desc}</p>
                <p className="mt-4 inline-flex rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#0071e3]">{s.folderNames}</p>
              </div>
              <button type="button" onClick={() => launchUniversal(s.app)} className="apple-link mt-6 inline-flex items-center gap-1 self-start text-[14px] font-medium">
                Essayer en mode Universel <ArrowRight size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-10 text-center">
          <button type="button" onClick={() => setNewWorkspaceModalOpen(true)} className="apple-pill inline-flex items-center gap-2 px-6 py-3 text-[15px]">
            <PlusCircle size={17} /> Créer un espace Universel à votre nom
          </button>
        </div>
      </div>
    </section>
  );
}
