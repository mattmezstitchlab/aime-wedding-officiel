import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Link2, Loader2, RefreshCw, Zap } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { dateOffset, daysUntil, eur, frDate, timeAgo } from '../../lib/format';
import { FieldError, fieldClass, labelClass } from '../ui/Modal';
import { getVariableBudgetImpact } from '../../lib/projectFinance.js';

export function CausalityApp({ compact = false }: { compact?: boolean }) {
  const { workspace, budgetItems, events, updateWorkspace, refresh, lastPropagation, reportContext, mode } = useWorkspace();
  const [draft, setDraft] = useState({
    name: '', event_date: '', location: '', headcount: '120', budget_total: '28000',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [propagatedFlash, setPropagatedFlash] = useState(false);

  useEffect(() => {
    if (!workspace) return;
    setDraft({
      name: workspace.name,
      event_date: workspace.event_date,
      location: workspace.location,
      headcount: String(workspace.headcount),
      budget_total: String(workspace.budget_total),
    });
    setError(null);
  }, [workspace?.slug, workspace?.updated_at]);

  const changes = useMemo(() => {
    if (!workspace) return [] as string[];
    const list: string[] = [];
    if (draft.name !== workspace.name) list.push('name');
    if (draft.event_date !== workspace.event_date) list.push('event_date');
    if (draft.location !== workspace.location) list.push('location');
    if (Number(draft.headcount) !== Number(workspace.headcount)) list.push('headcount');
    if (Number(draft.budget_total) !== Number(workspace.budget_total)) list.push('budget_total');
    return list;
  }, [draft, workspace]);

  const targetHc = Math.max(1, Math.round(Number(draft.headcount || 1)));
  // Une seule règle de propagation pour l’aperçu, la démo et le serveur.
  const budgetImpact = useMemo(
    () => getVariableBudgetImpact(budgetItems, workspace?.headcount || 1, targetHc),
    [budgetItems, workspace?.headcount, targetHc]
  );
  const recalcLines = budgetImpact.rows;
  const plannedAfter = budgetImpact.plannedAfter;
  const budgetDelta = budgetImpact.delta;

  const destinations = [
    {
      id: 'website', name: mode === 'wedding' ? 'Site public & RSVP' : 'Page publique',
      value: `${frDate(draft.event_date, { day: 'numeric', month: 'long' })} · ${draft.location || '—'}`,
      impacted: changes.includes('event_date') || changes.includes('location') || changes.includes('name'),
      color: '#0071e3',
    },
    {
      id: 'vendors', name: mode === 'wedding' ? 'Briefs prestataires' : 'Briefs partenaires',
      value: `${draft.headcount || 0} personnes · ${draft.location || 'lieu à définir'}`,
      impacted: changes.includes('headcount') || changes.includes('location') || changes.includes('event_date'),
      color: '#7c3aed',
    },
    {
      id: 'budget', name: 'Budget restauration',
      value: `${eur(plannedAfter)} au total (écart ${budgetDelta >= 0 ? '+' : ''}${eur(budgetDelta)} sur ${recalcLines.length} poste${recalcLines.length > 1 ? 's' : ''} lié${recalcLines.length > 1 ? 's' : ''} à l’effectif)`, 
      impacted: changes.includes('headcount') || changes.includes('budget_total'),
      color: '#10b981',
    },
    {
      id: 'planning', name: 'Rétroplanning J-90 / J-30 / J-7',
      value: draft.event_date ? `${frDate(dateOffset(draft.event_date, -90), { day: '2-digit', month: 'short' })} · ${frDate(dateOffset(draft.event_date, -30), { day: '2-digit', month: 'short' })} · ${frDate(dateOffset(draft.event_date, -7), { day: '2-digit', month: 'short' })}` : '—',
      impacted: changes.includes('event_date'),
      color: '#f97316',
    },
    {
      id: 'contacts', name: mode === 'wedding' ? 'Invitations & plan de table' : 'Inscriptions & places',
      value: `Capacité cible : ${draft.headcount || 0} personnes · « ${draft.name || 'Sans nom'} »`,
      impacted: changes.includes('headcount') || changes.includes('name'),
      color: '#ec4899',
    },
  ];

  const propagate = async () => {
    setError(null);
    if (!draft.name.trim()) return setError('Le nom de l’événement est requis.');
    if (!draft.event_date) return setError('Choisissez une date clé valide.');
    if (!draft.location.trim()) return setError('Indiquez un lieu.');
    const headcount = Number(draft.headcount);
    const budgetTotal = Number(draft.budget_total);
    if (!Number.isFinite(headcount) || headcount < 1 || headcount > 50000) return setError('Le nombre de participants doit être compris entre 1 et 50 000.');
    if (!Number.isFinite(budgetTotal) || budgetTotal < 0) return setError('Le budget global doit être positif ou nul.');
    if (changes.length === 0) {
      setError(null);
      return;
    }
    setSaving(true);
    try {
      // L’effectif et le budget restent les deux seules données sources du
      // projet. Le delta de propagation est ajouté au budget saisi, jamais
      // recalculé par un second moteur dans le simulateur financier.
      const headcountImpact = getVariableBudgetImpact(
        budgetItems,
        workspace?.headcount || 1,
        Math.round(headcount)
      );
      const nextBudgetTotal = Math.max(0, Math.round(budgetTotal + headcountImpact.delta));
      await updateWorkspace(
        {
          name: draft.name.trim(),
          event_date: draft.event_date,
          location: draft.location.trim(),
          headcount: Math.round(headcount),
          budget_total: nextBudgetTotal,
        },
        'Causalité intelligente'
      );
      setPropagatedFlash(true);
      setTimeout(() => setPropagatedFlash(false), 3200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Propagation impossible.');
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (key: string) => {
    reportContext(`Simulation de causalité`, 'causal-preset', key, 'causality');
    if (key === 'guests') {
      setDraft((d) => ({ ...d, headcount: String(Number(d.headcount || workspace?.headcount || 100) + 20) }));
    } else if (key === 'date') {
      const base = draft.event_date || workspace?.event_date;
      if (base) setDraft((d) => ({ ...d, event_date: dateOffset(base, 30) }));
    } else if (key === 'budget') {
      setDraft((d) => ({ ...d, budget_total: String(Number(d.budget_total || 0) + 2500) }));
    } else if (key === 'place') {
      setDraft((d) => ({ ...d, location: mode === 'wedding' ? 'Abbaye de Sénanque, Luberon' : 'Parc des Expositions, Hall 4' }));
    }
  };

  return (
    <div data-app-context="causality" className="space-y-5">
      {/* Preset triggers */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-semibold text-[#6e6e73]">Essayer un changement :</span>
          {[
            ['guests', '+20 participants'],
            ['date', 'Décaler d’un mois'],
            ['budget', 'Budget +2 500 €'],
            ['place', 'Nouveau lieu'],
          ].map(([key, lbl]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className="rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-[#0071e3] ring-1 ring-[#0071e3]/20 transition hover:bg-[#0071e3] hover:text-white"
              data-aime-label={lbl}
            >
              {lbl}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => refresh(true)} className="inline-flex items-center gap-1 text-[12px] text-[#6e6e73] hover:text-[#0071e3]">
          <RefreshCw size={12} /> Actualiser
        </button>
      </div>

      {/* Main propagation canvas */}
      <div className={`grid items-stretch gap-4 ${compact ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Master input */}
        <div className="rounded-[26px] bg-white p-5 shadow-sm ring-2 ring-[#0071e3]/20 lg:col-span-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0071e3]">
              <Link2 size={12} /> Source unique
            </span>
            {changes.length > 0 ? (
              <span className="text-[11px] font-semibold text-amber-600">{changes.length} modif. non propagée(s)</span>
            ) : (
              <span className="text-[11px] font-semibold text-emerald-600">À jour</span>
            )}
          </div>
          <h4 className="sf-title mt-3 text-[21px] text-[#1d1d1f]">Saisissez une seule fois.</h4>
          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="caus-name" className={labelClass}>Nom</label>
              <input id="caus-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={fieldClass} />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="caus-date" className={labelClass}>Date clé</label>
                <input id="caus-date" type="date" value={draft.event_date} onChange={(e) => setDraft({ ...draft, event_date: e.target.value })} className={fieldClass} />
              </div>
              <div>
                <label htmlFor="caus-hc" className={labelClass}>Participants</label>
                <input id="caus-hc" type="number" min={1} value={draft.headcount} onChange={(e) => setDraft({ ...draft, headcount: e.target.value })} className={fieldClass} />
              </div>
            </div>
            <div>
              <label htmlFor="caus-loc" className={labelClass}>Lieu</label>
              <input id="caus-loc" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="caus-bud" className={labelClass}>Budget global de référence (€)</label>
              <input id="caus-bud" type="number" min={0} step={100} value={draft.budget_total} onChange={(e) => setDraft({ ...draft, budget_total: e.target.value })} className={fieldClass} />
              <p className="mt-1 text-[11px] text-[#6e6e73]">Le changement d’effectif recalcule les postes variables et ce budget dans la même propagation.</p>
            </div>
          </div>

          <FieldError message={error} />

          <button
            type="button"
            onClick={propagate}
            disabled={saving || changes.length === 0}
            className={`mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3 text-[14px] font-semibold transition ${
              changes.length === 0
                ? 'cursor-not-allowed bg-[#ececf0] text-[#86868b]'
                : propagatedFlash
                ? 'bg-emerald-500 text-white'
                : 'bg-[#0071e3] text-white shadow-lg shadow-[#0071e3]/25 hover:bg-[#0077ed]'
            }`}
            data-aime-label="Propager maintenant sur tous les outils"
          >
            {saving ? <><Loader2 size={16} className="animate-spin" /> Propagation en cours…</> : propagatedFlash ? <><Check size={16} /> Propagé partout !</> : changes.length > 0 ? <><Zap size={16} /> Propager sur {destinations.filter((d) => d.impacted).length || destinations.length} destinations</> : 'Tout est déjà synchronisé'}
          </button>
        </div>

        {/* Connector visual */}
        <div className="hidden items-center justify-center lg:col-span-1 lg:flex">
          <svg viewBox="0 0 60 320" className="h-full w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
            {[32, 96, 160, 224, 288].map((y, i) => {
              const active = destinations[i]?.impacted || saving || propagatedFlash;
              return (
                <g key={y}>
                  <path d={`M0,160 C30,160 28,${y} 60,${y}`} fill="none" stroke={active ? destinations[i].color : '#d8d8de'} strokeWidth={active ? 3 : 2} />
                  {active && <path d={`M0,160 C30,160 28,${y} 60,${y}`} fill="none" stroke={destinations[i].color} strokeWidth={3} className="flow-line" />}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Destinations */}
        <div className="space-y-3 lg:col-span-7">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6e6e73]">
            <ArrowRight size={14} className="text-[#0071e3]" /> Aperçu en temps réel des destinations {changes.length > 0 && '(prévisualisation avant propagation)'}
          </p>
          {destinations.map((d) => (
            <div
              key={d.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 transition-all duration-300 ${
                d.impacted ? 'ring-2 shadow-md scale-[1.01]' : 'ring-1 ring-black/[0.06]'
              }`}
              style={d.impacted ? { boxShadow: `0 8px 26px ${d.color}20` } : undefined}
              data-aime-label={d.name}
            >
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-full" style={{ background: d.color }} />
                <div>
                  <p className="text-[13.5px] font-semibold text-[#1d1d1f]">{d.name}</p>
                  <p className="text-[12px] text-[#424245]">{d.value}</p>
                </div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${d.impacted ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                {d.impacted ? 'Prêt à propager' : 'Synchronisé'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {lastPropagation && lastPropagation.destinations.length > 0 && (
        <div className="soft-in rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-[12.5px] text-emerald-950">
          <p className="flex items-center gap-2 font-semibold text-emerald-800">
            <Link2 size={15} /> Causalité exécutée : {lastPropagation.count} destinations synchronisées, 0 ressaisie.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {lastPropagation.destinations.map((dest) => (
              <span key={dest} className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">✓ {dest}</span>
            ))}
          </div>
        </div>
      )}

      {/* Propagation journal */}
      <div className="rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06]">
        <div className="flex items-center justify-between">
          <h4 className="text-[14px] font-semibold text-[#1d1d1f]">Journal de causalité en direct</h4>
          <span className="text-[11px] text-[#6e6e73]">Traçabilité complète · {events.length} événements récents</span>
        </div>
        <div className="mt-3 max-h-56 space-y-2 overflow-y-auto os-scroll pr-1">
          {events.map((ev) => (
            <div key={ev.id} className="rounded-xl bg-[#f5f5f7] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[#0071e3]">{ev.source_app}</span>
                <span className="text-[#86868b]">{timeAgo(ev.created_at)}</span>
              </div>
              <p className="mt-1 text-[12.5px] text-[#1d1d1f]">{ev.summary}</p>
              {ev.affected_apps && ev.affected_apps.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {ev.affected_apps.slice(0, 6).map((a) => (
                    <span key={a} className="rounded bg-white px-1.5 py-0.5 text-[10px] text-[#6e6e73]">{a}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
          {events.length === 0 && (
            <p className="py-6 text-center text-[12.5px] text-[#6e6e73]">Aucune propagation enregistrée pour l’instant. Modifiez la date ou l’effectif ci-dessus pour voir le journal s’animer.</p>
          )}
        </div>
        {daysUntil(workspace?.event_date || '') !== null && (
          <p className="mt-3 text-[11px] text-[#6e6e73]">Jour J dans {daysUntil(workspace?.event_date || '')} jours · Toutes les valeurs proviennent de la base de données.</p>
        )}
      </div>
    </div>
  );
}
