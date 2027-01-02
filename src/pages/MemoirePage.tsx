import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Footer } from '../components/landing/Footer';
import { Navbar } from '../components/landing/Navbar';
import { cadranHref } from '../lib/safeNext';
import { PageGuide } from '../components/PageGuide';

export function MemoirePage() {
  return (
    <div className="min-h-screen bg-white text-[#1d1d1f]">
      <PageGuide label="Mémoire" contextKey="page-memoire" detail="L’album appartient à l’espace, ce n’est pas un mur public" appId="album" />
      <Navbar />
      <main className="pt-11">
        <div className="universe-hero relative isolate flex items-end overflow-hidden bg-[#16191e] text-white">
          <img src="/images/ensemble.webp" alt="Plusieurs générations partagent des photographies autour d’une table" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: '59% 40%' }} />
          <div className="relative mx-auto w-full max-w-[1100px] px-6 py-28 sm:px-10">
            <p className="text-[13px] font-semibold uppercase tracking-[.16em]">Mémoire</p>
            <h1 className="sf-headline mt-4 max-w-[14ch] text-5xl sm:text-6xl">Ce qui doit rester, reste dans l’espace.</h1>
            <p className="mt-5 max-w-xl text-[18px] leading-relaxed">Photographies, récits et historique ne sont pas un mur public. Ils appartiennent à l’espace qui les a reçus.</p>
          </div>
        </div>
        <section className="mx-auto grid max-w-5xl gap-6 px-6 py-16 md:grid-cols-3">
          <article className="rounded-[24px] bg-[#f5f5f7] p-6">
            <h2 className="text-[20px] font-semibold">Opérationnel</h2>
            <p className="mt-3 leading-relaxed text-[#424245]">L’album de l’espace personnel, l’historique des modifications et les messages échangés avec AIME dans cet espace.</p>
          </article>
          <article className="rounded-[24px] bg-[#f5f5f7] p-6">
            <h2 className="text-[20px] font-semibold">Illustration</h2>
            <p className="mt-3 leading-relaxed text-[#424245]">Les grandes photos du site public servent le récit. Elles ne sont pas les archives d’une famille réelle.</p>
          </article>
          <article className="rounded-[24px] bg-[#f5f5f7] p-6">
            <h2 className="text-[20px] font-semibold">Pas encore</h2>
            <p className="mt-3 leading-relaxed text-[#424245]">Ni arbre généalogique, ni dépôt notarial, ni export d’archives légales. La transmission commence par l’album et le récit.</p>
          </article>
        </section>
        <div className="mx-auto flex max-w-5xl flex-wrap gap-4 px-6 pb-20">
          <a href="/mariage" className="apple-pill px-5 py-3 text-[15px]">Entrer par le mariage</a>
          <a href={cadranHref()} className="rounded-full bg-[#f5f5f7] px-5 py-3 text-[15px] font-semibold">Ouvrir le cadran</a>
          <a href="/" className="inline-flex items-center gap-2 px-2 text-[15px] text-[#0064C8]"><ArrowLeft size={16} aria-hidden="true" /> Accueil</a>
        </div>
      </main>
      <Footer />
    </div>
  );
}
