import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft } from 'lucide-react';
import { CollectiveCockpit } from '../components/landing/CollectiveCockpit';
import { Footer } from '../components/landing/Footer';
import { Navbar } from '../components/landing/Navbar';
import { useLaunch } from '../contexts/LaunchContext';
import { examples } from '../lib/collective';
import { spaceCreatorHref } from '../lib/safeNext';
import { universeById, type UniverseId } from '../lib/universes';

export function UniversePage({ id }: { id: UniverseId }) {
  const universe = universeById(id);
  const navigate = useNavigate();
  const { cockpit } = useLaunch();
  const [inviteSlug, setInviteSlug] = useState('');
  const example = examples[universe.collective];
  return (
    <div className="aime-home min-h-screen bg-white text-[#1d1d1f]" style={{ '--aime-accent': cockpit.design.accent, '--aime-radius': `${cockpit.design.radius}px` } as React.CSSProperties}>
      <Navbar />
      <main className="pt-11">
        <div className="universe-hero relative isolate flex items-end overflow-hidden bg-[#16191e] text-white sm:items-center" data-testid={`universe-hero-${id}`}>
          <img
            src={universe.image}
            alt={universe.imageAlt}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: universe.focus }}
          />
          <div className="relative mx-auto w-full max-w-[1240px] px-6 pb-12 pt-28 sm:px-10 sm:py-16" style={{ textShadow: '0 2px 18px rgba(0,0,0,0.45), 0 1px 4px rgba(0,0,0,0.45)' }}>
            <p className="text-[13px] font-semibold uppercase tracking-[.16em]">{universe.label} · {universe.verb}</p>
            <h1 className="sf-headline mt-4 max-w-[16ch] text-balance text-[clamp(2.5rem,5.4vw,4.8rem)]">{universe.title}</h1>
            <p className="mt-5 max-w-[34rem] text-pretty text-[17px] leading-relaxed sm:text-[19px]">{universe.promise}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#experience" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-black hover:bg-[#f4f4f6]">
                Voir l’exemple <ArrowDown size={16} aria-hidden="true" />
              </a>
              <a href={spaceCreatorHref(id)} className="inline-flex min-h-12 items-center rounded-full bg-white/15 px-6 text-[15px] font-semibold text-white ring-1 ring-white/50 hover:bg-white/25">
                Créer mon espace
              </a>
            </div>
          </div>
        </div>

        <section className="mx-auto grid max-w-6xl gap-10 px-6 py-16 sm:px-8 lg:grid-cols-[1.1fr_.9fr] lg:py-24">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#0064C8]">Identité</p>
            <h2 className="sf-headline mt-3 text-balance text-4xl sm:text-5xl">{universe.intro}</h2>
          </div>
          <div className="self-end text-[17px] leading-relaxed text-[#424245]">
            <p>Les rôles proposés — {universe.roles.join(', ')} — sont une première configuration. En choisir un décrit votre place. Il ne vous donne aucun droit d’administration et ne modifie aucune invitation déjà envoyée.</p>
            <p className="mt-4">{universe.budgetNote}</p>
          </div>
        </section>

        <section className="bg-[#f5f5f7]" aria-labelledby="functions-title">
          <div className="mx-auto max-w-6xl px-6 py-16 sm:px-8 sm:py-20">
            <h2 id="functions-title" className="sf-headline text-4xl sm:text-5xl">Ce qui est prêt, et ce qui se démontre.</h2>
            <ul className="mt-10 grid gap-4 md:grid-cols-2">
              {universe.functions.map((item) => (
                <li key={item.name} className="rounded-[24px] bg-white p-6">
                  <p className="text-[12px] font-semibold uppercase tracking-[.12em] text-[#0064C8]">
                    {item.status === 'operationnel' ? 'Opérationnel dans l’espace' : 'Démonstration'}
                  </p>
                  <h3 className="mt-2 text-[20px] font-semibold">{item.name}</h3>
                  <p className="mt-2 leading-relaxed text-[#515159]">{item.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div id="experience" className="scroll-mt-11">
          <p className="bg-white px-5 pt-12 text-center text-sm text-[#515159]">
            Démonstration · {example.name} · aucune écriture, aucun droit, aucun envoi.
          </p>
          <CollectiveCockpit universe={universe.collective} onChange={() => undefined} locked />
          <div className="mx-auto max-w-6xl px-6 pb-6">
            <h3 className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#0064C8]">Indicateurs de cet univers</h3>
            <ul className="mt-4 flex flex-wrap gap-2">
              {universe.indicators.map((item) => (
                <li key={item} className="rounded-full bg-[#f5f5f7] px-4 py-2 text-[14px]">{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <section className="mx-auto grid max-w-6xl gap-8 px-6 py-16 sm:px-8 lg:grid-cols-2" aria-labelledby="space-title">
          <div className="rounded-[28px] bg-[#f5f5f7] p-8">
            <h2 id="space-title" className="sf-headline text-3xl sm:text-4xl">Créer l’espace {universe.label.toLowerCase()}.</h2>
            <p className="mt-4 leading-relaxed text-[#424245]">Le profil se crée avec votre e-mail. L’univers est déjà choisi. Vous nommez l’espace, posez les premières informations et indiquez votre place. Le cadran retrouvera cet espace.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={spaceCreatorHref(id)} className="apple-pill inline-flex min-h-12 items-center px-6 text-[15px]">Créer mon espace</a>
              <a href="/espace-personnel" className="inline-flex min-h-12 items-center rounded-full bg-white px-6 text-[15px] font-semibold ring-1 ring-black/10">Se connecter</a>
            </div>
          </div>
          <div className="rounded-[28px] bg-white p-8 ring-1 ring-black/10">
            <h2 className="sf-headline text-3xl">Répondre à une invitation.</h2>
            <p className="mt-4 leading-relaxed text-[#424245]">Le lien public existant ouvre la réponse RSVP des personnes déjà inscrites. Il ne crée pas un nouveau droit et ne remplace pas une invitation déjà envoyée.</p>
            <form
              className="mt-6 flex flex-col gap-3 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                const slug = inviteSlug.trim();
                if (!slug) return;
                navigate(`/?invite=${encodeURIComponent(slug)}`);
              }}
            >
              <label className="sr-only" htmlFor={`invite-${id}`}>Code ou identifiant d’invitation</label>
              <input
                id={`invite-${id}`}
                value={inviteSlug}
                onChange={(event) => setInviteSlug(event.target.value)}
                placeholder="Identifiant reçu"
                className="min-h-12 flex-1 rounded-full bg-[#f5f5f7] px-5 text-[15px] outline-none ring-1 ring-black/10"
              />
              <button type="submit" className="min-h-12 rounded-full bg-[#1d1d1f] px-5 text-[15px] font-semibold text-white">Ouvrir l’invitation</button>
            </form>
          </div>
        </section>

        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 pb-16">
          <a href="/" className="apple-link inline-flex items-center gap-2"><ArrowLeft size={16} aria-hidden="true" /> LE MONDE AIME</a>
          <a href={`/budget?univers=${id}`} className="text-[14px] font-medium underline decoration-black/20 underline-offset-4">Budget contextualisé</a>
          <a href={`/causalite?univers=${id}`} className="text-[14px] font-medium underline decoration-black/20 underline-offset-4">Causalité contextualisée</a>
        </div>
      </main>
      <Footer />
    </div>
  );
}
