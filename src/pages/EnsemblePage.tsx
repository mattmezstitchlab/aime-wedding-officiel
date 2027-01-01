import React, { useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { AimeRosace } from '../components/AimeGuide';
import { CollectiveCockpit } from '../components/landing/CollectiveCockpit';
import { CollectiveProposal } from '../components/landing/CollectiveProposal';
import { EditorialPageShell } from '../components/landing/EditorialPageShell';
import type { Universe } from '../lib/collective';
import { UNIVERS } from '../lib/universes';

export function EnsemblePage() {
  const [universe, setUniverse] = useState<Universe>('association');
  return (
    <EditorialPageShell section="ensemble">
      <nav aria-label="Quatre univers" className="mx-auto flex max-w-6xl flex-wrap gap-2 px-5 pt-8 sm:px-8">
        {UNIVERS.map((item) => (
          <a key={item.id} href={item.href} className="rounded-full bg-[#f5f5f7] px-4 py-2 text-[13px] font-semibold uppercase tracking-[.12em]">{item.label}</a>
        ))}
      </nav>
      <p className="mx-auto max-w-6xl px-5 pt-6 text-[15px] leading-relaxed text-[#515159] sm:px-8">Ensemble est le récit commun. Les portes d’entrée sont les quatre univers, pas cette page.</p>
      <CollectiveCockpit universe={universe} onChange={setUniverse} />
      <section className="bg-[#f5f5f7]">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-16 sm:px-8 md:grid-cols-2 md:gap-16 md:py-24">
          <div>
            <AimeRosace size={76} />
            <p className="apple-link mt-7 text-sm font-semibold tracking-widest">LE MONDE AIME</p>
            <h2 className="sf-headline mt-4 max-w-md text-balance text-4xl sm:text-5xl">Nous avons commencé par nous-mêmes.</h2>
          </div>
          <div className="self-center">
            <p className="text-lg leading-relaxed">Comment faire jouer ensemble des enfants, des parents et des grands-parents ? Il faut des instruments, une salle, des personnes pour accueillir les familles et quelqu’un pour tenir les comptes.</p>
            <p className="mt-4 leading-relaxed text-[#515159]">L’atelier illustre une façon de partager les responsabilités au sein de notre association. Les rôles et les montants de l’exemple sont fictifs. Vous pouvez aussi proposer votre aide à l’équipe.</p>
            <a href="#experience" onClick={() => setUniverse('association')} className="apple-pill mt-6 inline-flex items-center gap-2 px-5 py-3 text-[15px]">
              Explorer notre fonctionnement <ArrowUp size={16} aria-hidden="true" />
            </a>
            <CollectiveProposal />
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-6 py-16 leading-relaxed sm:py-24">
        <p className="apple-link mb-4 text-sm font-semibold">Repères · France</p>
        <h2 className="sf-headline mb-6 text-balance text-3xl sm:text-4xl">Faut-il créer une association pour agir ensemble ?</h2>
        <p>Vous pouvez répartir les tâches d’un mariage ou d’une réunion de famille sans créer d’association. Remplir tous les rôles dans AIME® ne crée aucun statut juridique ni avantage fiscal.</p>
        <details className="mt-7 border-y border-black/10 py-5">
          <summary className="cursor-pointer font-semibold">Nous portons un projet durable. Par où commencer ?</summary>
          <p className="mt-4">Définissez votre objet commun et vos règles de décision. En régime général, la loi de 1901 laisse une grande liberté pour organiser les responsabilités dans les statuts. Le régime local d’Alsace-Moselle est distinct.</p>
          <a className="apple-link mt-3 inline-block underline" href="https://associations.gouv.fr/loi-du-1er-juillet-1901">Lire les repères sur Associations.gouv.fr</a>
        </details>
        <details className="border-b border-black/10 py-5">
          <summary className="cursor-pointer font-semibold">Un don ouvre-t-il droit à une réduction d’impôt ?</summary>
          <p className="mt-4">Cela dépend de l’organisme, de ses activités et du don. L’intérêt général suppose notamment une gestion désintéressée, une activité non lucrative et des bénéficiaires qui ne se limitent pas à un cercle restreint. Le financement d’une fête privée ne suffit pas. En cas de doute, l’organisme peut interroger l’administration par un rescrit mécénat.</p>
          <div className="apple-link mt-3 flex flex-wrap gap-5 underline">
            <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F426">Conditions du don</a>
            <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F34246">Rescrit mécénat</a>
          </div>
        </details>
      </section>
    </EditorialPageShell>
  );
}
