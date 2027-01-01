import React, { useState } from 'react';
import { ArrowRight, BriefcaseBusiness, Heart, House, RotateCcw, Users } from 'lucide-react';
import { examples, euros, projectImpact, type Universe } from '../../lib/collective';

const icons = { wedding: Heart, family: House, association: Users, business: BriefcaseBusiness };

export function CollectiveCockpit({ universe, onChange, locked = false }: { universe: Universe; onChange: (value: Universe) => void; locked?: boolean }) {
  const current = examples[universe];
  return (
    <section aria-labelledby="cockpit-title" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="apple-link mb-3 text-sm font-semibold">Démonstration · Données fictives</p>
          <h2 id="cockpit-title" className="sf-headline text-[clamp(2rem,4vw,3.5rem)]">{locked ? current.title : 'Le cockpit collectif'}</h2>
        </div>
        <p className="max-w-sm text-pretty leading-relaxed text-[#515159]">{locked ? 'Changez l’effectif, puis passez d’un rôle à l’autre. Vos essais restent sur cette page.' : 'Choisissez un projet, changez l’effectif, puis passez d’un rôle à l’autre. Vos essais restent sur cette page.'}</p>
      </div>
      {!locked && (
      <div role="group" aria-label="Choisir un collectif" className="mt-9 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {(Object.keys(examples) as Universe[]).map(key => {
          const Icon = icons[key];
          return (
            <button type="button" key={key} aria-pressed={key === universe} onClick={() => onChange(key)}
              className="flex flex-col items-start gap-2 rounded-2xl border border-black/10 p-4 text-left hover:border-current aria-pressed:bg-[#17191d] aria-pressed:text-white lg:flex-row lg:items-center lg:gap-4 lg:px-6">
              <Icon size={24} strokeWidth={1.6} aria-hidden="true" />
              <span><span className="block text-lg font-semibold">{examples[key].name}</span>
                <span className="text-sm opacity-80">{examples[key].verb}</span></span>
            </button>
          );
        })}
      </div>
      )}
      <Scenario key={universe} universe={universe} />
    </section>
  );
}

function Scenario({ universe }: { universe: Universe }) {
  const p = examples[universe];
  const [people, setPeople] = useState<number>(p.people);
  const [unit, setUnit] = useState<number>(p.unit);
  const [role, setRole] = useState(0);
  const { estimate, balance, status, actions } = projectImpact(universe, people, unit);
  const next = (role + 1) % p.roles.length;
  const accent = balance < 0 ? '#a53814' : 'var(--aime-accent)';
  return (
    <div className="aime-setting mt-4 bg-[#f4f6f9] p-5 sm:p-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="sf-title max-w-2xl text-balance text-2xl sm:text-3xl">{p.title}</h3>
        <button type="button" onClick={() => { setPeople(p.people); setUnit(p.unit); setRole(0); }}
          className="inline-flex min-h-11 items-center gap-2 text-sm hover:underline">
          <RotateCcw size={15} aria-hidden="true" /> Réinitialiser
        </button>
      </div>
      <div className="grid items-center gap-5 py-6 md:grid-cols-[1.25fr_1fr] md:gap-14">
        <div className="space-y-4">
          <label className="block">
            <span className="flex items-center justify-between gap-2">Participants <strong className="text-xl">{people}</strong></span>
            <input type="range" min={2} max={p.people * 2} value={people} onChange={e => setPeople(e.target.valueAsNumber)}
              className="h-9 w-full cursor-pointer" aria-label="Participants" />
          </label>
          <label className="block">
            <span className="flex items-center justify-between gap-2">Coût par personne <strong className="text-xl">{euros(unit)}</strong></span>
            <input type="range" min={1} max={p.unit * 2} value={unit} onChange={e => setUnit(e.target.valueAsNumber)}
              className="h-9 w-full cursor-pointer" aria-label="Coût par personne" aria-valuetext={euros(unit)} />
          </label>
          <p className="text-sm text-[#515159]">Frais fixes de {euros(p.fixed)} inclus dans le total.</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-6 rounded-[20px] bg-white p-5 sm:gap-9" aria-live="polite" aria-atomic="true">
          <div className="relative grid h-36 w-36 place-items-center">
            <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="7" aria-hidden="true">
              <circle cx="60" cy="60" r="55" stroke="#edf0f5" />
              <circle cx="60" cy="60" r="55" stroke={accent} strokeLinecap="round" pathLength="100"
                strokeDasharray={Math.min(100, 100 * estimate / p.budget) + ' 100'} />
            </svg>
            <div className="text-center text-sm">Coût total<strong className="sf-title mt-1 block text-2xl">{euros(estimate)}</strong></div>
          </div>
          <div className="text-sm">Budget<strong className="mb-4 block text-xl">{euros(p.budget)}</strong>
            <span style={{ color: accent }}>{status}<strong className="block text-xl">{euros(Math.abs(balance))}</strong></span>
          </div>
        </div>
      </div>
      <div className="border-t border-black/10 pt-6">
        <h4 className="mb-4 text-lg font-semibold">À vous de passer le relais</h4>
        <div role="group" aria-label="Point de vue" className="flex flex-wrap gap-2">
          {p.roles.map((name, i) => <button key={name} type="button" aria-pressed={role === i} onClick={() => setRole(i)}
            className={`min-h-11 rounded-full px-4 text-sm font-medium ${role === i ? 'apple-pill' : 'bg-white hover:underline'}`}>{name}</button>)}
        </div>
        <p aria-live="polite" className="mt-5 max-w-2xl text-pretty text-lg leading-relaxed"><strong>{p.roles[role]} · </strong>{actions[role]}</p>
        <button type="button" className="apple-link mt-3 inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
          onClick={() => setRole(next)}>Voir la suite · {p.roles[next]} <ArrowRight size={17} aria-hidden="true" /></button>
      </div>
    </div>
  );
}
