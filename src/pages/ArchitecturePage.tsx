import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Footer } from '../components/landing/Footer';
import { Navbar } from '../components/landing/Navbar';
import { VITRINE_DEFS } from '../lib/universes';
import { cadranHref } from '../lib/safeNext';
import { PageGuide } from '../components/PageGuide';

const LAYERS = [
  ['Authentification', 'Le même compte, par e-mail, pour chaque mariage.'],
  ['Espaces', 'Chaque espace est isolé. Créer un mariage n’ouvre pas les données d’un autre espace.'],
  ['Participants', 'Invités, membres, bénévoles ou collaborateurs : le même carnet, des noms différents.'],
  ['Budget', 'Les postes existent partout. Les indicateurs affichés changent selon l’univers.'],
  ['Mémoire', 'Album et historique de l’espace. Pas une archive publique.'],
  ['Cadran', 'Rosace, 144 graduations, instruments en couronne. Les libellés sont ceux du mariage.'],
];

export function ArchitecturePage() {
  return (
    <div className="min-h-screen bg-white text-[#1d1d1f]">
      <PageGuide label="Architecture AIME" contextKey="page-architecture" detail="Espaces isolés, cadran, budget, mémoire" />
      <Navbar />
      <main className="pt-11">
        <header className="mx-auto max-w-3xl px-6 py-20 sm:py-28">
          <p className="text-[13px] font-semibold uppercase tracking-[.16em] text-[#0064C8]">Architecture</p>
          <h1 className="sf-headline mt-4 text-balance text-5xl sm:text-6xl">Un mariage. Un seul moteur.</h1>
          <p className="mt-6 text-[18px] leading-relaxed text-[#424245]">AIME® est pensé pour le mariage : les mariés, les témoins, les invités et les prestataires règlent les mots, les rôles et les premiers postes. Les données restent séparées par espace.</p>
        </header>
        <div className="mx-auto grid max-w-5xl gap-px overflow-hidden rounded-[28px] bg-black/10 px-0 sm:grid-cols-2">
          {LAYERS.map(([title, text]) => (
            <article key={title} className="bg-white px-8 py-8">
              <h2 className="text-[22px] font-semibold">{title}</h2>
              <p className="mt-2 leading-relaxed text-[#515159]">{text}</p>
            </article>
          ))}
        </div>
        <nav aria-label="Entrer dans l’espace mariage" className="mx-auto flex max-w-5xl flex-wrap gap-3 px-6 py-12">
          {VITRINE_DEFS.map((item) => (
            <a key={item.id} href={item.href} className="rounded-full bg-[#f5f5f7] px-5 py-3 text-[14px] font-semibold">{item.label} · {item.verb}</a>
          ))}
          <a href={cadranHref()} className="apple-pill px-5 py-3 text-[14px]">Mon cadran</a>
        </nav>
        <p className="mx-auto max-w-3xl px-6 pb-16 text-[14px] leading-relaxed text-[#6e6e73]">Les instruments encore locaux du cadran — cagnotte, séquences, messages, sécurité — restent signalés comme tels. Ils ne deviennent pas magiquement opérationnels parce que l’univers change de nom.</p>
        <div className="mx-auto max-w-5xl px-6 pb-16">
          <a href="/" className="apple-link inline-flex items-center gap-2"><ArrowLeft size={16} aria-hidden="true" /> LE MONDE AIME</a>
        </div>
      </main>
      <Footer />
    </div>
  );
}
