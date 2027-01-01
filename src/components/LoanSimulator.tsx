import { useLaunch } from '../contexts/LaunchContext';
import { useAuth } from '../contexts/AuthContext';
import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, CheckCircle2, ChevronDown, ChevronUp, Download, Info, Loader2, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { fetchWorkspaceBundle, useWorkspace } from '../contexts/WorkspaceContext';
import { calculateProjectFunding } from '../lib/projectFinance.js';
import { buildAmortization, computeLoan, downloadCsv, eur } from '../lib/format';
import { FieldError, fieldClass, labelClass } from './ui/Modal';
import type { LoanScenario } from '../types';

interface ScenarioBase {
  principal: number;
  baseGuests: number;
  paid: number;
}

interface ValidatedSnapshot {
  headcount: number;
  budget: number;
}

export function LoanSimulator({ compact = false, showWorkflow = false }: { compact?: boolean; showWorkflow?: boolean }) {
  const {
    workspace,
    workspaceSlug,
    budgetItems,
    loanScenarios,
    saveLoanScenario,
    deleteLoanScenario,
    reportContext,
    dataSource,
    updateWorkspace,
    refresh,
  } = useWorkspace();
  const { session } = useAuth();
  const { cockpit } = useLaunch();
  // Le parcours de validation est disponible dans les espaces personnels ;
  // il reste désactivé dans la démonstration publique isolée.
  const workflowEnabled = showWorkflow || dataSource === 'personal';

  // Les valeurs ci-dessous sont les seules données actuelles du projet.
  const actualBudget = Number(workspace?.budget_total || 0);
  const actualGuests = Math.max(1, Math.round(Number(workspace?.headcount || 1)));
  const actualPaid = budgetItems.reduce((sum, item) => sum + Number(item.paid || 0), 0);

  // Un scénario chargé peut devenir une hypothèse de base, mais il n'est
  // jamais présenté comme une donnée validée du projet.
  const [scenarioBase, setScenarioBase] = useState<ScenarioBase | null>(null);
  const [guests, setGuests] = useState(actualGuests);
  const [reserve, setReserve] = useState(cockpit.finance.reserve);
  const [downPayment, setDownPayment] = useState<number>(0);
  const [received, setReceived] = useState(0);
  const [duration, setDuration] = useState<number>(cockpit.finance.duration);
  const [rate, setRate] = useState<number>(cockpit.finance.annualRate);
  const [deferral, setDeferral] = useState<number>(0);
  const [insurance, setInsurance] = useState<number>(cockpit.finance.insurance);
  const [income, setIncome] = useState<number>(0);
  const [scenarioName, setScenarioName] = useState('');
  const [showTable, setShowTable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [validating, setValidating] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [workflowMessage, setWorkflowMessage] = useState<string | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [lastValidated, setLastValidated] = useState<ValidatedSnapshot | null>(null);

  useEffect(() => {
    // Après une validation ou une modification dans Causalité, le simulateur
    // repart des valeurs réellement rechargées depuis le workspace.
    setScenarioBase(null);
    setGuests(actualGuests);
  }, [workspace?.slug, actualBudget, actualGuests, actualPaid]);

  const base: ScenarioBase = scenarioBase || {
    principal: actualBudget,
    baseGuests: actualGuests,
    paid: actualPaid,
  };

  // Le moteur partagé calcule les postes variables, le budget ajusté, la
  // réserve, le reste à financer et le capital. Aucun montant n'est inventé.
  const funding = calculateProjectFunding({
    budgetTotal: base.principal,
    headcount: base.baseGuests,
    targetHeadcount: guests,
    budgetItems,
    paid: base.paid,
    funds: downPayment + received,
    reserveRate: reserve,
  });
  const effectivePrincipal = funding.loan;
  const effectiveInsurance = effectivePrincipal > 0 ? insurance : 0;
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

  const resetToProject = () => {
    setScenarioBase(null);
    setGuests(actualGuests);
    setReserve(cockpit.finance.reserve);
    setDownPayment(0);
    setReceived(0);
    setWorkflowMessage('Hypothèses réinitialisées avec les données actuelles du projet.');
    setWorkflowError(null);
  };

  const save = async () => {
    setError(null);
    setWorkflowError(null);
    if (effectivePrincipal <= 0) {
      setError('Le montant à financer doit être supérieur à zéro. Réduisez les fonds disponibles ou les hypothèses.');
      return;
    }
    setSaving(true);
    try {
      await saveLoanScenario({
        name: scenarioName.trim() || `Simulation ${duration} mois · ${rate.toLocaleString('fr-FR')} %`,
        principal: effectivePrincipal,
        down_payment: downPayment + received,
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
      if (workflowEnabled) {
        setWorkflowMessage(dataSource === 'local-demo'
          ? 'Simulation locale enregistrée en mémoire pour cette session seulement. Aucune écriture dans un projet réel et aucune souscription à un crédit.'
          : 'Simulation financière enregistrée dans votre espace personnel. Cette action ne souscrit aucun crédit et ne transmet aucune demande à un prêteur.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  const applyScenario = (scenario: LoanScenario) => {
    // Reconstituer une hypothèse de base pour retrouver exactement le capital
    // du scénario, sans modifier les données actuelles du workspace.
    setScenarioBase({
      principal: Number(scenario.principal) + Number(scenario.down_payment || 0),
      baseGuests: actualGuests,
      paid: 0,
    });
    setGuests(actualGuests);
    setReserve(0);
    setDownPayment(Number(scenario.down_payment || 0));
    setReceived(0);
    setDuration(Number(scenario.duration_months));
    setRate(Number(scenario.annual_rate));
    setDeferral(Number(scenario.deferral_months || 0));
    setInsurance(Number(scenario.insurance_monthly || 0));
    setIncome(Number(scenario.monthly_income || 0));
    setWorkflowMessage('Scénario chargé comme hypothèse. Les données validées du projet sont inchangées.');
    setWorkflowError(null);
    reportContext(`Scénario « ${scenario.name} »`, 'loan-scenario', `${eur(Number(scenario.monthly_payment))}/mois`, 'budget');
  };

  const canValidatePersonal = dataSource === 'personal' && Boolean(session?.access_token);
  const hasProjectChanges = !scenarioBase && guests !== actualGuests;

  const validateProject = async () => {
    setWorkflowError(null);
    setWorkflowMessage(null);
    if (!canValidatePersonal) {
      setWorkflowError('La validation d’un projet réel exige un espace personnel connecté. La démonstration publique reste locale et isolée.');
      return;
    }
    if (!workspace || !hasProjectChanges) {
      setWorkflowError('Modifiez d’abord l’effectif simulé pour créer un changement de projet à valider.');
      return;
    }
    const nextHeadcount = Math.max(1, Math.round(guests));
    const nextBudget = Math.max(0, Math.round(funding.estimate));
    setValidating(true);
    try {
      // Seuls les champs existants du modèle workspace sont envoyés. Les
      // contrôles d'accès et de rôle restent ceux du serveur.
      await updateWorkspace(
        { headcount: nextHeadcount, budget_total: nextBudget },
        'Validation du budget et du financement'
      );
      await refresh(true);
      setLastValidated({ headcount: nextHeadcount, budget: nextBudget });
      setScenarioBase(null);
      setGuests(nextHeadcount);
      setWorkflowMessage(`Changements validés et enregistrés : ${nextHeadcount} participants, ${eur(nextBudget)}. Vérifiez maintenant la persistance après rechargement et reconnexion.`);
    } catch (err) {
      setWorkflowError(err instanceof Error ? err.message : 'Validation impossible. Aucune donnée validée n’a été confirmée.');
    } finally {
      setValidating(false);
    }
  };

  const verifyPersistence = async () => {
    setVerifying(true);
    setWorkflowError(null);
    setWorkflowMessage(null);
    try {
      const bundle = await fetchWorkspaceBundle(workspaceSlug);
      if (!bundle.workspace) throw new Error('Aucun workspace relu.');
      const persisted = bundle.workspace;
      const matchesValidated = lastValidated
        ? Number(persisted.headcount) === lastValidated.headcount && Number(persisted.budget_total) === lastValidated.budget
        : null;
      if (matchesValidated === false) {
        setWorkflowError('La relecture ne correspond pas au dernier changement validé. Ne la considérez pas comme persistée.');
        return;
      }
      setWorkflowMessage(
        matchesValidated
          ? `Persistance relue avec succès : ${persisted.headcount} participants et ${eur(Number(persisted.budget_total))}. Rechargez la page et reconnectez-vous pour confirmer le parcours complet.`
          : `Valeurs relues depuis le serveur : ${persisted.headcount} participants et ${eur(Number(persisted.budget_total))}. Rechargez la page et reconnectez-vous pour vérifier le parcours complet.`
      );
      await refresh(true);
    } catch (err) {
      setWorkflowError(err instanceof Error ? `Persistance non vérifiée : ${err.message}` : 'Persistance non vérifiée.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div data-app-context="budget" className="aime-setting rounded-[28px] border border-black/[0.06] bg-[#f5f5f7] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#6e6e73]">
            <Calculator size={14} /> Simulation de financement
          </div>
          <h3 className="sf-title mt-3 text-[24px] text-[#1d1d1f] sm:text-[28px]">Quel montant reste à financer ?</h3>
          <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-[#6e6e73]">
            Les données du projet restent distinctes des hypothèses. Comparez les mensualités sans engagement.
          </p>
        </div>
        <button
          type="button"
          onClick={resetToProject}
          className="rounded-full bg-white px-4 py-2 text-[13px] font-medium text-[#0064C8] ring-1 ring-black/[0.06] transition hover:bg-[#e8e8ed]"
          data-aime-label="Repartir des données actuelles du projet"
        >
          Repartir du projet
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="État des données">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6e6e73]">Données actuelles du projet</p>
          <p className="mt-2 text-[18px] font-semibold text-[#1d1d1f]">{eur(actualBudget)} · {actualGuests} participants</p>
          <p className="mt-1 text-[11.5px] text-[#6e6e73]">Déjà réglé : {eur(actualPaid)}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6e6e73]">Hypothèses simulées</p>
          <p className="mt-2 text-[18px] font-semibold text-[#0064C8]">{eur(funding.estimate)} · {guests} participants</p>
          <p className="mt-1 text-[11.5px] text-[#6e6e73]">Réserve : {eur(funding.contingency)}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6e6e73]">Données validées et enregistrées</p>
          <p className="mt-2 text-[15px] font-semibold text-[#1d1d1f]">
            {lastValidated
              ? `${lastValidated.headcount} participants · ${eur(lastValidated.budget)}`
              : workspace && dataSource === 'personal'
              ? `${actualGuests} participants · ${eur(actualBudget)}`
              : 'Aucune validation dans cette session'}
          </p>
          <p className="mt-1 text-[11.5px] text-[#6e6e73]">
            {lastValidated || (workspace && dataSource === 'personal') ? 'Valeurs relues depuis l’espace personnel.' : 'Démonstration fictive locale ; une simulation n’est pas une souscription.'}
          </p>
        </div>
      </div>

      <button type="button" className="mt-4 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#0064C8] ring-1 ring-black/[0.06]" onClick={() => { setDuration(cockpit.finance.duration); setRate(cockpit.finance.annualRate); setInsurance(cockpit.finance.insurance); setReserve(cockpit.finance.reserve); }}>Appliquer les hypothèses de référence</button>

      {workflowEnabled && (
        <section className="mt-6 rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06]" aria-label="Processus de validation du projet" data-testid="project-validation-workflow">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="flex items-center gap-2 text-[16px] font-semibold text-[#1d1d1f]"><ShieldCheck size={18} className="text-[#0064C8]" /> Observer → Modifier → Simuler → Comprendre → Valider → Enregistrer → Vérifier</h4>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#6e6e73]">La validation ne modifie que les champs du modèle existant et reste soumise aux permissions du serveur.</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${canValidatePersonal ? 'bg-emerald-50 text-emerald-700' : 'bg-[#f5f5f7] text-[#6e6e73]'}`}>
              {canValidatePersonal ? 'Espace personnel autorisé' : 'Démonstration locale isolée'}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void validateProject()}
              disabled={validating || !canValidatePersonal || !hasProjectChanges}
              className="apple-pill inline-flex items-center gap-2 px-4 py-2.5 text-[13px] disabled:cursor-not-allowed disabled:opacity-45"
              data-testid="validate-project-changes"
            >
              {validating && <Loader2 size={14} className="animate-spin" />}
              {validating ? 'Validation…' : 'Valider les changements du projet'}
            </button>
            <button
              type="button"
              onClick={() => void verifyPersistence()}
              disabled={verifying}
              className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[13px] font-medium text-[#1d1d1f] ring-1 ring-black/[0.06] disabled:opacity-50"
              data-testid="verify-personal-persistence"
            >
              {verifying && <Loader2 size={14} className="animate-spin" />}
              {verifying ? 'Vérification…' : 'Vérifier la persistance'}
            </button>
          </div>
          {!canValidatePersonal && <p className="mt-3 text-[12px] leading-relaxed text-[#6e6e73]">Connectez-vous depuis /espace-personnel pour valider un projet réel. Dans la démonstration publique, aucune modification n’écrit dans un projet réel.</p>}
          {workflowMessage && <p className="mt-3 flex items-start gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[12.5px] text-emerald-800" role="status" data-testid="validation-status"><CheckCircle2 size={15} className="mt-0.5 shrink-0" />{workflowMessage}</p>}
          {workflowError && <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-900" role="alert">{workflowError}</p>}
        </section>
      )}

      <div className={`mt-6 grid gap-7 ${compact ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1 lg:grid-cols-12'}`}>
        <div className="aime-finance-controls space-y-3 lg:col-span-7">
          <div className="aime-setting rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
            <h4 className="font-semibold">Effectif et coût associé</h4>
            <p className="mt-1 text-[12px] text-[#6e6e73]">Effectif du projet : {actualGuests} participants · budget de référence : {eur(actualBudget)}</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-sm font-medium">Effectif simulé
                <input aria-label="Effectif simulé" className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" type="number" min={1} max={50000} value={guests} onChange={(e) => setGuests(Math.min(50000, Math.max(1, Math.round(Number(e.target.value) || 1))))} />
              </label>
              <label className="text-sm font-medium">Réserve imprévus (%)
                <input aria-label="Réserve imprévus en pourcentage" className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" type="number" min={0} max={30} value={reserve} onChange={(e) => setReserve(Math.min(30, Math.max(0, Number(e.target.value) || 0)))} />
              </label>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#6e6e73]">Le delta utilise les postes réellement liés à l’effectif. Aucun don espéré n’est déduit automatiquement.</p>
            {funding.rows.length > 0 && <p className="mt-2 text-xs text-[#0064C8]">{funding.rows.length} poste(s) variable(s) · écart de dépenses prévisionnelles : {eur(funding.delta)}</p>}
          </div>

          <div className="aime-setting rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
            <p className="text-sm font-semibold">Dépenses déjà réglées</p>
            <p className="mt-1 text-[22px] font-semibold text-[#1d1d1f]">{eur(base.paid)}</p>
            <p className="mt-1 text-xs text-[#6e6e73]">{scenarioBase ? 'Hypothèse de scénario' : 'Somme des postes du projet ; modifiable dans les postes budgétaires.'}</p>
          </div>

          <div className="aime-setting rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
            <p className="text-sm font-semibold">Budget de référence</p>
            <p className="mt-1 text-[22px] font-semibold text-[#1d1d1f]">{eur(base.principal)}</p>
            <p className="mt-1 text-xs text-[#6e6e73]">{scenarioBase ? 'Hypothèse issue d’un scénario enregistré' : 'Source unique : budget du workspace, modifiable dans Causalité.'}</p>
          </div>

          <div className="aime-setting rounded-2xl bg-white p-4 ring-1 ring-black/[.06]"><label className="text-sm font-semibold">Contributions des invités déjà reçues (€)<input aria-label="Contributions des invités déjà reçues" type="number" min={0} value={received} onChange={(e) => setReceived(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" /></label><p className="mt-2 text-xs text-[#6e6e73]">Hypothèse de fonds disponibles : ne comptez que les sommes réellement reçues.</p></div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="loan-apport" className={labelClass}>Fonds personnels disponibles</label>
                <span className="text-[13px] font-semibold text-[#0064C8]">{eur(downPayment)}</span>
              </div>
              <input id="loan-apport" type="range" min={0} max={Math.max(1000, funding.remaining, downPayment)} step={250} value={downPayment} onChange={(e) => setDownPayment(Number(e.target.value))} className="w-full accent-[#0064C8]" />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="loan-income" className={labelClass}>Revenu net mensuel du foyer</label>
                <span className="text-[13px] font-semibold text-[#1d1d1f]">{eur(income)}</span>
              </div>
              <input id="loan-income" type="range" min={0} max={20000} step={100} value={income} onChange={(e) => setIncome(Number(e.target.value))} className="w-full accent-[#0064C8]" />
            </div>
          </div>

          <div>
            <p className={labelClass}>Durée de remboursement</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[12, 24, 36, 48, 60].map((m) => (
                <button key={m} type="button" onClick={() => setDuration(m)} className={`rounded-xl py-2.5 text-[14px] font-semibold transition ${duration === m ? 'bg-[#0064C8] text-white shadow-sm' : 'bg-white text-[#1d1d1f] hover:bg-[#e8e8ed]'}`} data-aime-label={`Durée ${m} mois`}>{m} <span className="text-[11px] font-normal opacity-75">mois</span></button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="loan-rate" className={labelClass}>Taux nominal annuel (hors assurance)</label>
                <span className="text-[13px] font-semibold text-[#0064C8]">{rate.toLocaleString('fr-FR')}%</span>
              </div>
              <input id="loan-rate" type="range" min={0} max={20} step={0.1} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full accent-[#0064C8]" />
            </div>
            <div>
              <label htmlFor="loan-deferral" className={labelClass}>Différé avec intérêts capitalisés</label>
              <select id="loan-deferral" value={deferral} onChange={(e) => setDeferral(Number(e.target.value))} className={fieldClass}>
                <option value={0}>Aucun différé</option><option value={1}>1 mois</option><option value={3}>3 mois</option><option value={6}>6 mois</option>
              </select>
            </div>
            <div>
              <label htmlFor="loan-insurance" className={labelClass}>Assurance / mois</label>
              <div className="relative">
                <input id="loan-insurance" type="number" min={0} max={200} step={1} value={insurance} onChange={(e) => setInsurance(Math.max(0, Number(e.target.value) || 0))} className={`${fieldClass} pr-8`} />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-[#6e6e73]">€</span>
              </div>
            </div>
          </div>

          {deferral > 0 && <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-900">Avec un différé de {deferral} mois, les intérêts de la période ({eur(capitalizedPrincipal - effectivePrincipal)}) s’ajoutent au capital emprunté.</p>}
        </div>

        <div className="flex flex-col justify-between rounded-[24px] bg-white p-6 ring-1 ring-black/[0.06] lg:col-span-5">
          <div>
            <p className="text-[13px] font-medium text-[#6e6e73]">Montant simulé : {eur(effectivePrincipal)}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="sf-headline text-[44px] text-[#1d1d1f] sm:text-[54px]" data-testid="monthly-payment">{eur(loan.monthlyPayment, loan.monthlyPayment % 1 ? 2 : 0).replace(' ', ' ')}</span>
              <span className="text-[17px] font-medium text-[#6e6e73]">/ mois</span>
            </div>
            <p className="mt-1 text-[13px] text-[#6e6e73]">pendant {duration} mois après {deferral} mois de différé</p>
            <div className="mt-5 space-y-2 border-t border-black/10 pt-4 text-sm">
              <div className="flex justify-between"><span>Dépenses prévisionnelles</span><strong>{eur(funding.estimate)}</strong></div>
              <div className="flex justify-between"><span>Réserve pour imprévus</span><strong>{eur(funding.contingency)}</strong></div>
              <div className="flex justify-between"><span>Déjà réglé</span><strong>{eur(base.paid)}</strong></div>
              <div className="flex justify-between"><span>Montant restant à financer</span><strong>{eur(funding.remaining)}</strong></div>
              <div className="flex justify-between"><span>Fonds disponibles (dont dons reçus)</span><strong>{eur(downPayment + received)}</strong></div>
              {income > 0 && <p className="pt-2 text-xs text-[#6e6e73]">Mensualité / revenu déclaré : {debtRatio.toFixed(1)} %. Hors autres charges, ne préjuge pas d’une capacité de remboursement.</p>}
            </div>
            <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-[#dcc6f2]"><div className="h-full bg-[#0064C8] transition-all" style={{ width: `${principalShare}%` }} /></div>
            <div className="mt-2.5 grid grid-cols-2 gap-3 text-[12px]">
              <div><span className="flex items-center gap-1.5 text-[#6e6e73]"><span className="h-2 w-2 rounded-full bg-[#0064C8]" /> Capital</span><p className="mt-0.5 font-semibold text-[#1d1d1f]">{eur(effectivePrincipal)}</p></div>
              <div><span className="flex items-center gap-1.5 text-[#6e6e73]"><span className="h-2 w-2 rounded-full bg-[#a989d8]" /> Intérêts & assurance</span><p className="mt-0.5 font-semibold text-[#1d1d1f]">{eur(loan.totalCost)}</p></div>
            </div>
          </div>
          <div className="mt-6 space-y-2 border-t border-black/8 pt-4">
            <div className="flex items-center justify-between text-[13px]"><span className="text-[#6e6e73]">Total à rembourser</span><span className="font-semibold text-[#1d1d1f]">{eur(loan.totalPaid, 2)}</span></div>
            <div className="flex items-center justify-between text-[13px]"><span className="text-[#6e6e73]">Coût total du financement</span><span className="font-semibold text-[#1d1d1f]">{eur(loan.totalCost, 2)}</span></div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <input type="text" value={scenarioName} onChange={(e) => setScenarioName(e.target.value)} placeholder="Nom de la simulation (ex. Avec apport famille)" aria-label="Nom du scénario de financement" className={`${fieldClass} sm:flex-1`} />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void save()} disabled={saving} className="apple-pill inline-flex items-center justify-center gap-2 px-5 py-2.5 text-[14px] disabled:opacity-50" data-aime-label="Enregistrer cette simulation financière">
            <Save size={15} /> {saving ? 'Enregistrement…' : 'Enregistrer la simulation'}
          </button>
          <button type="button" onClick={() => setShowTable((value) => !value)} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[13px] font-medium text-[#1d1d1f] ring-1 ring-black/[0.06]" data-aime-label="Tableau d’amortissement">
            {showTable ? <ChevronUp size={15} /> : <ChevronDown size={15} />} Amortissement
          </button>
          <button type="button" onClick={() => downloadCsv('tableau-amortissement-aime.csv', ['Mois', 'Mensualité (EUR)', 'Intérêts (EUR)', 'Capital remboursé (EUR)', 'Assurance (EUR)', 'Capital restant dû (EUR)'], schedule.map((row) => [row.month, row.payment.toFixed(2), row.interest.toFixed(2), row.principalPaid.toFixed(2), row.insurance.toFixed(2), row.remaining.toFixed(2)]))} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[13px] font-medium text-[#1d1d1f] ring-1 ring-black/[0.06]" data-aime-label="Exporter le tableau d’amortissement en CSV"><Download size={15} /> CSV</button>
        </div>
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-[#6e6e73]">Enregistrer une simulation crée uniquement une ligne de scénario dans votre espace. Cela ne souscrit aucun crédit, ne transmet aucune demande et ne constitue pas une offre de prêt.</p>
      <FieldError message={error} />

      {showTable && (
        <div className="mt-5 max-h-64 overflow-auto rounded-2xl border border-black/8">
          <table className="w-full text-left text-[12px]">
            <thead className="sticky top-0 bg-[#f5f5f7] text-[#6e6e73]"><tr><th className="px-3 py-2.5 font-semibold">Mois</th><th className="px-3 py-2.5 font-semibold">Mensualité</th><th className="px-3 py-2.5 font-semibold">Intérêts</th><th className="px-3 py-2.5 font-semibold">Capital</th><th className="px-3 py-2.5 font-semibold">Reste dû</th></tr></thead>
            <tbody className="divide-y divide-black/5">{schedule.map((row) => <tr key={row.month} className="hover:bg-[#fafafc]"><td className="px-3 py-2 font-medium">{row.month}</td><td className="px-3 py-2">{eur(row.payment, 2)}</td><td className="px-3 py-2 text-amber-700">{eur(row.interest, 2)}</td><td className="px-3 py-2 text-[#0064C8]">{eur(row.principalPaid, 2)}</td><td className="px-3 py-2 text-[#6e6e73]">{eur(row.remaining, 2)}</td></tr>)}</tbody>
          </table>
        </div>
      )}

      {loanScenarios.length > 0 && (
        <div className="mt-7">
          <div className="flex items-center justify-between"><h4 className="text-[14px] font-semibold text-[#1d1d1f]">Simulations enregistrées ({loanScenarios.length})</h4><span className="text-[12px] text-[#6e6e73]">Cliquez pour comparer comme hypothèse</span></div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {loanScenarios.slice(0, 6).map((scenario) => (
              <div key={scenario.id} className="group rounded-2xl border border-black/8 bg-white p-4 transition hover:border-[#0064C8]/40 hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => applyScenario(scenario)} className="text-left" data-aime-label={`Charger ${scenario.name}`}><p className="line-clamp-1 text-[13px] font-semibold text-[#1d1d1f]">{scenario.name}</p><p className="mt-1 text-[22px] font-bold tracking-tight text-[#0064C8]">{eur(Number(scenario.monthly_payment), 2)}<span className="text-[12px] font-normal text-[#6e6e73]"> / mois</span></p></button>
                  <button type="button" onClick={() => deleteLoanScenario(scenario.id).catch(() => undefined)} className="icon-only rounded-full p-1.5 text-[#6e6e73] opacity-60 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100" aria-label={`Supprimer la simulation ${scenario.name}`}><Trash2 size={14} /></button>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#6e6e73]"><span>{scenario.duration_months} mois · {Number(scenario.annual_rate).toLocaleString('fr-FR')}%</span><span>Coût {eur(Number(scenario.total_cost))}</span></div>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 rounded-2xl bg-white px-4 py-3 text-[11px] leading-relaxed text-[#6e6e73] ring-1 ring-black/[0.06]"><Info size={14} className="mt-0.5 shrink-0 text-[#0064C8]" /><span>Simulation indicative, non contractuelle et sans valeur d’offre de prêt. Les taux sont des exemples modifiables, hors frais de dossier éventuels. Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager auprès d’un établissement de crédit agréé.</span></p>
    </div>
  );
}
