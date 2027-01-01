import React from 'react';
import { GitBranch, Hammer, Lightbulb, RefreshCw, Users } from 'lucide-react';
import { useLaunch } from '../../contexts/LaunchContext';
import { CATEGORIES, RELEASE_KIND_LABELS } from '../../lib/launchShared.js';
import { formatParisDate } from '../../lib/launchShared.js';
import { shortDate } from '../../lib/format';
import type { PublicRelease } from '../../lib/launchShared.js';


function catLabel(v: string) {
  return CATEGORIES.find((c) => c.value === v)?.label || v;
}

function ReleaseCard({ item }: { item: PublicRelease }) {
  const inDev = item.status === 'in-development' || item.kind === 'in-development';
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${inDev ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
          {inDev ? 'En développement · non disponible' : item.status === 'shipped' ? 'Amélioration livrée' : 'Disponible'}
        </span>
        {item.version && <span className="text-[11px] font-mono text-[#6e6e73]">{item.version}</span>}
      </div>
      <h4 className="mt-2.5 text-[15px] font-semibold text-[#1d1d1f]">{item.title}</h4>
      <p className="mt-1 text-[12.5px] leading-relaxed text-[#6e6e73]">{item.summary}</p>
    </div>
  );
}

export function PhaseTwoCommunity() {
  const { launch, refreshLaunch, counterReal } = useLaunch();

  // Avant l’ouverture (et hors aperçu admin Phase 2) : simple bandeau annonçant la fenêtre automatique.
  if (!launch.phase2WindowOpen && !launch.phase2ArchiveMode) {
    return (
      <section className="bg-white pb-8">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <div className="rounded-[28px] border border-black/[0.06] bg-[#f5f5f7] px-6 py-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#0071e3]">Phase 2 · du 1er au 17 janvier 2027 à 23h59, heure de Paris</p>
            <p className="sf-title mt-2 text-[22px] text-[#1d1d1f]">« Construisons la suite ensemble » apparaîtra automatiquement pendant la phase 2.</p>
            <p className="mt-2 text-[14px] text-[#6e6e73]">Suggestions modérées, améliorations réalisées, journal public et compteur réel — vos contributions restent conservées à chaque phase.</p>
          </div>
        </div>
      </section>
    );
  }

  const available = launch.releases.filter((r) => (r.status === 'available' || r.status === 'shipped') && r.kind !== 'in-development' && r.kind !== 'journal' && r.kind !== 'improvement');
  const inDev = launch.releases.filter((r) => r.status === 'in-development' || r.kind === 'in-development');
  const improvements = launch.releases.filter((r) => r.kind === 'improvement' || r.status === 'shipped');
  const journal = launch.releases;
  const suggestions = launch.community.suggestions;

  return (
    <section id="ensemble" className="scroll-mt-0 bg-white py-16 sm:py-24" data-testid="phase-two-section">
      <div className="mx-auto max-w-[1120px] px-6">
        <div className="text-center">
          <p className="text-[18px] font-semibold text-[#0071e3] sm:text-[21px]">
            {launch.phase2WindowOpen ? 'Phase 2 · du 1er au 17 janvier 2027 à 23h59, heure de Paris' : 'Archives publiques de la phase 2 · conservées sans suppression'}
          </p>
          <h2 className="sf-headline mt-3 text-[40px] text-[#1d1d1f] sm:text-[60px]">Construisons la suite ensemble</h2>
          <p className="mx-auto mt-4 max-w-2xl text-[18px] leading-relaxed text-[#6e6e73] sm:text-[20px]">
            Les suggestions publiées après modération, les améliorations réalisées et le journal public des évolutions. Rien n’est inventé : seuls les retours modérés et les avancées validées apparaissent ici.
          </p>
        </div>

        {/* Compteur réel */}
        <div className="mx-auto mt-10 max-w-md rounded-[28px] bg-[#f5f5f7] p-7 text-center" data-testid="real-contribution-counter">
          <Users className="mx-auto text-[#0071e3]" size={26} />
          {counterReal ? (
            <>
              <p className="sf-headline mt-2 text-[52px] text-[#1d1d1f]" data-testid="contribution-count-value">{launch.community.totalContributions}</p>
              <p className="text-[14px] font-medium text-[#6e6e73]">contribution{launch.community.totalContributions > 1 ? 's' : ''} et signalement{launch.community.totalContributions > 1 ? 's' : ''} enregistré{launch.community.totalContributions > 1 ? 's' : ''}</p>
              <p className="mt-1 text-[11px] text-[#86868b]">Compteur réel lu directement dans la base de données</p>
            </>
          ) : (
            <>
              <p className="mt-3 text-[18px] font-semibold text-[#1d1d1f]">Compteur momentanément indisponible</p>
              <p className="mt-1 text-[12.5px] text-[#6e6e73]">Aucun chiffre de substitution n’est affiché tant que la base n’a pas répondu.</p>
            </>
          )}
          <button type="button" onClick={() => void refreshLaunch()} className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0071e3] hover:underline">
            <RefreshCw size={13} /> Actualiser depuis la base
          </button>
        </div>

        {/* Disponibles / En développement / Améliorations */}
        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="rounded-[28px] bg-[#f5f5f7] p-6">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-[#1d1d1f]"><Lightbulb size={18} className="text-emerald-600" /> Fonctionnalités disponibles</p>
            <div className="mt-4 space-y-3">
              {available.map((r) => <ReleaseCard key={r.id} item={r} />)}
              {available.length === 0 && (
                <div className="rounded-2xl bg-white/80 p-4 text-[12.5px] text-[#6e6e73]">Les essais du bureau classique et des simulations locales de démonstration sont accessibles ci-dessus ; les entrées dédiées seront publiées par l’équipe après validation.</div>
              )}
            </div>
          </div>
          <div className="rounded-[28px] bg-[#f5f5f7] p-6">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-[#1d1d1f]"><Hammer size={18} className="text-amber-600" /> En développement</p>
            <p className="mt-1 text-[12px] text-[#6e6e73]">Travaux annoncés, non ouverts au public tant qu’ils ne sont pas validés.</p>
            <div className="mt-4 space-y-3">
              {inDev.map((r) => <ReleaseCard key={r.id} item={r} />)}
              {inDev.length === 0 && <p className="rounded-2xl bg-white/80 p-4 text-[12.5px] text-[#6e6e73]">Aucune fiche « en développement » publiée actuellement.</p>}
            </div>
          </div>
          <div className="rounded-[28px] bg-[#f5f5f7] p-6">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-[#1d1d1f]"><GitBranch size={18} className="text-[#0071e3]" /> Améliorations réalisées</p>
            <div className="mt-4 space-y-3">
              {improvements.map((r) => <ReleaseCard key={r.id} item={r} />)}
              {improvements.length === 0 && <p className="rounded-2xl bg-white/80 p-4 text-[12.5px] text-[#6e6e73]">Aucune amélioration publiée pour l’instant.</p>}
            </div>
          </div>
        </div>

        {/* Suggestions modérées + Journal */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[28px] border border-black/[0.06] bg-white p-6 sm:p-7">
            <h3 className="sf-title text-[24px] text-[#1d1d1f]">Suggestions publiées après modération</h3>
            <div className="mt-5 space-y-3">
              {suggestions.map((s) => (
                <article key={s.id} className="rounded-2xl bg-[#f5f5f7] p-4" data-testid="published-suggestion">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6e6e73]">
                    <span className="font-semibold text-[#0071e3]">{catLabel(s.category)}</span>
                    <span>{shortDate(s.moderated_at || s.created_at)}</span>
                  </div>
                  <h4 className="mt-1.5 text-[15px] font-semibold text-[#1d1d1f]">{s.title}</h4>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[#424245]">{s.public_summary}</p>
                  <p className="mt-2 text-[11.5px] text-[#6e6e73]">— {s.author_label}</p>
                </article>
              ))}
              {suggestions.length === 0 && (
                <div className="rounded-2xl bg-[#f5f5f7] p-6 text-center text-[13.5px] leading-relaxed text-[#6e6e73]">
                  Aucune suggestion publiée pour l’instant. Votre retour passera par la modération privée avant d’apparaître ici, uniquement avec votre consentement.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-[28px] border border-black/[0.06] bg-white p-6 sm:p-7">
            <h3 className="sf-title text-[24px] text-[#1d1d1f]">Journal public des évolutions</h3>
            <div className="mt-5 space-y-4">
              {journal.map((j) => (
                <div key={j.id} className="border-l-2 border-[#0071e3]/30 pl-4">
                  <p className="text-[11.5px] font-medium text-[#6e6e73]">
                    {formatParisDate(j.published_at || '', { withTime: true })} · {RELEASE_KIND_LABELS[j.kind] || j.kind}{j.version ? ` · ${j.version}` : ''}
                  </p>
                  <p className="mt-0.5 text-[14.5px] font-semibold text-[#1d1d1f]">{j.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#6e6e73]">{j.summary}</p>
                </div>
              ))}
              {journal.length === 0 && <p className="text-[13px] text-[#6e6e73]">Aucune entrée publiée dans le journal pour l’instant.</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
