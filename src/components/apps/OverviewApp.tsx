import React from 'react';
import { ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, Download, ExternalLink, Heart, Users, Zap } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { AppId } from '../../types';
import { daysUntil, downloadIcs, eur, frDate, timeAgo } from '../../lib/format';

export function OverviewApp({ onOpenApp }: { onOpenApp: (id: AppId) => void }) {
  const { workspace, budgetItems, contacts, tasks, vendors, events, mode, openPublicInvite, openCreditSimulator, reportContext, isDemoSandbox, error, loading } = useWorkspace();
  const planned = budgetItems.reduce((s, b) => s + Number(b.planned), 0);
  const committed = budgetItems.reduce((s, b) => s + Number(b.committed), 0);
  const budgetTotal = Number(workspace?.budget_total || planned);
  const confirmed = contacts.filter((c) => c.attendance === 'confirmed').length;
  const pending = contacts.filter((c) => c.attendance === 'pending').length;
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const bookedVendors = vendors.filter((v) => v.status === 'booked').length;
  const days = daysUntil(workspace?.event_date || '');
  const rsvpPct = contacts.length ? Math.round((confirmed / contacts.length) * 100) : 0;
  const budgetPct = budgetTotal ? Math.min(100, Math.round((committed / budgetTotal) * 100)) : 0;
  const taskPct = tasks.length ? Math.round((doneTasks / tasks.length) * 100) : 0;

  const cards = [
    {
      id: 'budget' as AppId,
      label: mode === 'wedding' ? 'Budget du mariage' : 'Budget du projet',
      value: eur(budgetTotal),
      sub: `${eur(committed)} engagés · ${eur(Math.max(0, budgetTotal - committed))} disponibles`,
      pct: budgetPct,
      color: '#10b981',
      icon: Zap,
    },
    {
      id: 'contacts' as AppId,
      label: mode === 'wedding' ? 'Invitations & RSVP' : 'Inscriptions & RSVP',
      value: `${confirmed} confirmé${confirmed > 1 ? 's' : ''}`,
      sub: `${pending} en attente · ${contacts.length} contacts au total`,
      pct: rsvpPct,
      color: '#f43f5e',
      icon: Users,
    },
    {
      id: 'planning' as AppId,
      label: 'Rétroplanning',
      value: `${taskPct} % avancé`,
      sub: `${doneTasks} terminée${doneTasks > 1 ? 's' : ''} sur ${tasks.length} tâches`,
      pct: taskPct,
      color: '#f97316',
      icon: CheckCircle2,
    },
    {
      id: 'vendors' as AppId,
      label: mode === 'wedding' ? 'Prestataires' : 'Partenaires',
      value: `${bookedVendors} réservé${bookedVendors > 1 ? 's' : ''}`,
      sub: `${vendors.length - bookedVendors} en cours de décision`,
      pct: vendors.length ? Math.round((bookedVendors / vendors.length) * 100) : 0,
      color: '#0071e3',
      icon: Heart,
    },
  ];

  return (
    <div data-app-context="overview" className="space-y-5">
      {/* Visuel pleine largeur, sans filtre noir, texte sombre sur blanc */}
      <div className="w-full overflow-hidden rounded-[26px] border border-black/[0.06] bg-white">
        <img
          src={mode === 'wedding' ? '/images/hero-wedding.webp' : '/images/universal-team.webp'}
          alt={workspace?.name || 'Visuel de l’espace'}
          className="block h-44 w-full object-cover sm:h-52"
        />
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3 py-1 text-[11px] font-semibold text-[#0071e3]">
              <CheckCircle2 size={12} /> {isDemoSandbox ? 'Démonstration locale' : error || loading ? (error ? 'Connexion indisponible' : 'Connexion…') : 'Espace Mariage · Synchronisé'}
            </p>
            <h2 className="sf-headline mt-2.5 text-[28px] text-[#1d1d1f] sm:text-[36px]">{workspace?.name || 'Votre espace'}</h2>
            <p className="mt-1.5 flex items-center gap-2 text-[13.5px] text-[#6e6e73]">
              <CalendarDays size={15} /> {frDate(workspace?.event_date)} · {workspace?.location}
            </p>
          </div>
          <div className="rounded-3xl bg-[#f5f5f7] px-5 py-3.5 text-center text-[#1d1d1f]">
            <p className="text-[32px] font-bold leading-none tracking-tight">{days !== null && days >= 0 ? `J-${days}` : days !== null ? `J+${Math.abs(days)}` : '—'}</p>
            <p className="mt-1 text-[11px] text-[#6e6e73]">{days !== null && days >= 0 ? (mode === 'wedding' ? 'avant le grand jour' : 'avant le rendez-vous') : 'date clé'}</p>
          </div>
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onOpenApp(c.id)}
            className="group rounded-[24px] bg-white p-5 text-left ring-1 ring-black/[0.06] transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-[#0071e3]/30"
            data-aime-label={`Ouvrir ${c.label}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[#6e6e73]">{c.label}</span>
              <ArrowUpRight size={16} className="text-[#86868b] transition group-hover:text-[#0071e3]" />
            </div>
            <p className="sf-title mt-2 text-[26px] text-[#1d1d1f]">{c.value}</p>
            <p className="mt-1 text-[12px] text-[#6e6e73]">{c.sub}</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#ececf0]">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${c.pct}%`, background: c.color }} />
            </div>
          </button>
        ))}
      </div>

      {/* Quick actions & journal */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06] lg:col-span-5">
          <h4 className="text-[14px] font-semibold text-[#1d1d1f]">Actions rapides</h4>
          <div className="mt-3 space-y-2">
            <button type="button" onClick={() => openPublicInvite()} className="flex w-full items-center justify-between rounded-xl bg-[#f5f5f7] px-3.5 py-3 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]">
              <span className="flex items-center gap-2"><ExternalLink size={14} className="text-[#0071e3]" /> Ouvrir la vue invité sans compte</span>
              <ArrowRight size={13} />
            </button>
            <button type="button" onClick={openCreditSimulator} className="flex w-full items-center justify-between rounded-xl bg-[#f5f5f7] px-3.5 py-3 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]">
              <span className="flex items-center gap-2"><Zap size={14} className="text-emerald-600" /> Simuler un financement à crédit</span>
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => workspace && downloadIcs({ title: workspace.name, date: workspace.event_date, location: workspace.location, description: workspace.profile?.welcome_message || '' })}
              className="flex w-full items-center justify-between rounded-xl bg-[#f5f5f7] px-3.5 py-3 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
            >
              <span className="flex items-center gap-2"><Download size={14} className="text-amber-600" /> Ajouter la date au calendrier (.ics)</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        <div className="rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06] lg:col-span-7">
          <div className="flex items-center justify-between">
            <h4 className="text-[14px] font-semibold text-[#1d1d1f]">Dernières propagations</h4>
            <button type="button" onClick={() => onOpenApp('causality')} className="text-[12px] font-medium text-[#0071e3] hover:underline" onClickCapture={() => reportContext('Journal de causalité', 'journal', undefined, 'causality')}>
              Tout voir
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {events.slice(0, 3).map((ev) => (
              <div key={ev.id} className="rounded-xl bg-[#f5f5f7] px-3 py-2.5 text-[12px]">
                <p className="text-[#1d1d1f]">{ev.summary}</p>
                <p className="mt-0.5 text-[10.5px] text-[#6e6e73]">{ev.source_app} · {timeAgo(ev.created_at)}</p>
              </div>
            ))}
            {events.length === 0 && <p className="text-[12px] text-[#6e6e73]">Les propagations apparaîtront ici dès votre première modification.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
