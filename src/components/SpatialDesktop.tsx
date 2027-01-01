import { ArrowRight, Sparkles } from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { daysUntil, eur, frDate, shortDate } from '../lib/format';
import type { AppId } from '../types';
import './spatial-desktop.css';

const lightColors = { blue: '#2487ef', green: '#13b399', pink: '#e8567e', orange: '#f2a32c', gray: '#e7e9ed' };
const percent = (n: number, d: number) => d > 0 ? Math.round(n / d * 100) : 0;
const bounded = (n: number) => Math.min(100, Math.max(0, n));
const positive = (n: number) => Math.max(0, Number(n) || 0);

export function SpatialOverview({ onOpenApp, onReminder, appearance = 'light' }: { onOpenApp: (id: AppId) => void; onReminder: () => void; appearance?: 'light' | 'dark' }) {
  const { workspace: rawWorkspace, workspaceSlug, budgetItems: rawBudget, contacts: rawContacts, tasks: rawTasks, vendors: rawVendors, mode, error, loading } = useWorkspace();
  const workspace = rawWorkspace?.slug === workspaceSlug ? rawWorkspace : null;
  const budgetItems = rawBudget.filter(i=>i.workspace_slug===workspaceSlug), contacts=rawContacts.filter(i=>i.workspace_slug===workspaceSlug), tasks=rawTasks.filter(i=>i.workspace_slug===workspaceSlug), vendors=rawVendors.filter(i=>i.workspace_slug===workspaceSlug);
  const colors = appearance === 'dark' ? {blue:'#50bfff',green:'#8b72ff',pink:'#f16cb9',orange:'#50bfff',gray:'#34333d'} : lightColors;
  const wedding = mode === 'wedding';
  const paid = budgetItems.reduce((sum, item) => sum + positive(item.paid), 0);
  const committed = budgetItems.reduce((sum, item) => sum + positive(item.committed), 0);
  const budget = positive(workspace?.budget_total ?? budgetItems.reduce((sum, item) => sum + positive(item.planned), 0));
  const available = budget - committed;
  const unpaid = Math.max(0, committed - paid);
  const confirmed = contacts.filter(c => c.attendance === 'confirmed').length;
  const pending = contacts.filter(c => c.attendance === 'pending').length;
  const declined = contacts.filter(c => c.attendance === 'declined').length;
  const done = tasks.filter(t => t.status === 'done').length;
  const booked = vendors.filter(v => v.status === 'booked').length;
  const days = daysUntil(workspace?.event_date || '');
  const ready = !!workspace;
  const ordered = [...tasks].sort((a,b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
  const nextTask = ordered.find(t => t.status !== 'done');
  const milestones = ordered.filter(t => t.status !== 'done').slice(0, 3);
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const denominator = Math.max(paid + unpaid + Math.max(0, available), 1);
  const parts = [{ value: paid, color: colors.blue }, { value: unpaid, color: colors.green }, { value: Math.max(0, available), color: colors.gray }];
  let offset = 0;
  const cards: { id: AppId; label: string; value: string; description: string; progress: number; color: string }[] = [
    { id: 'budget', label: 'Budget', value: eur(budget), description: available >= 0 ? `${eur(available)} disponibles` : `${eur(-available)} de dépassement`, progress: percent(committed, budget), color: colors.green },
    { id: 'contacts', label: wedding ? 'Invitations' : 'Inscriptions', value: `${confirmed} / ${contacts.length}`, description: `${pending} réponse${pending === 1 ? '' : 's'} attendue${pending === 1 ? '' : 's'}`, progress: percent(confirmed, contacts.length), color: colors.pink },
    { id: 'planning', label: 'Préparation', value: `${percent(done, tasks.length)} %`, description: `${done} tâche${done === 1 ? '' : 's'} terminée${done === 1 ? '' : 's'} sur ${tasks.length}`, progress: percent(done, tasks.length), color: colors.orange },
    { id: 'vendors', label: wedding ? 'Prestataires' : 'Partenaires', value: `${booked} / ${vendors.length}`, description: `${booked} réservation${booked === 1 ? '' : 's'} confirmée${booked === 1 ? '' : 's'}`, progress: percent(booked, vendors.length), color: colors.blue },
  ];
  const dots = [...contacts].sort((a,b) => ['confirmed','pending','declined'].indexOf(a.attendance) - ['confirmed','pending','declined'].indexOf(b.attendance));
  return (
    <section className="spatial-overview" data-testid="spatial-overview" data-app-context="overview">
      <header className="spatial-hero">
        <div><h1>{workspace?.name || 'Votre espace AIME®'}</h1><p>{frDate(workspace?.event_date)}{ready && appearance === 'light' && (wedding ? ' · Votre mariage prend forme.' : ' · Votre projet prend forme.')}</p></div>
        <strong className="spatial-countdown">{days !== null && Number.isFinite(days) ? days === 0 ? 'Jour J' : days > 0 ? `J-${days}` : `J+${-days}` : '—'}</strong>
      </header>
      {error && ready && <p className="spatial-notice" role="status">Synchronisation indisponible. Dernières données chargées.</p>}
      <div className="spatial-kpis">
        {cards.map(card => <button key={card.id} type="button" className="spatial-card spatial-kpi" onClick={() => onOpenApp(card.id)} data-testid={`spatial-kpi-${card.id}`}>
          <span>{card.label}</span><strong>{ready ? card.value : '—'}</strong><small>{ready ? card.description : loading ? 'Chargement…' : 'Non disponible'}</small>
          <div className="spatial-track" aria-hidden="true"><i style={{width: `${ready ? bounded(card.progress) : 0}%`, background: card.color}} /></div>
        </button>)}
      </div>
      <div className="spatial-main-grid">
        <section className="spatial-card spatial-budget">
          <h2><button onClick={() => onOpenApp('budget')}>Mon budget</button></h2>
          <button type="button" className="spatial-donut" onClick={() => onOpenApp('budget')} aria-label="Ouvrir mon budget">
            <svg viewBox="0 0 124 124" aria-hidden="true">
              <circle cx="62" cy="62" r={radius} fill="none" stroke={colors.gray} strokeWidth="13" />
              {parts.map((part, i) => { const length = part.value / denominator * circumference; const start = offset; offset += length; return length > 0 && <circle key={i} cx="62" cy="62" r={radius} fill="none" stroke={part.color} strokeWidth="13" strokeLinecap="butt" strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-start} transform="rotate(-90 62 62)" />; })}
            </svg>
            <span className="spatial-donut-center"><strong>{ready && budget > 0 ? `${percent(committed, budget)} %` : '—'}</strong><small>engagés</small></span>
          </button>
          <dl className="spatial-legend">
            {([{label:'Déjà payé', value:paid, color:colors.blue}, {label:'Reste engagé', value:unpaid, color:colors.green}, {label:available < 0 ? 'Dépassement' : 'Disponible', value:Math.abs(available), color:available < 0 ? colors.pink : colors.gray}]).map(item => <div key={item.label}><dt><i style={{background:item.color}} />{item.label}</dt><dd>{ready ? eur(item.value) : '—'}</dd></div>)}
          </dl>
        </section>
        <section className="spatial-card spatial-timeline">
          <h2>Les prochaines étapes</h2>
          <div className="spatial-milestones" aria-label="Prochaines tâches">
            <div className="spatial-milestone current"><i /><span>Aujourd’hui</span></div>
            {milestones.map(t => <button key={t.id} type="button" className="spatial-milestone" onClick={() => onOpenApp('planning')} title={t.title} aria-label={`${t.title}, ${frDate(t.due_date)}`}><i /><span>{t.category || t.title}</span><small>{t.due_date ? shortDate(t.due_date) : 'À définir'}</small></button>)}
            {workspace?.event_date && <div className="spatial-milestone"><i /><span>Jour J</span><small>{shortDate(workspace.event_date)}</small></div>}
          </div>
          <button className="spatial-link" type="button" onClick={() => onOpenApp('planning')}>Voir mon calendrier <ArrowRight size={17} /></button>
        </section>
        <section className="spatial-card spatial-guests">
          <h2><button type="button" onClick={() => onOpenApp('contacts')}>{wedding ? 'Mes invités' : 'Mes participants'}</button></h2>
          <button type="button" className="spatial-dots" onClick={() => onOpenApp('contacts')} aria-label="Consulter les réponses">
            {dots.slice(0, 24).map(c => <i key={c.id} title={`${c.name} — ${c.attendance === 'confirmed' ? 'Confirmé' : c.attendance === 'pending' ? 'En attente' : 'Absent'}`} style={{background:c.attendance === 'confirmed' ? colors.green : c.attendance === 'pending' ? colors.pink : colors.gray}} />)}
            {dots.length > 24 && <span>+{dots.length-24}</span>}
            {!dots.length && <span>Aucune inscription</span>}
          </button>
          <p>{confirmed} confirmé{confirmed === 1 ? '' : 's'} · {pending} en attente{declined > 0 ? ` · ${declined} absent${declined === 1 ? '' : 's'}` : ''}</p>
        </section>
        <section className="spatial-card spatial-guide">
          <h2><span className="spatial-guide-icon"><Sparkles size={18} strokeWidth={2.2} /></span>Guide AIME</h2>
          <p>{pending > 0 ? `${pending} ${wedding ? 'invité' : 'participant'}${pending === 1 ? ' n’a' : 's n’ont'} pas répondu.` : nextTask ? nextTask.title : 'Vous êtes à jour.'}</p>
          <button className="spatial-primary" type="button" onClick={pending > 0 ? onReminder : () => onOpenApp(nextTask ? 'planning' : 'aime')}>{pending > 0 ? 'Préparer une relance' : nextTask ? 'Voir la prochaine étape' : 'Ouvrir le guide'}</button>
        </section>
      </div>
    </section>
  );
}
