import React from 'react';
import { ArrowUpRight, Download, Lock, ShieldCheck } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { SeatingChart } from '../SeatingChart';
import { downloadCsv } from '../../lib/format';

export function PromoBento() {
  const { contacts, openPublicInvite, requestOpenApp, media, workspace } = useWorkspace();
  const confirmed = contacts.filter((c) => c.attendance === 'confirmed').length;
  const pct = contacts.length ? Math.round((confirmed / contacts.length) * 100) : 0;

  return (
    <section className="bg-white py-12 sm:py-20">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* RSVP tile */}
          <div className="flex flex-col justify-between overflow-hidden rounded-[36px] bg-[#f5f5f7] pt-12 text-center">
            <div className="px-6">
              <h3 className="sf-headline text-[32px] text-[#1d1d1f] sm:text-[40px]">Qui vient ?
                <br />La réponse arrive seule.</h3>
              <p className="mt-3 text-[17px] text-[#6e6e73]">Un lien sans compte. Deux boutons. Et tout est propagé.</p>
              <button type="button" onClick={() => openPublicInvite()} className="apple-link mt-4 inline-flex items-center gap-1 text-[17px]">
                Ouvrir la vue invité <ArrowUpRight size={16} />
              </button>
            </div>
            <div className="mx-auto mt-10 mb-8 w-full max-w-sm rounded-t-[28px] bg-white p-6 shadow-[0_-8px_30px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.05]">
              <div className="flex items-end justify-between text-left">
                <div>
                  <p className="text-[12px] font-semibold text-rose-500">RSVP EN DIRECT</p>
                  <p className="sf-headline mt-1 text-[44px] text-[#1d1d1f]">{pct}%</p>
                </div>
                <p className="text-[13px] font-medium text-[#6e6e73]">{confirmed} / {contacts.length} réponses positives</p>
              </div>
              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#ececf0]">
                <div className="h-full rounded-full bg-[#ff5a5f] transition-all duration-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-5 flex flex-wrap justify-center gap-1.5">
                {contacts.slice(0, 7).map((c) => (
                  <span key={c.id} className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium ${c.attendance === 'confirmed' ? 'bg-emerald-50 text-emerald-700' : c.attendance === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-[#f5f5f7] text-[#6e6e73]'}`}>
                    {c.name.split(' ')[0]}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Seating tile */}
          <div className="overflow-hidden rounded-[36px] bg-[#f5f5f7] pt-12 text-center">
            <div className="px-6">
              <h3 className="sf-headline text-[32px] text-[#1d1d1f] sm:text-[40px]">Les tables s’organisent.
                <br />Les conversations aussi.</h3>
              <p className="mt-3 text-[17px] text-[#6e6e73]">Sélectionnez un prénom, puis une table.</p>
              <button type="button" onClick={() => requestOpenApp('seating')} className="apple-link mt-4 inline-flex items-center gap-1 text-[17px]">
                Ouvrir le plan complet <ArrowUpRight size={16} />
              </button>
            </div>
            <div className="mx-5 mt-8 mb-6 rounded-[26px] bg-white p-4 shadow-sm ring-1 ring-black/[0.05] sm:mx-8">
              <SeatingChart mini />
            </div>
          </div>

          {/* Album tile */}
          <div className="overflow-hidden rounded-[36px] bg-[#f5f5f7] pt-12 text-center">
            <div className="px-6">
              <h3 className="sf-headline text-[32px] text-[#1d1d1f] sm:text-[40px]">Tous les regards.
                <br />Un seul album.</h3>
              <p className="mt-3 text-[17px] text-[#6e6e73]">Les invités partagent leurs photos sans application à installer.</p>
              <button type="button" onClick={() => requestOpenApp('album')} className="apple-link mt-4 inline-flex items-center gap-1 text-[17px]">
                Partager et voir les photos <ArrowUpRight size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 p-6 sm:p-8">
              {[
                media[0]?.url || '/images/album-table.jpg',
                media[1]?.url || '/images/album-bouquet.jpg',
                media[2]?.url || '/images/album-rings.jpg',
                media[3]?.url || '/images/album-cake.jpg',
              ].map((src, i) => (
                <img key={i} src={src} alt="Souvenir partagé dans l’album" className={`w-full rounded-2xl object-cover shadow-sm ${i % 2 === 1 ? 'translate-y-3' : ''} h-32 sm:h-40`} loading="lazy" />
              ))}
            </div>
          </div>

          {/* Privacy & control tile */}
          <div className="flex flex-col justify-between overflow-hidden rounded-[36px] bg-[#f5f5f7] pt-12 text-center">
            <div className="px-6">
              <h3 className="sf-headline text-[32px] text-[#1d1d1f] sm:text-[40px]">Vos données.
                <br />Votre maison.</h3>
              <p className="mt-3 mx-auto max-w-md text-[17px] leading-relaxed text-[#6e6e73]">Votre espace est persistant, exportable à tout moment et n’est jamais revendu. Vous gardez la main.</p>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'mon-espace-un-export.csv',
                    ['Type', 'Nom', 'Information 1', 'Information 2'],
                    [
                      ...contacts.map((c) => ['Contact', c.name, c.email || '', c.attendance]),
                    ]
                  )
                }
                className="apple-link mt-4 inline-flex items-center gap-1 text-[17px]"
              >
                Exporter vos contacts <Download size={15} />
              </button>
            </div>
            <div className="relative mt-10 flex justify-center pb-12">
              <div className="relative flex h-36 w-36 items-center justify-center rounded-full bg-white shadow-[0_20px_50px_rgba(0,113,227,0.12)] ring-1 ring-black/5">
                <ShieldCheck size={58} strokeWidth={1.4} className="text-[#0071e3]" />
                <div className="absolute -right-3 -bottom-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1d1d1f] text-white shadow-lg">
                  <Lock size={20} />
                </div>
              </div>
              <p className="absolute bottom-2 text-[11.5px] text-[#6e6e73]">Espace « {workspace?.name || ''} » · Stockage sécurisé</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
