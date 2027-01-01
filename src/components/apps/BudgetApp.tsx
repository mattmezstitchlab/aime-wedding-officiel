import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Calculator, CheckCircle2, Download, Edit3, Link2, PiggyBank, Plus, Trash2, TrendingUp, Wallet } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { BudgetItem } from '../../types';
import { daysUntil, downloadCsv, eur } from '../../lib/format';
import { Modal, FieldError, fieldClass, labelClass } from '../ui/Modal';
import { usePanelSurface } from '../ui/PanelSurface';
import { LoanSimulator } from '../LoanSimulator';

export function BudgetApp({ focusCreditNonce = 0, focusId, showWorkflow = false, initialTab = 'overview' }: { focusCreditNonce?: number; focusId?: number; showWorkflow?: boolean; initialTab?: 'overview' | 'items' | 'credit' | 'tools' }) {
  const { workspace, budgetItems, addBudgetItem, updateBudgetItem, deleteBudgetItem, creditFocusNonce } = useWorkspace();
  const panel = usePanelSurface();
  const [focusedId, setFocusedId] = useState(focusId);
  const [tab, setTab] = useState<'overview' | 'items' | 'credit' | 'tools'>(() => focusId !== undefined ? 'items' : initialTab);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Tools state
  const [familyGift, setFamilyGift] = useState(3000);
  const [contingencyPct, setContingencyPct] = useState(8);

  const [form, setForm] = useState({
    label: '',
    category: 'Traiteur & boissons',
    planned: '1000',
    committed: '0',
    paid: '0',
    quantity: '1',
    unit_cost: '0',
    notes: '',
  });

  useEffect(() => {
    const nonce = panel ? focusCreditNonce : Math.max(focusCreditNonce, creditFocusNonce);
    if (nonce > 0) setTab('credit');
  }, [creditFocusNonce, focusCreditNonce, panel]);

  const totals = useMemo(() => {
    const planned = budgetItems.reduce((s, b) => s + Number(b.planned), 0);
    const committed = budgetItems.reduce((s, b) => s + Number(b.committed), 0);
    const paid = budgetItems.reduce((s, b) => s + Number(b.paid), 0);
    const budgetTotal = Number(workspace?.budget_total || planned || 0);
    return {
      planned,
      committed,
      paid,
      budgetTotal,
      remaining: budgetTotal - committed,
      toPay: Math.max(0, committed - paid),
      buffer: Math.max(0, planned - committed),
    };
  }, [budgetItems, workspace?.budget_total]);

  const openAdd = (category?: string) => {
    setEditing(null);
    setError(null);
    setForm({
      label: '',
      category: category || budgetItems[0]?.category || 'Organisation',
      planned: '1000',
      committed: '0',
      paid: '0',
      quantity: '1',
      unit_cost: '0',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: BudgetItem) => {
    setEditing(item);
    setError(null);
    setForm({
      label: item.label,
      category: item.category,
      planned: String(item.planned),
      committed: String(item.committed),
      paid: String(item.paid),
      quantity: String(item.quantity || 1),
      unit_cost: String(item.unit_cost || 0),
      notes: item.notes || '',
    });
    setModalOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.label.trim()) return setError('Donnez un nom à ce poste (ex. Photographe).');
    const planned = Number(form.planned);
    const committed = Number(form.committed);
    const paid = Number(form.paid);
    if (![planned, committed, paid].every((n) => Number.isFinite(n) && n >= 0)) {
      return setError('Les montants doivent être des nombres positifs.');
    }
    if (paid > committed) {
      return setError('Le montant déjà réglé ne peut pas dépasser le montant engagé.');
    }
    setSaving(true);
    try {
      const payload = {
        label: form.label.trim(),
        category: form.category.trim() || 'Autres',
        planned,
        committed,
        paid,
        quantity: Math.max(1, Number(form.quantity) || 1),
        unit_cost: Math.max(0, Number(form.unit_cost) || 0),
        notes: form.notes.trim(),
      };
      if (editing) await updateBudgetItem(editing.id, payload);
      else await addBudgetItem(payload);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  const ringPct = Math.min(100, Math.max(0, (totals.committed / Math.max(1, totals.budgetTotal)) * 100));
  const circumference = 2 * Math.PI * 52;
  const days = daysUntil(workspace?.event_date || '');
  const monthsLeft = Math.max(1, days !== null ? Math.ceil(days / 30.44) : 12);
  const toCoverBySavings = Math.max(0, totals.budgetTotal - totals.paid - familyGift);
  const monthlySavingsNeeded = toCoverBySavings / monthsLeft;
  const overItems = budgetItems.filter((b) => Number(b.committed) > Number(b.planned));

  return (
    <div data-app-context="budget" className="space-y-5">
      {focusedId !== undefined && <button type="button" className="ud-return-list" onClick={() => setFocusedId(undefined)}>← Tous les postes</button>}
      {/* Header */}
      {focusedId === undefined && <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-full bg-[#e8e8ed]/80 p-1">
          {([
            ['overview', 'Vue d’ensemble'],
            ['items', `Postes (${budgetItems.length})`],
            ['credit', 'Financement simulé'],
            ['tools', 'Outils simples'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {setFocusedId(undefined);setTab(id);}}
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${tab === id ? 'bg-white text-[#1d1d1f] shadow-sm' : 'text-[#6e6e73] hover:text-[#1d1d1f]'}`}
              aria-pressed={tab === id} data-aime-label={label}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'budget-aime.csv',
                ['Catégorie', 'Poste', 'Prévu (EUR)', 'Engagé (EUR)', 'Réglé (EUR)', 'Reste à payer (EUR)'],
                budgetItems.map((b) => [b.category, b.label, b.planned, b.committed, b.paid, Math.max(0, Number(b.committed) - Number(b.paid))])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#1d1d1f] ring-1 ring-black/10 hover:bg-[#f5f5f7]"
            data-aime-label="Exporter le budget CSV"
          >
            <Download size={14} /> Export CSV
          </button>
          <button type="button" onClick={() => openAdd()} className="apple-pill inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px]">
            <Plus size={15} /> Ajouter un poste
          </button>
        </div>
      </div>}

      {focusedId === undefined && overItems.length > 0 && tab !== 'credit' && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-600" />
          <p>
            <strong>AIME veille :</strong> {overItems.length} poste(s) dépassent leur enveloppe ({overItems.map((o) => o.label).join(', ')}). Cliquez sur un poste pour réallouer la marge.
          </p>
        </div>
      )}

      {(tab === 'overview' || tab === 'items') && (
        <>
          {/* KPI cards */}
          {panel ? (tab === 'overview' && <div className="ud-budget-summary">
            <span>Budget global</span><strong>{eur(totals.budgetTotal)}</strong>
            <p className={totals.remaining < 0 ? 'text-red-600' : 'text-emerald-600'}>{totals.remaining >= 0 ? 'Disponible ' : 'Dépassement '}{eur(Math.abs(totals.remaining))}</p>
            <div className="ud-impact-grid">
              {[['Prévu', totals.planned], ['Engagé', totals.committed], ['Réglé', totals.paid], ['Reste à payer', totals.toPay]].map(([label, amount]) => <div key={label}><span>{label}</span><strong>{eur(Number(amount))}</strong></div>)}
            </div>
            <button type="button" className="apple-pill px-4 py-2" onClick={() => setTab('items')}>Voir les postes</button>
          </div>) : <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="flex items-center gap-5 rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-black/[0.06] md:col-span-5">
              <div className="relative h-28 w-28 shrink-0">
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="#ececf0" strokeWidth="12" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke={ringPct > 100 ? '#ef4444' : '#0071e3'}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference - (circumference * ringPct) / 100}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[22px] font-bold tracking-tight text-[#1d1d1f]">{Math.round(ringPct)}%</span>
                  <span className="text-[10px] text-[#6e6e73]">engagé</span>
                </div>
              </div>
              <div>
                <p className="text-[12px] font-medium text-[#6e6e73]">Budget global</p>
                <p className="sf-title mt-0.5 text-[28px] text-[#1d1d1f]">{eur(totals.budgetTotal)}</p>
                <p className={`mt-1 text-[12px] font-semibold ${totals.remaining < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {totals.remaining >= 0 ? `${eur(totals.remaining)} encore disponibles` : `Dépassement de ${eur(Math.abs(totals.remaining))}`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:col-span-7">
              {[
                { label: 'Prévu par postes', value: totals.planned, color: 'text-[#1d1d1f]', icon: Wallet },
                { label: 'Engagé (devis & contrats)', value: totals.committed, color: 'text-[#0071e3]', icon: TrendingUp },
                { label: 'Déjà réglé', value: totals.paid, color: 'text-emerald-600', icon: CheckCircle2 },
                { label: 'Reste à payer', value: totals.toPay, color: 'text-amber-600', icon: PiggyBank },
              ].map((k) => (
                <div key={k.label} className="rounded-[20px] bg-white p-4 ring-1 ring-black/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-medium text-[#6e6e73]">{k.label}</span>
                    <k.icon size={15} className={k.color} />
                  </div>
                  <p className={`mt-2 text-[22px] font-bold tracking-tight ${k.color}`}>{eur(k.value)}</p>
                </div>
              ))}
            </div>
          </div>}

          {/* Items list */}
          {(!panel || tab === 'items') && <div className="overflow-hidden rounded-[24px] bg-white ring-1 ring-black/[0.06]">
            <div className="flex items-center justify-between border-b border-black/5 px-5 py-3.5">
              <h4 className="text-[14px] font-semibold text-[#1d1d1f]">Enveloppes par poste</h4>
              {!panel && <span className="text-[11px] text-[#6e6e73]">Mise à jour propagée automatiquement</span>}
            </div>
            <div className="divide-y divide-black/5">
              {budgetItems.filter(item => focusedId === undefined || item.id === focusedId).map((item) => {
                const pct = Math.min(100, (Number(item.committed) / Math.max(1, Number(item.planned))) * 100);
                const over = Number(item.committed) > Number(item.planned);
                return (
                  <div key={item.id} className="ud-budget-item group flex flex-wrap items-center gap-3 px-5 py-3.5 transition hover:bg-[#fafafc]">
                    <div className="min-w-[170px] flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-[14px] font-semibold text-[#1d1d1f]">{item.label}</p>
                        {Number(item.unit_cost) > 0 && (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-[#0071e3]">
                            lié à l’effectif · {eur(Number(item.unit_cost))}/pers.
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[#6e6e73]">{item.category}{item.notes ? ` · ${item.notes}` : ''}</p>
                    </div>
                    <div className="w-40">
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#ececf0]">
                        <div
                          className={`h-full rounded-full ${over ? 'bg-red-500' : 'bg-[#0071e3]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10.5px] text-[#6e6e73]">Réglé : {eur(Number(item.paid))}</p>
                    </div>
                    <div className="w-32 text-right">
                      <p className={`text-[14px] font-semibold ${over ? 'text-red-600' : 'text-[#1d1d1f]'}`}>
                        {eur(Number(item.committed))} <span className="font-normal text-[#6e6e73]">/ {eur(Number(item.planned))}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="icon-only rounded-full p-2 text-[#6e6e73] hover:bg-black/5 hover:text-[#0071e3]"
                        aria-label={`Modifier ${item.label}`}
                      >
                        <Edit3 size={15} />
                      </button>
                      {confirmDelete === item.id ? (
                        <button
                          type="button"
                          onClick={() => deleteBudgetItem(item.id).catch(() => undefined).finally(() => setConfirmDelete(null))}
                          className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Confirmer
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(item.id)}
                          className="icon-only rounded-full p-2 text-[#6e6e73] hover:bg-red-50 hover:text-red-600"
                          aria-label={`Supprimer ${item.label}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>}
        </>
      )}

      {tab === 'credit' && <LoanSimulator compact showWorkflow={showWorkflow} />}

      {tab === 'tools' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[24px] bg-white p-6 ring-1 ring-black/[0.06]">
            <div className="flex items-center gap-2 text-[#0071e3]">
              <PiggyBank size={20} />
              <h4 className="text-[16px] font-semibold">Plan d’épargne sans effort</h4>
            </div>
            <p className="mt-1 text-[13px] text-[#6e6e73]">Combien mettre de côté chaque mois jusqu’au {days !== null ? `jour J (${monthsLeft} mois)` : 'rendez-vous'} ?</p>
            <label className="mt-4 block">
              <span className={labelClass}>Aides & contributions de la famille (€)</span>
              <input type="number" min={0} step={100} value={familyGift} onChange={(e) => setFamilyGift(Math.max(0, Number(e.target.value)))} className={fieldClass} />
            </label>
            <div className="mt-5 rounded-2xl bg-[#f5f5f7] p-5">
              <p className="text-[12px] text-[#6e6e73]">Épargne mensuelle nécessaire (après {eur(familyGift)} d’aides)</p>
              <p className="sf-headline mt-1 text-[40px] text-[#0071e3]">{eur(monthlySavingsNeeded)}<span className="text-[16px] font-medium text-[#6e6e73]"> / mois</span></p>
              <p className="mt-2 text-[12px] text-[#6e6e73]">pour couvrir {eur(toCoverBySavings)} sur {monthsLeft} mois.</p>
            </div>
          </div>

          <div className="rounded-[24px] bg-white p-6 ring-1 ring-black/[0.06]">
            <div className="flex items-center gap-2 text-[#0071e3]">
              <Link2 size={20} />
              <h4 className="text-[16px] font-semibold">Coussin anti-imprévu</h4>
            </div>
            <p className="mt-1 text-[13px] text-[#6e6e73]">Parce qu’une fête réussie n’a pas de mauvaise surprise à la fin.</p>
            <div className="mt-5 flex gap-2">
              {[5, 8, 10, 15].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setContingencyPct(p)}
                  className={`flex-1 rounded-xl py-2.5 text-[14px] font-semibold ${contingencyPct === p ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}
                >
                  {p} %
                </button>
              ))}
            </div>
            <div className="mt-5 rounded-2xl bg-[#f5f5f7] p-5">
              <p className="text-[12px] text-[#6e6e73]">Réserve recommandée ({contingencyPct} % de l’engagé)</p>
              <p className="sf-headline mt-1 text-[36px] text-[#1d1d1f]">{eur((totals.committed * contingencyPct) / 100)}</p>
              <p className={`mt-2 text-[12px] font-medium ${totals.remaining >= (totals.committed * contingencyPct) / 100 ? 'text-emerald-600' : 'text-amber-600'}`}>
                {totals.remaining >= (totals.committed * contingencyPct) / 100
                  ? 'Votre marge non engagée couvre déjà cette réserve.'
                  : 'Votre marge non engagée est inférieure à cette réserve.'}
              </p>
            </div>
          </div>

          <div className="rounded-[24px] bg-gradient-to-br from-[#0071e3] to-[#5856d6] p-6 text-white lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-[14px] font-semibold"><Calculator size={18} /> Et si le budget dépasse l’épargne ?</p>
                <p className="mt-1 max-w-xl text-[13px] text-white/85">Simulez le financement complémentaire sans souscription, comparez les durées et gardez la maîtrise de vos mensualités.</p>
              </div>
              <button type="button" onClick={() => setTab('credit')} className="rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-[#0071e3] hover:bg-white/90">
                Ouvrir la simulation de financement
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Modifier « ${editing.label} »` : 'Nouveau poste budgétaire'}
        subtitle="Une saisie ici met à jour les indicateurs, la marge et la simulation de financement."
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="budget-label" className={labelClass}>Nom du poste *</label>
            <input id="budget-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className={fieldClass} placeholder="Ex. Photographe, DJ, Décoration…" />
          </div>
          <div>
            <label htmlFor="budget-cat" className={labelClass}>Catégorie</label>
            <input id="budget-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={fieldClass} list="budget-categories" />
            <datalist id="budget-categories">
              {Array.from(new Set(budgetItems.map((b) => b.category))).map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="b-planned" className={labelClass}>Prévu (€)</label>
              <input id="b-planned" type="number" min={0} value={form.planned} onChange={(e) => setForm({ ...form, planned: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="b-committed" className={labelClass}>Engagé (€)</label>
              <input id="b-committed" type="number" min={0} value={form.committed} onChange={(e) => setForm({ ...form, committed: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="b-paid" className={labelClass}>Réglé (€)</label>
              <input id="b-paid" type="number" min={0} value={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.value })} className={fieldClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="b-qty" className={labelClass}>Quantité / personnes</label>
              <input id="b-qty" type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="b-unit" className={labelClass}>Coût unitaire (€) — 0 si fixe</label>
              <input id="b-unit" type="number" min={0} value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} className={fieldClass} />
            </div>
          </div>
          <p className="text-[11.5px] text-[#6e6e73]">Astuce causalité : si un coût unitaire est renseigné, changer le nombre de participants recalcule automatiquement ce poste.</p>
          <div>
            <label htmlFor="b-notes" className={labelClass}>Note</label>
            <input id="b-notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={fieldClass} placeholder="Ex. Acompte versé le 12 mai" />
          </div>
          <FieldError message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-full bg-[#f5f5f7] px-5 py-2.5 text-[14px] font-medium text-[#1d1d1f]">Annuler</button>
            <button type="submit" disabled={saving} className="apple-pill px-5 py-2.5 text-[14px] disabled:opacity-50">{saving ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Ajouter le poste'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
