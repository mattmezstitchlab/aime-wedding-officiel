import React, { useState } from 'react';
import { ArrowUpRight, CalendarCheck2, Link2, Mail, Wallet } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { AimeComposer, AimeMessageList, AimeOrbVisual } from '../AimeAssistant';
import type { AppId } from '../../types';
import { eur } from '../../lib/format';

export function AimeSection() {
  const { reportContext, aimeContext, guidance, budgetItems, contacts, tasks, vendors, requestOpenApp, workspace } = useWorkspace();
  const [selectedTile, setSelectedTile] = useState<string>('budget-demo');

  const budgetCommitted = budgetItems.reduce((s, b) => s + Number(b.committed), 0);
  const pendingRsvp = contacts.filter((c) => c.attendance === 'pending').length;
  const openTasks = tasks.filter((t) => t.status !== 'done').length;
  const booked = vendors.filter((v) => v.status === 'booked').length;

  const tiles: { key: string; label: string; icon: React.ComponentType<{ size?: number; className?: string }>; value: string; sub: string; appId: AppId; color: string }[] = [
    { key: 'budget-demo', label: 'Budget', icon: Wallet, value: eur(budgetCommitted), sub: `${budgetItems.length} postes · enveloppe ${eur(Number(workspace?.budget_total || 0))}`, appId: 'budget', color: 'text-emerald-600 bg-emerald-50' },
    { key: 'rsvp-demo', label: 'Invitations', icon: Mail, value: `${pendingRsvp} sans réponse`, sub: `${contacts.filter((c) => c.attendance === 'confirmed').length} présences confirmées`, appId: 'contacts', color: 'text-rose-600 bg-rose-50' },
    { key: 'vendors-demo', label: 'Prestataires', icon: Link2, value: `${booked} confirmés`, sub: `${vendors.length - booked} en cours de comparaison`, appId: 'vendors', color: 'text-blue-600 bg-blue-50' },
    { key: 'planning-demo', label: 'Planning', icon: CalendarCheck2, value: `${openTasks} à faire`, sub: `Date clé : ${workspace?.event_date || '—'}`, appId: 'planning', color: 'text-orange-600 bg-orange-50' },
  ];

  return (
    <section id="aime" className="scroll-mt-0 bg-white py-16 sm:py-28">
      <div className="mx-auto max-w-[1024px] px-6 text-center">
        <div className="mx-auto flex w-fit items-center gap-2.5">
          <AimeOrbVisual size={36} active />
          <span className="aime-gradient-text text-[26px] font-bold tracking-tight">AIME</span>
        </div>
        <h2 className="sf-headline mt-5 text-[40px] text-[#1d1d1f] sm:text-[64px]">
          L’intelligence qui vous suit.
          <br />
          Pas l’inverse.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-[19px] leading-relaxed text-[#6e6e73] sm:text-[23px]">
          AIME voit où vous cliquez. Il comprend ce que vous faites. Et il vous guide, au bon moment, dans des mots simples.
        </p>
      </div>

      <div className="mx-auto mt-12 max-w-[1180px] px-4 sm:px-6">
        <div className="rounded-[36px] bg-[#f5f5f7] p-4 sm:rounded-[48px] sm:p-10">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Clickable playground */}
            <div className="space-y-4 lg:col-span-6">
              <p className="text-[13px] font-semibold text-[#6e6e73]">Cliquez sur une carte ci-dessous. Observez AIME réagir.</p>
              <div className="grid grid-cols-2 gap-3">
                {tiles.map((t) => {
                  const active = selectedTile === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setSelectedTile(t.key);
                        reportContext(`Carte ${t.label} (démo AIME)`, t.key, `${t.value} · ${t.sub}`, t.appId);
                      }}
                      className={`rounded-[24px] bg-white p-4 text-left transition-all sm:p-5 ${
                        active ? 'ring-2 ring-[#0071e3] shadow-lg scale-[1.02]' : 'ring-1 ring-black/[0.05] hover:shadow-md'
                      }`}
                      data-aime-label={t.label}
                    >
                      <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${t.color}`}>
                        <t.icon size={19} />
                      </span>
                      <p className="mt-3 text-[13px] font-semibold text-[#6e6e73]">{t.label}</p>
                      <p className="mt-0.5 text-[18px] font-bold tracking-tight text-[#1d1d1f] sm:text-[20px]">{t.value}</p>
                      <p className="mt-1 text-[11px] leading-snug text-[#6e6e73]">{t.sub}</p>
                    </button>
                  );
                })}
              </div>

              {/* Context reaction bubble */}
              <div className="soft-in rounded-[24px] bg-white/90 p-5 shadow-sm ring-1 ring-black/[0.04]" key={aimeContext.updatedAt}>
                <div className="flex items-center gap-2">
                  <AimeOrbVisual size={26} active />
                  <p className="text-[12px] font-bold text-[#7c3aed]">AIME réagit à : « {aimeContext.label} »</p>
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-[#1d1d1f]">{guidance}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {tiles.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => requestOpenApp(t.appId)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-medium transition ${selectedTile === t.key ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#0071e3] hover:bg-blue-50'}`}
                    >
                      Ouvrir {t.label} dans le bureau <ArrowUpRight size={12} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live chat with DB-backed AIME */}
            <div className="flex h-[540px] flex-col overflow-hidden rounded-[28px] bg-white shadow-xl ring-1 ring-black/[0.05] lg:col-span-6">
              <div className="flex items-center justify-between border-b border-black/6 bg-[#f5f5f7] px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <AimeOrbVisual size={32} />
                  <div>
                    <p className="text-[14px] font-semibold text-[#1d1d1f]">Discuter avec AIME</p>
                    <p className="text-[11px] text-[#6e6e73]">Relié aux vraies données de « {workspace?.name || '…'} »</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-700">En ligne</span>
              </div>
              <AimeMessageList />
              <AimeComposer />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
