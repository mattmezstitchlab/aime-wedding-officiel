import React, { useMemo, useState } from 'react';
import { Check, Plus, UserCheck, Users } from 'lucide-react';
import { usePanelSurface } from './ui/PanelSurface';
import { useWorkspace } from '../contexts/WorkspaceContext';

export function SeatingChart({ mini = false }: { mini?: boolean }) {
  const { contacts, updateContact, workspace, mode } = useWorkspace();
  const panel = usePanelSurface();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const confirmed = useMemo(() => contacts.filter((c) => c.attendance === 'confirmed'), [contacts]);
  const maxTable = useMemo(() => Math.max(5, ...contacts.map((c) => Number(c.table_number || 1))), [contacts]);
  const tables = panel ? [...new Set(contacts.map(c => Number(c.table_number || 1)))].filter(n => Number.isInteger(n) && n > 0).sort((a,b) => a-b) : Array.from({ length: Math.min(10, maxTable) }, (_, i) => i + 1);

  const moveGuest = async (contactId: number, tableNumber: number) => {
    setBusyId(contactId);
    try {
      await updateContact(contactId, { table_number: tableNumber });
      setSelectedId(null);
    } catch {
      // Error toast handled by context.
    } finally {
      setBusyId(null);
    }
  };

  const visibleContacts = mini ? contacts.slice(0, 12) : contacts;
  const tableList = mini ? [1, 2, 3, 4] : tables;

  return (
    <div data-app-context="seating" className={mini ? '' : 'space-y-5'}>
      {!mini && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f5f5f7] px-4 py-3">
          <div className="flex items-center gap-3 text-[13px]">
            <Users size={18} className="text-[#6366f1]" />
            <span className="font-medium text-[#1d1d1f]">
              {confirmed.length} {mode === 'wedding' ? 'invités confirmés' : 'participants confirmés'} · {tables.length} tables {panel ? 'attribuées' : ''}
            </span>
          </div>
          <span className="text-[12px] text-[#6e6e73]">
            {selectedId ? 'Choisissez une table ci-dessous pour placer la personne' : 'Sélectionnez une personne, puis cliquez sur une table'}
          </span>
        </div>
      )}

      {/* People chips */}
      <div className="flex flex-wrap gap-1.5">
        {visibleContacts.map((c) => {
          const active = selectedId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(active ? null : c.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                active
                  ? 'bg-[#0071e3] text-white shadow-md ring-4 ring-[#0071e3]/20'
                  : c.attendance === 'confirmed'
                  ? 'bg-white text-[#1d1d1f] ring-1 ring-black/10 hover:ring-[#0071e3]/40'
                  : 'bg-[#f5f5f7] text-[#6e6e73] ring-1 ring-transparent hover:bg-[#e8e8ed]'
              }`}
              data-aime-label={`${c.name}, table ${c.table_number}`}
            >
              {active && <Check size={12} />}
              {panel ? c.name : c.name.split(' ')[0]}
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-black/5 text-[#6e6e73]'}`}>
                T{c.table_number || 1}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tables */}
      <div className={`grid gap-3 ${mini ? 'grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5'}`}>
        {tableList.map((t) => {
          const seated = contacts.filter((c) => Number(c.table_number || 1) === t);
          const capacity = mode === 'wedding' ? 10 : 12;
          const isFull = seated.length >= capacity;
          return (
            <button
              key={t}
              type="button"
              disabled={Boolean(busyId) || (!selectedId && mini)}
              onClick={() => {
                if (selectedId) moveGuest(selectedId, t);
              }}
              className={`group flex flex-col items-center rounded-[20px] border p-3 text-center transition ${
                selectedId
                  ? 'cursor-pointer border-black/8 bg-white hover:border-[#0071e3] hover:scale-[1.03]'
                  : 'border-black/8 bg-white'
              }`}
              aria-label={`Table ${t}, ${seated.length} personnes`}
              data-aime-label={`Table ${t}`}
            >
              <div className={`flex h-11 w-11 items-center justify-center rounded-full text-[14px] font-semibold shadow-inner transition ${selectedId ? 'bg-[#f5f5f7] text-[#1d1d1f] group-hover:bg-[#0071e3] group-hover:text-white' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}>
                {t}
              </div>
              {!mini && (
                <>
                  <p className="mt-2 text-[11px] font-medium text-[#6e6e73]">Table {t} · {seated.length}{panel ? ' pers.' : '/' + capacity}</p>
                  <div className="mt-2 flex min-h-[40px] flex-wrap justify-center gap-1">
                    {seated.slice(0, 6).map((c) => (
                      <span key={c.id} className="max-w-full truncate rounded-md bg-[#f5f5f7] px-1.5 py-0.5 text-[10px] text-[#1d1d1f]">
                        {panel ? c.name : c.name.split(' ')[0]}
                      </span>
                    ))}
                    {seated.length > 6 && <span className="text-[10px] text-[#6e6e73]">+{seated.length - 6}</span>}
                  </div>
                  {!panel && isFull && <span className="mt-1 text-[10px] font-semibold text-amber-600">Table complète</span>}
                </>
              )}
              {mini && <p className="mt-1.5 text-[11px] font-medium text-[#6e6e73]">Table {t}</p>}
            </button>
          );
        })}
        {!mini && selectedId && (
          <button
            type="button"
            onClick={() => moveGuest(selectedId, panel ? Math.max(0, ...tables) + 1 : maxTable + 1)}
            className="flex min-h-[150px] flex-col items-center justify-center rounded-[20px] border border-dashed border-[#0071e3]/40 bg-white p-3 text-[#0071e3] transition hover:bg-[#0071e3]/5"
            data-aime-label="Créer une nouvelle table"
          >
            <Plus size={22} />
            <span className="mt-1.5 text-[12px] font-semibold">Nouvelle table</span>
          </button>
        )}
      </div>

      {!mini && (
        <p className="flex items-center gap-2 text-[12px] text-[#6e6e73]">
          <UserCheck size={14} className="text-emerald-600" />
          Effectif maître : {workspace?.headcount || 0} · Les changements de table sont enregistrés et répercutés dans le brief salle.
        </p>
      )}
    </div>
  );
}
