import React, { useMemo, useState } from 'react';
import { Accessibility, CalendarClock, CheckCircle2, Circle, Clock, MapPin, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { TaskItem } from '../../types';
import { dateOffset, daysUntil, frDate, shortDate } from '../../lib/format';
import { Modal, FieldError, fieldClass, labelClass } from '../ui/Modal';

export function TasksApp({ variant = 'planning', focusId }: { variant?: 'planning' | 'logistics'; focusId?: number }) {
  const { tasks, workspace, addTask, updateTask, deleteTask } = useWorkspace();
  const [focusedId, setFocusedId] = useState(focusId);
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'doing' | 'done'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);

  const [form, setForm] = useState({
    title: '',
    due_date: workspace?.event_date ? dateOffset(workspace.event_date, -30) : new Date().toISOString().slice(0, 10),
    category: variant === 'logistics' ? 'Logistique' : 'Organisation',
    owner: workspace?.owner_name || 'Équipe',
    priority: 'medium' as TaskItem['priority'],
  });

  const isLogistics = variant === 'logistics';
  const baseTasks = useMemo(() => {
    if (!isLogistics) return tasks;
    return tasks.filter((t) => /logistique|production|salle|transport|matériel|acces|accès/i.test(`${t.category} ${t.title}`));
  }, [tasks, isLogistics]);

  const filtered = (focusedId !== undefined ? tasks.filter(t => t.id === focusedId) : baseTasks).filter((t) => {
    if (focusedId !== undefined) return true;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (!isLogistics && categoryFilter !== 'all' && t.category !== categoryFilter) return false;
    return true;
  });

  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const progress = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const days = daysUntil(workspace?.event_date || '');
  const categories = Array.from(new Set(tasks.map((t) => t.category)));

  const cycleStatus = (t: TaskItem) => {
    const next = t.status === 'todo' ? 'doing' : t.status === 'doing' ? 'done' : 'todo';
    updateTask(t.id, { status: next }).catch(() => undefined);
  };

  const openAdd = () => {
    setError(null);
    setForm({
      title: '',
      due_date: workspace?.event_date ? dateOffset(workspace.event_date, -21) : new Date().toISOString().slice(0, 10),
      category: isLogistics ? 'Logistique' : 'Organisation',
      owner: workspace?.owner_name || 'Équipe',
      priority: 'medium' as TaskItem['priority'],
    });
    setModalOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.title.trim()) return setError('Le titre de la tâche est requis.');
    if (!form.due_date) return setError('Choisissez une échéance.');
    setSaving(true);
    try {
      await addTask({ ...form, title: form.title.trim(), status: 'todo' as TaskItem['status'] });
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’ajouter la tâche.');
    } finally {
      setSaving(false);
    }
  };

  const generateRetro = async () => {
    if (!workspace?.event_date) return;
    setGenerating(true);
    try {
      const plan = [
        { offset: -240, title: isLogistics ? 'Valider le plan d’accès PMR et les flux' : 'Fixer la vision et le budget global', category: isLogistics ? 'Logistique' : 'Organisation' },
        { offset: -180, title: isLogistics ? 'Réserver les navettes et le stationnement' : 'Réserver le lieu principal', category: isLogistics ? 'Transport' : 'Budget' },
        { offset: -120, title: 'Verrouiller la liste des participants', category: 'Organisation' },
        { offset: -90, title: isLogistics ? 'Commander signalétique et mobilier' : 'Confirmer le traiteur et le nombre de repas', category: isLogistics ? 'Matériel' : 'Budget' },
        { offset: -45, title: 'Envoyer les invitations et ouvrir le RSVP', category: 'Communication' },
        { offset: -14, title: 'Écrire le déroulé minute par minute', category: 'Logistique' },
        { offset: -3, title: 'Envoyer le brief final à tous les prestataires', category: 'Logistique' },
        { offset: -1, title: 'Installer la signalétique et les tables', category: 'Logistique' },
      ];
      const items = plan
        .filter((p) => !tasks.some((t) => t.title.toLowerCase() === p.title.toLowerCase()))
        .map((p) => ({
          title: p.title,
          due_date: dateOffset(workspace.event_date, p.offset),
          category: p.category,
          owner: workspace.owner_name || 'Équipe',
          status: 'todo' as TaskItem['status'],
          priority: (p.offset >= -30 ? 'high' : 'medium') as TaskItem['priority'],
          linked_app: 'planning',
        }));
      if (items.length === 0) {
        openAdd();
      } else {
        await addTask({ items });
      }
    } finally {
      setGenerating(false);
    }
  };

  const accessNeedsContactsCount = 0;
  void accessNeedsContactsCount;

  return (
    <div data-app-context={isLogistics ? 'logistics' : 'planning'} className="space-y-5">
      {focusedId !== undefined && <button type="button" className="ud-return-list" onClick={() => setFocusedId(undefined)}>← Toutes les tâches</button>}
      {focusedId === undefined && <><div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-[#6e6e73]">{isLogistics ? 'Production & logistique terrain' : 'Progression du rétroplanning'}</p>
              <p className="sf-title mt-1 text-[26px] text-[#1d1d1f]">{doneCount} / {tasks.length} étapes terminées</p>
            </div>
            <div className={`rounded-2xl px-4 py-2.5 text-right ${days !== null && days >= 0 ? 'bg-[#0071e3]/8 text-[#0071e3]' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}>
              <p className="text-[22px] font-bold leading-none">{days !== null ? (days >= 0 ? `J-${days}` : `J+${Math.abs(days)}`) : '—'}</p>
              <p className="mt-1 text-[11px] font-medium">{frDate(workspace?.event_date, { day: 'numeric', month: 'short' })}</p>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#ececf0]">
            <div className="h-full rounded-full bg-[#8b72ff] transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
          {isLogistics && (
            <div className="mt-4 grid grid-cols-1 gap-2 rounded-2xl bg-[#f5f5f7] p-3 text-[12px] text-[#424245] sm:grid-cols-2">
              <p className="flex items-start gap-2"><MapPin size={14} className="mt-0.5 shrink-0 text-[#0071e3]" /> {workspace?.location}</p>
              <p className="flex items-start gap-2"><Accessibility size={14} className="mt-0.5 shrink-0 text-emerald-600" /> {workspace?.profile?.access_notes || 'Infos d’accès synchronisées'}</p>
            </div>
          )}
        </div>

        <details className="aime-collection-options lg:col-span-4"><summary>Générer le rétroplanning</summary>
        <div className="flex flex-col justify-center rounded-[24px] bg-white p-5 lg:col-span-4">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#ea580c]"><CalendarClock size={15} /> Jalons automatiques</p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#6e6e73]">8 jalons à partir du {frDate(workspace?.event_date, { day: 'numeric', month: 'short' })}.</p>
          <button
            type="button"
            onClick={generateRetro}
            disabled={generating}
            className="mt-3 rounded-full bg-white px-4 py-2 text-[12.5px] font-semibold text-[#1d1d1f] shadow-sm transition hover:shadow"
            data-aime-label="Générer les jalons du rétroplanning"
          >
            {generating ? 'Génération…' : 'Générer les jalons'}
          </button>
        </div>
        </details>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['all', 'Toutes'],
            ['todo', 'À faire'],
            ['doing', 'En cours'],
            ['done', 'Terminées'],
          ] as const).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition ${statusFilter === val ? 'bg-[#1d1d1f] text-white' : 'bg-white text-[#6e6e73] ring-1 ring-black/8'}`}
            >
              {lbl}
            </button>
          ))}
          {!isLogistics && (
            <select
              aria-label="Filtrer par catégorie"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="ml-1 rounded-full bg-white px-3 py-1.5 text-[12px] text-[#1d1d1f] ring-1 ring-black/8 outline-none"
            >
              <option value="all">Toutes catégories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
        <button type="button" onClick={openAdd} className="apple-pill inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px]">
          <Plus size={14} /> Nouvelle tâche
        </button>
      </div>

      </>}
      {/* Tasks timeline */}
      <div className={focusedId === undefined ? "aime-collection-grid" : "space-y-2.5"}>
        {filtered.map((t) => {
          const overdue = t.status !== 'done' && days !== null && new Date(`${t.due_date}T23:59:59`).getTime() < Date.now();
          if (focusedId === undefined) return <button key={t.id} type="button" className="aime-collection-tile" onClick={()=>setFocusedId(t.id)}>
            <span className="aime-tile-icon">{t.status==='done'?<CheckCircle2 size={20}/>:<CalendarClock size={20}/>}</span>
            <strong>{t.title}</strong><small>{t.category} · {shortDate(t.due_date)}</small>
            <span className="aime-tile-status" data-status={overdue?'overdue':t.status}><i/>{t.status==='done'?'Terminée':overdue?'En retard':t.status==='doing'?'En cours':'À faire'}</span>
          </button>;
          return (
            <div key={t.id} className="ud-task-card flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-black/[0.06] transition hover:ring-[#0071e3]/25">
              <button
                type="button"
                onClick={() => cycleStatus(t)}
                className="icon-only flex items-center gap-2 rounded-full"
                aria-label={`Changer le statut de ${t.title} (actuellement ${t.status})`}
                title="Cliquer pour faire avancer le statut"
              >
                {t.status === 'done' ? (
                  <CheckCircle2 size={22} className="text-emerald-500" />
                ) : t.status === 'doing' ? (
                  <Clock size={22} className="text-[#0071e3]" />
                ) : (
                  <Circle size={22} className="text-[#d2d2d7]" />
                )}
              </button>
              <div className="min-w-[180px] flex-1">
                <p className={`text-[14px] font-semibold ${t.status === 'done' ? 'text-[#86868b] line-through' : 'text-[#1d1d1f]'}`}>{t.title}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#6e6e73]">
                  <span className="rounded-md bg-[#f5f5f7] px-1.5 py-0.5 font-medium">{t.category}</span>
                  <span>Responsable : {t.owner}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => cycleStatus(t)}
                className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition ${
                  t.status === 'done'
                    ? 'bg-emerald-50 text-emerald-700'
                    : t.status === 'doing'
                    ? 'bg-blue-50 text-[#0071e3]'
                    : overdue
                    ? 'bg-red-50 text-red-700'
                    : 'bg-[#f5f5f7] text-[#1d1d1f]'
                }`}
                data-aime-label={`Statut de la tâche ${t.title}`}
              >
                {t.status === 'done' ? 'Terminée' : t.status === 'doing' ? 'En cours' : overdue ? `En retard · ${shortDate(t.due_date)}` : shortDate(t.due_date)}
              </button>
              {confirmDelete === t.id ? (
                <button type="button" onClick={() => deleteTask(t.id).catch(() => undefined).finally(() => setConfirmDelete(null))} className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Confirmer
                </button>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(t.id)} className="icon-only rounded-full p-1.5 text-[#86868b] hover:bg-red-50 hover:text-red-600" aria-label={`Supprimer ${t.title}`}>
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-2xl bg-white px-6 py-10 text-center ring-1 ring-black/[0.06]">
            <CalendarClock size={28} className="mx-auto text-[#0071e3]" />
            <p className="mt-2 text-[15px] font-semibold text-[#1d1d1f]">Rien dans cette vue</p>
            <p className="mt-1 text-[13px] text-[#6e6e73]">Ajoutez une tâche ou générez automatiquement les jalons du rétroplanning.</p>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nouvelle tâche" subtitle="Elle apparaît aussitôt dans le rétroplanning et dans les recommandations d’AIME.">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="task-title" className={labelClass}>Titre de la tâche *</label>
            <input id="task-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldClass} placeholder="Ex. Réserver les navettes de retour" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="task-date" className={labelClass}>Échéance *</label>
              <input id="task-date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="task-cat" className={labelClass}>Catégorie</label>
              <input id="task-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={fieldClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="task-owner" className={labelClass}>Responsable</label>
              <input id="task-owner" value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="task-prio" className={labelClass}>Priorité</label>
              <select id="task-prio" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TaskItem['priority'] })} className={fieldClass}>
                <option value="low">Basse</option>
                <option value="medium">Normale</option>
                <option value="high">Haute</option>
              </select>
            </div>
          </div>
          <FieldError message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-full bg-[#f5f5f7] px-5 py-2.5 text-[14px] font-medium">Annuler</button>
            <button type="submit" disabled={saving} className="apple-pill px-5 py-2.5 text-[14px]">{saving ? 'Ajout…' : 'Ajouter la tâche'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
