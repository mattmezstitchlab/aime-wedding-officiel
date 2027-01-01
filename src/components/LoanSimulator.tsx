import React, { useMemo, useState } from 'react';
import { Calculator, ChevronDown, ChevronUp, Download, Info, Save, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { buildAmortization, computeLoan, downloadCsv, eur } from '../lib/format';
import { FieldError, fieldClass, labelClass } from './ui/Modal';
import type { LoanScenario } from '../types';

export function LoanSimulator({ compact = false }: { compact?: boolean }) {
  const { workspace, budgetItems, loanScenarios, saveLoanScenario, deleteLoanScenario, reportContext } = useWorkspace();

  const budgetTotal = Number(workspace?.budget_total || 0);
  const committed = budgetItems.reduce((s, b) => s + Number(b.committed || 0), 0);
  const autoGap = Math.max(2000, Math.round(Math.max(budgetTotal - committed, budgetTotal * 0.45) / 500) * 500);

  const [principal, setPrincipal] = useState<number>(autoGap > 0 ? autoGap : 10000);
  const [downPayment, setDownPayment] = useState<number>(0);
  const [duration, setDuration] = useState<number>(24);
  const [rate, setRate] = useState<number>(5.4);
  const [deferral, setDeferral] = useState<number>(0);
  const [insurance, setInsurance] = useState<number>(18);
  const [income, setIncome] = useState<number>(4200);
  const [scenarioName, setScenarioName] = useState('');
  const [showTable, setShowTable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const financedAmount = Math.max(0, principal - downPayment);
  const effectivePrincipal = Math.max(0, financedAmount);
  // Deferral increases capitalized interest proportionally during deferral months.
  const effectiveDeferral = Math.min(24, Math.max(0, deferral));
  const loan = useMemo(
    () => computeLoan({ principal: effectivePrincipal, annualRate: rate, durationMonths: duration, insuranceMonthly: insurance, deferralMonths: effectiveDeferral }),
    [effectivePrincipal, rate, duration, insurance, effectiveDeferral]
  );
  const capitalizedPrincipal = loan.capitalizedPrincipal;
  const debtRatio = income > 0 ? (loan.monthlyPayment / income) * 100 : 0;
  const principalShare = loan.totalPaid > 0 ? (capitalizedPrincipal / loan.totalPaid) * 100 : 100;
  const schedule = useMemo(
    () => buildAmortization({ principal: effectivePrincipal, annualRate: rate, durationMonths: duration, insuranceMonthly: insurance, deferralMonths: effectiveDeferral }),
    [effectivePrincipal, rate, duration, insurance, effectiveDeferral]
  );

  const save = async () => {
    setError(null);
    if (effectivePrincipal <= 0) {
      setError('Le montant à financer doit être supérieur à zéro. Réduisez l’apport personnel.');
      return;
    }
    setSaving(true);
    try {
      await saveLoanScenario({
        name: scenarioName.trim() || `Prêt ${duration} mois · ${rate.toLocaleString('fr-FR')} %`,
        principal: effectivePrincipal,
        down_payment: downPayment,
        annual_rate: rate,
        duration_months: duration,
        deferral_months: effectiveDeferral,
        monthly_income: income,
        insurance_monthly: insurance,
        monthly_payment: loan.monthlyPayment,
        total_interest: loan.totalInterest,
        total_cost: loan.totalCost,
      });
      setScenarioName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  const applyScenario = (s: LoanScenario) => {
    setPrincipal(Number(s.principal) + Number(s.down_payment || 0));
    setDownPayment(Number(s.down_payment || 0));
    setDuration(Number(s.duration_months));
    setRate(Number(s.annual_rate));
    setDeferral(Number(s.deferral_months || 0));
    setInsurance(Number(s.insurance_monthly || 0));
    if (s.monthly_income) setIncome(Number(s.monthly_income));
    reportContext(`Scénario « ${s.name} »`, 'loan-scenario', `${eur(Number(s.monthly_payment))}/mois`, 'budget');
  };

  const presets = [
    { label: 'Prêt conso · 24 mois', r: 5.4, m: 24 },
    { label: 'Prêt projet · 36 mois', r: 4.9, m: 36 },
    { label: 'Durée courte · 12 mois', r: 4.4, m: 12 },
    { label: 'Mensualité douce · 48 mois', r: 6.2, m: 48 },
  ];

  return (
    <div data-app-context="budget" className="rounded-[28px] border border-black/[0.06] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-3 py-1 text-[12px] font-semibold text-[#6e6e73]">
            <Calculator size={14} /> Simulation de financement
          </div>
          <h3 className="sf-title mt-3 text-[24px] text-[#1d1d1f] sm:text-[28px]">Jusqu’au crédit. En toute clarté.</h3>
          <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-[#6e6e73]">
            Simulez le reste à financer, l’apport, la durée et le TAEG. Les scénarios sont enregistrés et comparables.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPrincipal(Math.max(0, Math.round((budgetTotal || 28000) - committed)));
            setDownPayment(0);
          }}
          className="rounded-full bg-[#f5f5f7] px-4 py-2 text-[13px] font-medium text-[#0071e3] transition hover:bg-[#e8e8ed]"
          data-aime-label="Préremplir avec l’écart de budget"
        >
          Préremplir avec le reste à financer
        </button>
      </div>

      {/* Presets */}
      <div className="mt-5 flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setRate(p.r);
              setDuration(p.m);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition ${
              rate === p.r && duration === p.m
                ? 'border-[#0071e3] bg-[#0071e3]/8 text-[#0071e3]'
                : 'border-black/10 bg-white text-[#1d1d1f] hover:bg-[#f5f5f7]'
            }`}
            data-aime-label={`Préréglage ${p.label}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className={`mt-6 grid gap-7 ${compact ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Controls */}
        <div className="space-y-5 lg:col-span-7">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor={`loan-principal-${compact ? 'c' : 'f'}`} className={labelClass}>Coût total du projet</label>
              <div className="flex items-center gap-1">
                <input
                  id={`loan-principal-${compact ? 'c' : 'f'}`}
                  type="number"
                  min={0}
                  step={100}
                  value={principal}
                  onChange={(e) => setPrincipal(Math.max(0, Number(e.target.value)))}
                  className="w-28 rounded-lg border border-[#d2d2d7] px-2.5 py-1 text-right text-[14px] font-semibold"
                />
                <span className="text-[13px] text-[#6e6e73]">€</span>
              </div>
            </div>
            <input
              type="range"
              aria-label="Coût total du projet en euros"
              min={1000}
              max={Math.max(80000, principal + 5000)}
              step={500}
              value={Math.min(principal, Math.max(80000, principal + 5000))}
              onChange={(e) => setPrincipal(Number(e.target.value))}
              className="w-full accent-[#0071e3]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="loan-apport" className={labelClass}>Apport personnel</label>
                <span className="text-[13px] font-semibold text-[#0071e3]">{eur(downPayment)}</span>
              </div>
              <input
                id="loan-apport"
                type="range"
                min={0}
                max={Math.max(1000, principal)}
                step={250}
                value={Math.min(downPayment, principal)}
                onChange={(e) => setDownPayment(Number(e.target.value))}
                className="w-full accent-[#0071e3]"
              />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="loan-income" className={labelClass}>Revenu net mensuel du foyer</label>
                <span className="text-[13px] font-semibold text-[#1d1d1f]">{eur(income)}</span>
              </div>
              <input
                id="loan-income"
                type="range"
                min={800}
                max={20000}
                step={100}
                value={income}
                onChange={(e) => setIncome(Number(e.target.value))}
                className="w-full accent-[#0071e3]"
              />
            </div>
          </div>

          <div>
            <p className={labelClass}>Durée de remboursement</p>
            <div className="grid grid-cols-5 gap-2">
              {[12, 24, 36, 48, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDuration(m)}
                  className={`rounded-xl py-2.5 text-[14px] font-semibold transition ${
                    duration === m ? 'bg-[#1d1d1f] text-white shadow-sm' : 'bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]'
                  }`}
                  data-aime-label={`Durée ${m} mois`}
                >
                  {m} <span className="text-[11px] font-normal opacity-75">mois</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="loan-rate" className={labelClass}>TAEG annuel</label>
                <span className="text-[13px] font-semibold text-[#0071e3]">{rate.toLocaleString('fr-FR')}%</span>
              </div>
              <input
                id="loan-rate"
                type="range"
                min={0}
                max={15}
                step={0.1}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-[#0071e3]"
              />
            </div>
            <div>
              <label htmlFor="loan-deferral" className={labelClass}>Différé partiel</label>
              <select
                id="loan-deferral"
                value={deferral}
                onChange={(e) => setDeferral(Number(e.target.value))}
                className={fieldClass}
              >
                <option value={0}>Aucun différé</option>
                <option value={1}>1 mois</option>
                <option value={3}>3 mois</option>
                <option value={6}>6 mois</option>
              </select>
            </div>
            <div>
              <label htmlFor="loan-insurance" className={labelClass}>Assurance / mois</label>
              <div className="relative">
                <input
                  id="loan-insurance"
                  type="number"
                  min={0}
                  max={200}
                  step={1}
                  value={insurance}
                  onChange={(e) => setInsurance(Math.max(0, Number(e.target.value)))}
                  className={`${fieldClass} pr-8`}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-[#6e6e73]">€</span>
              </div>
            </div>
          </div>

          {deferral > 0 && (
            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-900">
              Avec un différé partiel de {deferral} mois, les intérêts de la période ({eur(capitalizedPrincipal - effectivePrincipal)}) s’ajoutent au capital emprunté.
            </p>
          )}
        </div>

        {/* Result card */}
        <div className="flex flex-col justify-between rounded-[24px] bg-[#f5f5f7] p-6 lg:col-span-5">
          <div>
            <p className="text-[13px] font-medium text-[#6e6e73]">Montant emprunté : {eur(effectivePrincipal)}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="sf-headline text-[44px] text-[#1d1d1f] sm:text-[54px]" data-testid="monthly-payment">
                {eur(loan.monthlyPayment, loan.monthlyPayment % 1 ? 2 : 0).replace(' ', ' ')}
              </span>
              <span className="text-[17px] font-medium text-[#6e6e73]">/ mois</span>
            </div>
            <p className="mt-1 text-[13px] text-[#6e6e73]">pendant {duration} mois après {deferral} mois de différé</p>

            {/* Ratio gauge */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#1d1d1f]">Part dans le revenu mensuel</span>
                <span className={`font-semibold ${debtRatio > 33 ? 'text-red-600' : debtRatio > 25 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {debtRatio.toFixed(1).replace('.', ',')} %
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e3e3e8]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${debtRatio > 33 ? 'bg-red-500' : debtRatio > 25 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, (debtRatio / 50) * 100)}%` }}
                />
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#6e6e73]">
                {debtRatio > 33 ? (
                  <><AlertTriangle size={13} className="shrink-0 text-red-600" /> Au-delà du seuil de prudence usuel de 33 %.</>
                ) : (
                  <><CheckCircle2 size={13} className="shrink-0 text-emerald-600" /> Seuil indicatif de prudence : 33 % du revenu.</>
                )}
              </p>
            </div>

            {/* Stacked bar */}
            <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-amber-200/70">
              <div className="h-full bg-[#0071e3] transition-all" style={{ width: `${principalShare}%` }} />
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <span className="flex items-center gap-1.5 text-[#6e6e73]"><span className="h-2 w-2 rounded-full bg-[#0071e3]" /> Capital</span>
                <p className="mt-0.5 font-semibold text-[#1d1d1f]">{eur(capitalizedPrincipal)}</p>
              </div>
              <div>
                <span className="flex items-center gap-1.5 text-[#6e6e73]"><span className="h-2 w-2 rounded-full bg-amber-300" /> Intérêts & assurance</span>
                <p className="mt-0.5 font-semibold text-[#1d1d1f]">{eur(loan.totalCost)}</p>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-2 border-t border-black/8 pt-4">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#6e6e73]">Total à rembourser</span>
              <span className="font-semibold text-[#1d1d1f]">{eur(loan.totalPaid, 2)}</span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#6e6e73]">Coût du crédit</span>
              <span className="font-semibold text-[#1d1d1f]">{eur(loan.totalCost, 2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Save scenario */}
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <input
          type="text"
          value={scenarioName}
          onChange={(e) => setScenarioName(e.target.value)}
          placeholder="Nom du scénario (ex. Avec apport famille)"
          aria-label="Nom du scénario de financement"
          className={`${fieldClass} sm:flex-1`}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="apple-pill inline-flex items-center justify-center gap-2 px-5 py-2.5 text-[14px] disabled:opacity-50"
            data-aime-label="Enregistrer ce scénario de financement"
          >
            <Save size={15} /> {saving ? 'Enregistrement…' : 'Enregistrer le scénario'}
          </button>
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
            data-aime-label="Tableau d’amortissement"
          >
            {showTable ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            Amortissement
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'tableau-amortissement-aime.csv',
                ['Mois', 'Mensualité (EUR)', 'Intérêts (EUR)', 'Capital remboursé (EUR)', 'Assurance (EUR)', 'Capital restant dû (EUR)'],
                schedule.map((r) => [r.month, r.payment.toFixed(2), r.interest.toFixed(2), r.principalPaid.toFixed(2), r.insurance.toFixed(2), r.remaining.toFixed(2)])
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
            data-aime-label="Exporter le tableau d’amortissement en CSV"
          >
            <Download size={15} /> CSV
          </button>
        </div>
      </div>

      <FieldError message={error} />

      {showTable && (
        <div className="mt-5 max-h-64 overflow-auto rounded-2xl border border-black/8">
          <table className="w-full text-left text-[12px]">
            <thead className="sticky top-0 bg-[#f5f5f7] text-[#6e6e73]">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Mois</th>
                <th className="px-3 py-2.5 font-semibold">Mensualité</th>
                <th className="px-3 py-2.5 font-semibold">Intérêts</th>
                <th className="px-3 py-2.5 font-semibold">Capital</th>
                <th className="px-3 py-2.5 font-semibold">Reste dû</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {schedule.map((r) => (
                <tr key={r.month} className="hover:bg-[#fafafc]">
                  <td className="px-3 py-2 font-medium">{r.month}</td>
                  <td className="px-3 py-2">{eur(r.payment, 2)}</td>
                  <td className="px-3 py-2 text-amber-700">{eur(r.interest, 2)}</td>
                  <td className="px-3 py-2 text-[#0071e3]">{eur(r.principalPaid, 2)}</td>
                  <td className="px-3 py-2 text-[#6e6e73]">{eur(r.remaining, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Saved scenarios comparison */}
      {loanScenarios.length > 0 && (
        <div className="mt-7">
          <div className="flex items-center justify-between">
            <h4 className="text-[14px] font-semibold text-[#1d1d1f]">Scénarios enregistrés ({loanScenarios.length})</h4>
            <span className="text-[12px] text-[#6e6e73]">Cliquez pour comparer</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {loanScenarios.slice(0, 6).map((s) => (
              <div
                key={s.id}
                className="group rounded-2xl border border-black/8 bg-white p-4 transition hover:border-[#0071e3]/40 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => applyScenario(s)}
                    className="text-left"
                    data-aime-label={`Charger ${s.name}`}
                  >
                    <p className="line-clamp-1 text-[13px] font-semibold text-[#1d1d1f]">{s.name}</p>
                    <p className="mt-1 text-[22px] font-bold tracking-tight text-[#0071e3]">{eur(Number(s.monthly_payment), 2)}<span className="text-[12px] font-normal text-[#6e6e73]"> / mois</span></p>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteLoanScenario(s.id).catch(() => undefined)}
                    className="icon-only rounded-full p-1.5 text-[#6e6e73] opacity-60 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                    aria-label={`Supprimer le scénario ${s.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#6e6e73]">
                  <span>{s.duration_months} mois · {Number(s.annual_rate).toLocaleString('fr-FR')}%</span>
                  <span>Coût {eur(Number(s.total_cost))}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 rounded-2xl bg-[#fafafc] px-4 py-3 text-[11px] leading-relaxed text-[#6e6e73]">
        <Info size={14} className="mt-0.5 shrink-0 text-[#0071e3]" />
        <span>
          Simulation indicative, non contractuelle et sans valeur d’offre de prêt. Les taux sont des exemples modifiables, hors frais de dossier éventuels.
          Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager auprès d’un établissement de crédit agréé.
        </span>
      </p>

    </div>
  );
}
