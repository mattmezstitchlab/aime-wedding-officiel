import React, { useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, Check, CheckCircle2, Copy, Download, FileText, Mail, Printer, Send, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Vendor, VendorStatus } from '../../types';
import { downloadCsv, eur, frDate, vendorStatusLabel } from '../../lib/format';
import { PanelDetails } from '../ui/PanelSurface';
import { Modal, FieldError, fieldClass, labelClass } from '../ui/Modal';

export function VendorsApp({ initialTab = 'list', focusId }: { initialTab?: 'list' | 'briefs' | 'contracts'; focusId?: number }) {
  const {
    vendors, budgetItems, workspace, mode, contacts, addVendor, updateVendor, deleteVendor, notify, reportContext,
  } = useWorkspace();
  const [focusedId, setFocusedId] = useState(focusId);
  const [tab, setTab] = useState<'list' | 'briefs' | 'contracts'>(initialTab);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [customBrief, setCustomBrief] = useState('');
  const [useCustom, setUseCustom] = useState(false);

  const [form, setForm] = useState<{ name: string; category: string; budget_category: string; contact_name: string; email: string; phone: string; quoted_amount: string; status: VendorStatus; notes: string; next_action: string }>({
    name: '', category: '', budget_category: '', contact_name: '', email: '', phone: '', quoted_amount: '1500', status: 'shortlist', notes: '', next_action: '',
  });

  useEffect(() => setTab(initialTab), [initialTab]);

  const booked = useMemo(() => vendors.filter((v) => v.status === 'booked'), [vendors]);
  const bookedTotal = booked.reduce((s, v) => s + Number(v.quoted_amount || 0), 0);
  const quotedTotal = vendors.reduce((s, v) => s + Number(v.quoted_amount || 0), 0);

  const dietarySummary = useMemo(() => {
    const map = new Map<string, number>();
    contacts.filter((c) => c.attendance === 'confirmed' && c.dietary).forEach((c) => {
      const key = c.dietary!.trim();
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map.size ? Array.from(map.entries()).map(([k, n]) => `${n} × ${k}`).join(', ') : 'aucune signalée à ce jour';
  }, [contacts]);

  const autoBrief = useMemo(() => {
    const targetNames = selectedIds.length ? vendors.filter((v) => selectedIds.includes(v.id)).map((v) => v.name).join(', ') : 'l’équipe';
    return (
      `Bonjour ${targetNames},\n\n` +
      `Voici le brief synchronisé pour ${workspace?.name || 'notre événement'} :\n\n` +
      `• Date : ${frDate(workspace?.event_date)}\n` +
      `• Lieu : ${workspace?.location || 'À confirmer'}\n` +
      `• Effectif estimé : ${workspace?.headcount || 0} personnes\n` +
      `• Programme : ${workspace?.profile?.program_note || 'Cérémonie, cocktail et réception'}\n` +
      (mode === 'wedding' ? `• Dress code : ${workspace?.profile?.dress_code || 'Tenue élégante'}\n` : '') +
      `• Contraintes alimentaires confirmées : ${dietarySummary}\n` +
      `• Accessibilité & accueil : ${workspace?.profile?.access_notes || 'Accès de plain-pied et référent disponible'}\n\n` +
      `Merci de nous confirmer votre disponibilité et vos conditions pour cette date.\n\n` +
      `Bien cordialement,\n${workspace?.owner_name || workspace?.name || ''}\n${workspace?.profile?.contact_email || ''}`
    );
  }, [workspace, selectedIds, vendors, dietarySummary, mode]);

  const briefText = useCustom ? customBrief : autoBrief;

  const openAdd = () => {
    setEditing(null);
    setError(null);
    const firstCat = budgetItems[0]?.category || 'Lieu & réception';
    setForm({ name: '', category: firstCat, budget_category: firstCat, contact_name: '', email: '', phone: '', quoted_amount: '1500', status: 'shortlist', notes: '', next_action: 'Demander un devis' });
    setModalOpen(true);
  };

  const openEdit = (v: Vendor) => {
    setEditing(v);
    setError(null);
    setForm({
      name: v.name, category: v.category, budget_category: v.budget_category || v.category,
      contact_name: v.contact_name || '', email: v.email || '', phone: v.phone || '',
      quoted_amount: String(v.quoted_amount || 0), status: v.status, notes: v.notes || '', next_action: v.next_action || '',
    });
    setModalOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim()) return setError('Le nom du prestataire ou partenaire est requis.');
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError('Vérifiez l’adresse e-mail saisie.');
    setSaving(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        status: form.status as VendorStatus,
        quoted_amount: Math.max(0, Number(form.quoted_amount) || 0),
      };
      if (editing) await updateVendor(editing.id, payload);
      else await addVendor(payload);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (v: Vendor, status: VendorStatus) => {
    if (v.status === status) return;
    try {
      await updateVendor(v.id, { status });
      if (status === 'booked' && v.status !== 'booked') {
        notify(`${v.name} réservé : ${eur(Number(v.quoted_amount))} propagés au budget engagé.`, 'success');
      }
    } catch {
      // Toast handled in context
    }
  };

  const copyBrief = async () => {
    try {
      await navigator.clipboard.writeText(briefText);
      notify('Brief copié. Il contient déjà votre date, votre lieu et votre effectif.', 'success');
    } catch {
      notify('Impossible de copier automatiquement. Sélectionnez le texte.', 'error');
    }
  };

  const downloadTxt = () => {
    const blob = new Blob([briefText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'brief-synchronise.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const recipientEmails = (selectedIds.length ? vendors.filter((v) => selectedIds.includes(v.id)) : vendors)
    .map((v) => v.email)
    .filter(Boolean)
    .join(',');

  return (
    <div data-app-context="vendors" className="space-y-5">
      {focusedId !== undefined && <button type="button" className="ud-return-list" onClick={() => {setFocusedId(undefined);setTab("list");}}>← Tous les prestataires</button>}
      {focusedId === undefined && <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-full bg-[#e8e8ed]/80 p-1">
          {([
            ['list', mode === 'wedding' ? `Prestataires (${vendors.length})` : `Partenaires (${vendors.length})`],
            ['briefs', 'Briefs synchronisés'],
            ['contracts', `Contrats & engagements (${booked.length})`],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)} aria-pressed={tab === id}
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${tab === id ? 'bg-white text-[#1d1d1f] shadow-sm' : 'text-[#6e6e73] hover:text-[#1d1d1f]'}`}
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
                'prestataires-comparatif.csv',
                ['Nom', 'Catégorie', 'Statut', 'Devis (EUR)', 'Contact', 'Email', 'Prochaine action'],
                vendors.map((v) => [v.name, v.category, vendorStatusLabel(v.status), v.quoted_amount, v.contact_name || '', v.email || '', v.next_action || ''])
              )
            }
            className="icon-only rounded-full bg-white p-2 text-[#6e6e73] ring-1 ring-black/10 hover:text-[#0071e3]"
            aria-label="Exporter le comparatif CSV"
          >
            <Download size={16} />
          </button>
          <button type="button" onClick={openAdd} className="apple-pill px-4 py-2 text-[12.5px]">
            + {mode === 'wedding' ? 'Prestataire' : 'Partenaire'}
          </button>
        </div>
      </div>}

      {tab === 'list' && (
        <>
          {focusedId === undefined && <><div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
              <p className="text-[11.5px] text-[#6e6e73]">Confirmés</p>
              <p className="mt-1 text-[24px] font-bold text-emerald-600">{booked.length} <span className="text-[13px] font-normal text-[#6e6e73]">/ {vendors.length}</span></p>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
              <p className="text-[11.5px] text-[#6e6e73]">Budget réservé</p>
              <p className="mt-1 text-[24px] font-bold text-[#0071e3]">{eur(bookedTotal)}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
              <p className="text-[11.5px] text-[#6e6e73]">Total des devis</p>
              <p className="mt-1 text-[24px] font-bold text-[#1d1d1f]">{eur(quotedTotal)}</p>
            </div>
          </div>

          <PanelDetails title="Lien avec le budget"><div className="rounded-2xl bg-blue-50/70 px-4 py-3 text-[12px] leading-relaxed text-blue-950">
            <span className="font-semibold text-[#0071e3]">Budget :</span> réserver un prestataire met à jour le budget engagé.
          </div></PanelDetails></>}

          <div className={focusedId === undefined ? "aime-collection-grid" : "space-y-2.5"}>
            {vendors.filter(v => focusedId === undefined || v.id === focusedId).map((v) => focusedId === undefined ? (
              <button key={v.id} type="button" className="aime-collection-tile" onClick={()=>{setFocusedId(v.id);reportContext(v.name,`vendor-${v.id}`,vendorStatusLabel(v.status),'vendors');}}>
                <span className="aime-tile-icon"><BriefcaseBusiness size={20}/></span>
                <strong>{v.name}</strong><small>{v.category} · {eur(Number(v.quoted_amount))}</small>
                <span className="aime-tile-status" data-status={v.status}><i/>{vendorStatusLabel(v.status)}</span>
              </button>
            ) : (
              <div
                key={v.id}
                onClick={() => reportContext(v.name, `vendor-${v.id}`, `Devis ${eur(Number(v.quoted_amount))} · ${vendorStatusLabel(v.status)}`, 'vendors')}
                className={`ud-vendor-card flex flex-col justify-between rounded-[22px] bg-white p-5 ring-1 transition ${v.status === 'booked' ? 'ring-emerald-200' : 'ring-black/[0.06] hover:ring-[#0071e3]/30'}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${v.status === 'booked' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-[#0071e3]'}`}>
                        {v.status === 'booked' ? <CheckCircle2 size={22} /> : <BriefcaseBusiness size={21} />}
                      </div>
                      <div>
                        <h4 className="text-[15px] font-semibold text-[#1d1d1f]">{v.name}</h4>
                        <p className="text-[12px] text-[#6e6e73]">{v.category}{v.contact_name ? ` · ${v.contact_name}` : ''}</p>
                      </div>
                    </div>
                    <p className="text-[18px] font-bold tracking-tight text-[#1d1d1f]">{eur(Number(v.quoted_amount))}</p>
                  </div>
                  <p className="mt-3 text-[12px] leading-relaxed text-[#424245]">{v.notes || 'Devis reçu, en attente de validation finale.'}</p>
                  <p className="mt-1 text-[11px] text-[#0071e3]">Prochaine étape : {v.next_action || 'Envoyer le brief'}</p>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3">
                  <div className="flex rounded-full bg-[#f5f5f7] p-0.5">
                    {([
                      ['shortlist', 'Devis'],
                      ['contacted', 'Contacté'],
                      ['booked', v.status === 'booked' ? 'Réservé' : 'Réserver'],
                    ] as const).map(([s, lbl]) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStatus(v, s)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${v.status === s ? (s === 'booked' ? 'bg-emerald-500 text-white' : 'bg-[#0071e3] text-white') : 'text-[#6e6e73]'}`}
                        data-aime-label={`${lbl} — ${v.name}`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIds([v.id]);
                        setFocusedId(undefined);
                        setTab('briefs');
                      }}
                      className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-[11.5px] font-semibold text-[#0071e3] hover:bg-blue-50"
                    >
                      Brief
                    </button>
                    <button type="button" onClick={() => openEdit(v)} className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-[11.5px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]">
                      Modifier
                    </button>
                    {confirmDelete === v.id ? (
                      <button type="button" onClick={() => deleteVendor(v.id).catch(() => undefined).finally(() => setConfirmDelete(null))} className="rounded-full bg-red-600 px-2 py-1.5 text-[10.5px] font-semibold text-white">
                        OK ?
                      </button>
                    ) : (
                      <button type="button" onClick={() => setConfirmDelete(v.id)} className="icon-only rounded-full p-1.5 text-[#86868b] hover:text-red-600" aria-label={`Supprimer ${v.name}`}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'briefs' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-[22px] bg-white p-5 ring-1 ring-black/[0.06]">
              <p className="text-[13px] font-semibold text-[#1d1d1f]">Destinataires</p>
              <p className="mt-1 text-[11.5px] text-[#6e6e73]">Tous par défaut, ou cochez une sélection.</p>
              <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
                {vendors.map((v) => {
                  const checked = selectedIds.includes(v.id);
                  return (
                    <label key={v.id} className={`flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[12.5px] transition ${checked ? 'bg-[#0071e3]/10 text-[#0071e3]' : 'hover:bg-[#f5f5f7]'}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setSelectedIds((prev) => (checked ? prev.filter((id) => id !== v.id) : [...prev, v.id]))}
                        className="accent-[#0071e3]"
                      />
                      <span className="truncate">{v.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="rounded-[22px] bg-gradient-to-br from-[#f5f3ff] to-[#eff6ff] p-5">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#7c3aed]"><CheckCircle2 size={15} /> Toujours juste</p>
              <p className="mt-2 text-[12px] leading-relaxed text-[#424245]">Modifiez la date, le lieu ou l’effectif dans l’app Causalité : ce brief et celui de tous vos prestataires changent instantanément.</p>
            </div>
          </div>

          <div className="flex flex-col rounded-[22px] bg-white p-5 ring-1 ring-black/[0.06] lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-600"><Check size={14} /> Synchronisé à l’instant</span>
              <label className="flex items-center gap-2 text-[12px] text-[#6e6e73]">
                <input
                  type="checkbox"
                  checked={useCustom}
                  onChange={(e) => {
                    setUseCustom(e.target.checked);
                    if (e.target.checked) setCustomBrief(autoBrief);
                  }}
                  className="accent-[#0071e3]"
                />
                Personnaliser le texte
              </label>
            </div>
            {useCustom ? (
              <textarea value={customBrief} onChange={(e) => setCustomBrief(e.target.value)} className={`${fieldClass} mt-3 h-72 resize-none font-mono text-[12.5px] leading-relaxed`} aria-label="Texte du brief personnalisé" />
            ) : (
              <pre className="mt-3 h-72 overflow-y-auto rounded-2xl bg-[#f5f5f7] p-4 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-[#1d1d1f]">{briefText}</pre>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={copyBrief} className="apple-pill inline-flex items-center gap-1.5 px-4 py-2.5 text-[12.5px]">
                <Copy size={14} /> Copier le brief
              </button>
              {recipientEmails ? (
                <a
                  href={`mailto:?bcc=${encodeURIComponent(recipientEmails)}&subject=${encodeURIComponent(`Brief ${workspace?.name} — ${frDate(workspace?.event_date)}`)}&body=${encodeURIComponent(briefText)}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
                >
                  <Send size={14} /> Envoyer par e-mail ({selectedIds.length || vendors.length})
                </a>
              ) : (
                <button type="button" onClick={copyBrief} className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[12.5px] font-medium text-[#6e6e73]">
                  <Mail size={14} /> Ajoutez des e-mails pour l’envoi direct
                </button>
              )}
              <button type="button" onClick={downloadTxt} className="rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]">
                Télécharger .txt
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'contracts' && (
        <div className="rounded-[24px] bg-white p-6 ring-1 ring-black/[0.06]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-4">
            <div>
              <h4 className="flex items-center gap-2 text-[16px] font-semibold text-[#1d1d1f]"><FileText size={18} className="text-[#14b8a6]" /> Registre des engagements confirmés</h4>
              <p className="mt-1 text-[12px] text-[#6e6e73]">Récapitulatif généré à partir des prestataires marqués « Réservé ».</p>
            </div>
            <button type="button" onClick={() => window.print()} className="no-print inline-flex items-center gap-1.5 rounded-full bg-[#1d1d1f] px-4 py-2 text-[12.5px] font-medium text-white hover:bg-black">
              <Printer size={14} /> Imprimer / PDF
            </button>
          </div>
          <div className="mt-5 rounded-2xl bg-[#f5f5f7] p-4 text-[13px] leading-relaxed text-[#1d1d1f]">
            <p><strong>Événement :</strong> {workspace?.name}</p>
            <p><strong>Date & lieu :</strong> {frDate(workspace?.event_date)} · {workspace?.location}</p>
            <p><strong>Effectif prévu :</strong> {workspace?.headcount} personnes</p>
          </div>
          <div className="mt-4 divide-y divide-black/5">
            {booked.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-[13px]">
                <div>
                  <p className="font-semibold text-[#1d1d1f]">{v.name}</p>
                  <p className="text-[12px] text-[#6e6e73]">{v.category} · Contact : {v.contact_name || '—'} {v.email ? `(${v.email})` : ''}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#1d1d1f]">{eur(Number(v.quoted_amount))}</p>
                  <p className="text-[11px] text-emerald-600">Engagement confirmé</p>
                </div>
              </div>
            ))}
            {booked.length === 0 && <p className="py-8 text-center text-[13px] text-[#6e6e73]">Aucun engagement confirmé pour l’instant. Marquez un prestataire « Réservé » dans l’onglet Prestations.</p>}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-black/10 pt-4">
            <span className="text-[14px] font-semibold text-[#1d1d1f]">Total des engagements</span>
            <span className="text-[22px] font-bold text-[#1d1d1f]">{eur(bookedTotal)}</span>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Modifier ${editing.name}` : 'Nouveau prestataire / partenaire'} subtitle="Reliez-le à une catégorie du budget pour une propagation automatique.">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="v-name" className={labelClass}>Nom de l’entreprise ou du pro *</label>
              <input id="v-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="v-cat" className={labelClass}>Spécialité</label>
              <input id="v-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={fieldClass} />
            </div>
          </div>
          <div>
            <label htmlFor="v-budget-cat" className={labelClass}>Poste budgétaire lié (propagation à la réservation)</label>
            <select id="v-budget-cat" value={form.budget_category} onChange={(e) => setForm({ ...form, budget_category: e.target.value, category: e.target.value })} className={fieldClass}>
              {Array.from(new Set(budgetItems.map((b) => b.category))).map((c) => <option key={c} value={c}>{c}</option>)}
              <option value={form.budget_category}>{form.budget_category || 'Autre'}</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="v-amount" className={labelClass}>Montant du devis (€)</label>
              <input id="v-amount" type="number" min={0} value={form.quoted_amount} onChange={(e) => setForm({ ...form, quoted_amount: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="v-status" className={labelClass}>Statut</label>
              <select id="v-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as VendorStatus })} className={fieldClass}>
                <option value="shortlist">Sélectionné (devis)</option>
                <option value="contacted">Contacté</option>
                <option value="booked">Réservé (met à jour le budget)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="v-contact" className={labelClass}>Contact</label>
              <input id="v-contact" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="v-email" className={labelClass}>E-mail</label>
              <input id="v-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="v-phone" className={labelClass}>Téléphone</label>
              <input id="v-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={fieldClass} />
            </div>
          </div>
          <div>
            <label htmlFor="v-notes" className={labelClass}>Notes & conditions</label>
            <input id="v-notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={fieldClass} />
          </div>
          <FieldError message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-full bg-[#f5f5f7] px-5 py-2.5 text-[14px] font-medium">Annuler</button>
            <button type="submit" disabled={saving} className="apple-pill px-5 py-2.5 text-[14px]">{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
