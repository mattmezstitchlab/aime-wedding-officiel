import React, { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { DepthBack } from './DepthBack';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { getPersonalToken, isLocalDemoMode, LOCAL_DEMO_WEDDING_SLUG } from '../../lib/localDemoStore';
import { euro, numFr, toolLabel } from '../../lib/dialModel';

export type ActionScope = { kind: 'demo' } | { kind: 'personal'; slug: string };
export function actionScopeMatches(scope: ActionScope, workspaceSlug: string, workspace: { slug: string } | null, dataSource: 'local-demo' | 'personal') {
  return workspace?.slug === workspaceSlug && (scope.kind === 'demo'
    ? dataSource === 'local-demo' && workspaceSlug === LOCAL_DEMO_WEDDING_SLUG && isLocalDemoMode()
    : dataSource === 'personal' && workspaceSlug === scope.slug && !isLocalDemoMode() && Boolean(getPersonalToken()));
}

// Seuls les trois instruments implémentés ici enregistrent des actions.
// La démo utilise exclusivement le store en mémoire du bureau existant.
export function RadialActions({ tool, scope, blocked, onSimulate, onOpenTool, onBack }: {
  tool: number; scope: ActionScope; blocked: boolean; onSimulate: () => void; onOpenTool: () => void; onBack: () => void;
}) {
  const { workspace, workspaceSlug, mode, dataSource, contacts, budgetItems, loading, error: workspaceError,
    addContact, updateContact, addBudgetItem } = useWorkspace();
  const people = contacts.filter(c => c.workspace_slug === workspaceSlug);
  const items = budgetItems.filter(b => b.workspace_slug === workspaceSlug);
  const confirmed = people.filter(c => c.attendance === 'confirmed');
  const label = toolLabel(tool, mode);
  const [step, setStep] = useState<'home' | 'name' | 'amount' | 'person' | 'table'>('home');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [personId, setPersonId] = useState('');
  const [table, setTable] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  const sameScope = () => actionScopeMatches(scope, workspaceSlug, workspace, dataSource);
  const ready = sameScope() && !loading && !workspaceError && !blocked;
  const person = people.find(c => String(c.id) === personId);
  const occupiedTables = new Set(people.map(c => Number(c.table_number)).filter(n => Number.isSafeInteger(n) && n > 0)).size;
  const planned = items.reduce((sum, item) => sum + Number(item.planned || 0), 0);
  const metric = tool === 1 ? numFr(people.length) : tool === 2 ? numFr(occupiedTables) : euro(planned);
  const detail = tool === 1 ? `${confirmed.length} confirmés · ${people.filter(c => c.attendance === 'pending').length} en attente`
    : tool === 2 ? `${people.length} invités · ${confirmed.length} confirmés`
    : `prévu / ${euro(Number(workspace?.budget_total || 0))}`;
  const start = () => {
    setFeedback(''); setError(''); setName(''); setAmount(''); setPersonId(''); setTable('');
    setStep(tool === 2 ? 'person' : 'name');
  };
  const cancel = () => { setStep('home'); setError(''); };
  const commit = async (action: () => Promise<void>, success: string) => {
    if (inFlight.current) return;
    if (!sameScope() || !ready) { setError('Espace indisponible. Réessayez.'); return; }
    inFlight.current = true;
    setBusy(true); setError('');
    try {
      await action();
      setFeedback(scope.kind === 'demo' ? success + ' · démo' : success);
      setStep('home');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally { inFlight.current = false; setBusy(false); }
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !ready) return;
    setError('');
    if (step === 'name') {
      if (!name.trim()) { setError('Nom requis.'); return; }
      if (tool === 3) { setStep('amount'); return; }
      void commit(() => addContact({ name: name.trim(), role: mode === 'wedding' ? 'Invité' : 'Participant',
        group_name: mode === 'wedding' ? 'Famille & amis' : 'Équipe', email: '', phone: '',
        attendance: 'pending', plus_one: false, table_number: 1 }), 'Invité ajouté');
    } else if (step === 'person' && person) {
      setTable(String(person.table_number || 1)); setStep('table');
    } else if (step === 'table' && person) {
      const n = Number(table);
      if (!Number.isSafeInteger(n) || n < 1 || n > 999) { setError('Table : 1 à 999.'); return; }
      if (n === Number(person.table_number || 1)) { setFeedback('Placement inchangé'); setStep('home'); return; }
      void commit(() => updateContact(person.id, { table_number: n }), `Table ${n} enregistrée`);
    } else if (step === 'amount') {
      const n = Number(amount.replace(',', '.'));
      if (!amount.trim() || !Number.isFinite(n) || n < 0 || n > 100000000 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-5) {
        setError('Montant valide requis.'); return;
      }
      void commit(() => addBudgetItem({ category: 'Autres', label: name.trim(), planned: Math.round(n * 100) / 100,
        committed: 0, paid: 0, quantity: 1, unit_cost: 0 }), 'Poste ajouté');
    }
  };

  if (step === 'home') return (
    <>
      <div className="ud-key" data-testid="dial-core-key">{label}</div>
      <div className={`ud-big ${metric.length > 11 ? 'ud-tiny' : metric.length > 7 ? 'ud-tight' : ''}`} data-testid="dial-core-big">{sameScope() ? metric : '—'}</div>
      <div className="ud-unit">{sameScope() ? detail : 'Chargement de l’espace'}</div>
      <div className="ud-core-actions">{blocked ? <button className="ud-pill ud-mini" type="button" onClick={onSimulate}>Voir le brouillon</button> :
        <button className="ud-pill ud-dark ud-mini" type="button" onClick={start} disabled={!ready || (tool === 2 && !people.length)}>
          {tool === 1 ? '+ Invité' : tool === 2 ? 'Placer un invité' : '+ Poste prévu'}
        </button>}
      {!blocked&&<button type="button" className="ud-core-secondary" aria-label={`Ouvrir ${label}`} title={`Ouvrir ${label}`} onClick={onOpenTool}><Info size={16}/></button>}</div>
      {feedback&&<span role="status" className="ud-action-feedback">{feedback}</span>}
      <DepthBack onClick={onBack}/>
    </>
  );

  // Une donnée par étape : le cercle ne grandit pas, les 12 pictos restent utilisables.
  return (
    <form className="ud-action-form" onSubmit={submit} onKeyDown={e => {
      if (e.key === 'Escape' && !busy) { e.stopPropagation(); cancel(); }
    }} aria-label={`Action ${label}`} data-testid="radial-action-form">
      <div className="ud-key">{label}</div>
      {step === 'name' && <>
        <label className="ud-action-label" htmlFor="ud-action-name">{tool === 1 ? 'Nom de l’invité' : 'Nom du poste'}</label>
        <input id="ud-action-name" required maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder={tool === 1 ? 'Prénom Nom' : 'Ex. Fleurs'} disabled={busy} autoComplete="off" />
        <span className="ud-action-note">{tool === 1 ? 'RSVP en attente' : 'Prévision uniquement'}</span>
      </>}
      {step === 'amount' && <>
        <label className="ud-action-label" htmlFor="ud-action-amount">Montant prévu (€)</label>
        <input id="ud-action-amount" required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0,00" disabled={busy} autoComplete="off" />
        <span className="ud-action-note" title={name}>{name}</span>
      </>}
      {step === 'person' && <>
        <label className="ud-action-label" htmlFor="ud-action-person">Choisir un invité</label>
        <select id="ud-action-person" required value={personId} onChange={e => setPersonId(e.target.value)} disabled={busy}>
          <option value="">Sélectionner</option>
          {people.map(c => <option key={c.id} value={c.id}>{c.name} · T{c.table_number || 1}</option>)}
        </select>
      </>}
      {step === 'table' && <>
        <label className="ud-action-label" htmlFor="ud-action-table">Numéro de table</label>
        <input id="ud-action-table" required type="number" min={1} max={999} step={1} value={table} onChange={e => setTable(e.target.value)} disabled={busy} />
        <span className="ud-action-note" title={person?.name}>{person?.name} · T{person?.table_number || 1} → T{table || '—'}</span>
      </>}
      <button className="ud-pill ud-dark ud-mini" type="submit" disabled={busy || !ready}>
        {busy ? 'En cours…' : step === 'person' || (step === 'name' && tool === 3) ? 'Suivant' : tool === 2 ? 'Enregistrer' : 'Ajouter'}
      </button>
      {error && <span className="ud-action-error" role="alert" title={error}>{error}</span>}
      <DepthBack onClick={cancel} label="Annuler la saisie" disabled={busy}/>
    </form>
  );
}
