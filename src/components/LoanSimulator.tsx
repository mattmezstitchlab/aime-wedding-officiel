import { useLaunch } from '../contexts/LaunchContext';
import { eventFunding } from '../lib/cockpitConfig.js';
import React, { useMemo, useState } from 'react';
import { Calculator, ChevronDown, ChevronUp, Download, Info, Save, Trash2,  } from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { buildAmortization, computeLoan, downloadCsv, eur } from '../lib/format';
import { FieldError, fieldClass, labelClass } from './ui/Modal';
import type { LoanScenario } from '../types';

export function LoanSimulator({ compact = false }: { compact?: boolean }) {
  const { workspace, budgetItems, loanScenarios, saveLoanScenario, deleteLoanScenario, reportContext } = useWorkspace();

  const { cockpit } = useLaunch();
  const budgetTotal = Number(workspace?.budget_total || 0);
  const paidTotal = budgetItems.reduce((sum,b)=>sum+Number(b.paid||0),0);
  const [principal, setPrincipal] = useState<number>(10000);
  const [baseGuests,setBaseGuests] = useState(0);
  const [guests,setGuests] = useState(0);
  const [guestCost,setGuestCost] = useState(cockpit.finance.guestCost);
  const [reserve,setReserve] = useState(cockpit.finance.reserve);
  const [paid,setPaid] = useState(0);
  const [downPayment, setDownPayment] = useState<number>(0);
  const [received,setReceived] = useState(0);
  const [duration, setDuration] = useState<number>(cockpit.finance.duration);
  const [rate, setRate] = useState<number>(cockpit.finance.annualRate);
  const [deferral, setDeferral] = useState<number>(0);
  const [insurance, setInsurance] = useState<number>(cockpit.finance.insurance);
  const [income, setIncome] = useState<number>(0);
  const [scenarioName, setScenarioName] = useState('');
  const [showTable, setShowTable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const funding = eventFunding({base:principal,baselineGuests:baseGuests,guests,guestCost,reserve,paid,funds:downPayment+received});
  const effectivePrincipal = funding.loan;
  const effectiveInsurance = effectivePrincipal > 0 ? insurance : 0;
  // Deferral increases capitalized interest proportionally during deferral months.
  const effectiveDeferral = Math.min(24, Math.max(0, deferral));
  const loan = useMemo(
    () => computeLoan({ principal: effectivePrincipal, annualRate: rate, durationMonths: duration, insuranceMonthly: effectiveInsurance, deferralMonths: effectiveDeferral }),
    [effectivePrincipal, rate, duration, effectiveInsurance, effectiveDeferral]
  );
  const capitalizedPrincipal = loan.capitalizedPrincipal;
  const debtRatio = income > 0 ? (loan.monthlyPayment / income) * 100 : 0;
  const principalShare = loan.totalPaid > 0 ? (effectivePrincipal / loan.totalPaid) * 100 : 100;
  const schedule = useMemo(
    () => buildAmortization({ principal: effectivePrincipal, annualRate: rate, durationMonths: duration, insuranceMonthly: effectiveInsurance, deferralMonths: effectiveDeferral }),
    [effectivePrincipal, rate, duration, effectiveInsurance, effectiveDeferral]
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
        down_payment: downPayment+received,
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
    setBaseGuests(0);setGuests(0);setGuestCost(0);setReserve(0);setPaid(0);
    setDownPayment(Number(s.down_payment || 0)); setReceived(0);
    setDuration(Number(s.duration_months));
    setRate(Number(s.annual_rate));
    setDeferral(Number(s.deferral_months || 0));
    setInsurance(Number(s.insurance_monthly || 0));
    setIncome(Number(s.monthly_income || 0));
    reportContext(`Scénario « ${s.name} »`, 'loan-scenario', `${eur(Number(s.monthly_payment))}/mois`, 'budget');
  };

  return (
    <div data-app-context="budget" className="aime-setting rounded-[28px] border border-black/[0.06] bg-[#f5f5f7] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-3 py-1 text-[12px] font-semibold text-[#6e6e73]">
            <Calculator size={14} /> Simulation de financement
          </div>
          <h3 className="sf-title mt-3 text-[24px] text-[#1d1d1f] sm:text-[28px]">Quel montant reste à financer ?</h3>
          <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-[#6e6e73]">
            Ajustez votre projet et comparez les mensualités. Les hypothèses restent modifiables.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPrincipal(budgetTotal); setPaid(paidTotal);
            setBaseGuests(workspace?.headcount || 0); setGuests(workspace?.headcount || 0);
            setGuestCost(cockpit.finance.guestCost); setReserve(cockpit.finance.reserve);
            setDownPayment(0);setReceived(0);
          }}
          className="rounded-full bg-[#f5f5f7] px-4 py-2 text-[13px] font-medium text-[#0071e3] transition hover:bg-[#e8e8ed]"
          data-aime-label="Importer le budget du projet"
        >
          Importer le budget du projet
        </button>
      </div>

      <button type="button" className="mt-4 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#0064C8]" onClick={()=>{setDuration(cockpit.finance.duration);setRate(cockpit.finance.annualRate);setInsurance(cockpit.finance.insurance);setGuestCost(cockpit.finance.guestCost);setReserve(cockpit.finance.reserve);}}>Appliquer les hypothèses de référence</button>
      <div className={`mt-6 grid gap-7 ${compact ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Controls */}
        <div className="aime-finance-controls space-y-3 lg:col-span-7">
          <div className="aime-setting rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
            <h4 className="font-semibold">Effectif et coût associé</h4>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {([{label:'Invités du budget initial',value:baseGuests,set:setBaseGuests,max:10000},{label:'Invités simulés',value:guests,set:setGuests,max:10000},{label:'Coût variable par invité (€)',value:guestCost,set:setGuestCost,max:2000},{label:'Réserve imprévus (%)',value:reserve,set:setReserve,max:30}] as const).map(f=><label key={f.label} className="text-sm font-medium">{f.label}<input className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" type="number" min={0} max={f.max} value={f.value} onChange={e=>f.set(Math.min(f.max,Math.max(0,Number(e.target.value))))}/></label>)}
            </div><p className="mt-3 text-xs text-[#6e6e73]">Budget initial + variation de l’effectif × coût variable. Aucun don espéré n’est déduit automatiquement.</p>
          </div>
          <div className="aime-setting rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
            <label className="text-sm font-semibold">Dépenses déjà réglées (€)<input type="number" min={0} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" value={paid} onChange={e=>setPaid(Math.max(0,Number(e.target.value)))}/></label>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor={`loan-principal-${compact ? 'c' : 'f'}`} className={labelClass}>Budget total initial</label>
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
              aria-label="Budget total initial en euros"
              min={0}
              max={Math.max(80000, principal + 5000)}
              step={500}
              value={Math.min(principal, Math.max(80000, principal + 5000))}
              onChange={(e) => setPrincipal(Number(e.target.value))}
              className="w-full accent-[#0071e3]"
            />
          </div>

          <div className="aime-setting rounded-2xl bg-white p-4 ring-1 ring-black/[.06]"><label className="text-sm font-semibold">Contributions des invités déjà reçues (€)<input type="number" min={0} value={received} onChange={e=>setReceived(Math.max(0,Number(e.target.value)))} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"/></label><p className="mt-2 text-xs text-[#6e6e73]">Ne comptez que les sommes réellement reçues, non déjà incluses dans vos fonds personnels.</p></div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="loan-apport" className={labelClass}>Fonds personnels disponibles</label>
                <span className="text-[13px] font-semibold text-[#0071e3]">{eur(downPayment)}</span>
              </div>
              <input
                id="loan-apport"
                type="range"
                min={0}
                max={Math.max(1000, funding.remaining, downPayment)}
                step={250}
                value={downPayment}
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
                min={0}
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
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[12, 24, 36, 48, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDuration(m)}
                  className={`rounded-xl py-2.5 text-[14px] font-semibold transition ${
                    duration === m ? 'bg-[#0064C8] text-white shadow-sm' : 'bg-white text-[#1d1d1f] hover:bg-[#e8e8ed]'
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
                <label htmlFor="loan-rate" className={labelClass}>Taux nominal annuel (hors assurance)</label>
                <span className="text-[13px] font-semibold text-[#0071e3]">{rate.toLocaleString('fr-FR')}%</span>
              </div>
              <input
                id="loan-rate"
                type="range"
                min={0}
                max={20}
                step={0.1}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-[#0071e3]"
              />
            </div>
            <div>
              <label htmlFor="loan-deferral" className={labelClass}>Différé avec intérêts capitalisés</label>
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
              Avec un différé de {deferral} mois, les intérêts de la période ({eur(capitalizedPrincipal - effectivePrincipal)}) s’ajoutent au capital emprunté.
            </p>
          )}
        </div>

        {/* Result card */}
        <div className="flex flex-col justify-between rounded-[24px] bg-[#f5f5f7] p-6 lg:col-span-5">
          <div>
            <p className="text-[13px] font-medium text-[#6e6e73]">Montant simulé : {eur(effectivePrincipal)}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="sf-headline text-[44px] text-[#1d1d1f] sm:text-[54px]" data-testid="monthly-payment">
                {eur(loan.monthlyPayment, loan.monthlyPayment % 1 ? 2 : 0).replace(' ', ' ')}
              </span>
              <span className="text-[17px] font-medium text-[#6e6e73]">/ mois</span>
            </div>
            <p className="mt-1 text-[13px] text-[#6e6e73]">pendant {duration} mois après {deferral} mois de différé</p>

            <div className="mt-5 space-y-2 border-t border-black/10 pt-4 text-sm">
              <div className="flex justify-between"><span>Budget ajusté</span><strong>{eur(funding.estimate)}</strong></div>
              <div className="flex justify-between"><span>Réserve</span><strong>{eur(funding.contingency)}</strong></div>
              <div className="flex justify-between"><span>Déjà réglé</span><strong>{eur(paid)}</strong></div>
              <div className="flex justify-between"><span>Fonds disponibles (dont dons reçus)</span><strong>{eur(downPayment+received)}</strong></div>
              {income>0&&<p className="pt-2 text-xs text-[#6e6e73]">Mensualité / revenu déclaré : {debtRatio.toFixed(1)} %. Hors autres charges, ne préjuge pas d’une capacité de remboursement.</p>}
            </div>
            {/* Stacked bar */}
            <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-[#dcc6f2]">
              <div className="h-full bg-[#0071e3] transition-all" style={{ width: `${principalShare}%` }} />
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <span className="flex items-center gap-1.5 text-[#6e6e73]"><span className="h-2 w-2 rounded-full bg-[#0071e3]" /> Capital</span>
                <p className="mt-0.5 font-semibold text-[#1d1d1f]">{eur(effectivePrincipal)}</p>
              </div>
              <div>
                <span className="flex items-center gap-1.5 text-[#6e6e73]"><span className="h-2 w-2 rounded-full bg-[#a989d8]" /> Intérêts & assurance</span>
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
