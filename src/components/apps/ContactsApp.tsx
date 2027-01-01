import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, Download, ExternalLink, Mail, Plus, Search, Send, Trash2, UserPlus, X } from 'lucide-react';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Contact } from '../../types';
import { attendanceLabel, downloadCsv, frDate } from '../../lib/format';
import { PanelDetails, usePanelInvite, usePanelSurface } from '../ui/PanelSurface';
import { Modal, FieldError, fieldClass, labelClass } from '../ui/Modal';

export function ContactsApp({ focusId, initialReminder = false }: { focusId?: number; initialReminder?: boolean } = {}) {
  const {
    contacts, mode, workspace, workspaceSlug, addContact, updateContact, deleteContact, openPublicInvite, notify, reportContext,
  } = useWorkspace();
  const panel = usePanelSurface();
  const [focusedId, setFocusedId] = useState(focusId);
  const panelInvite = usePanelInvite();
  const [filter, setFilter] = useState<'all' | 'confirmed' | 'pending' | 'declined'>(initialReminder ? 'pending' : 'all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [relanceOpen, setRelanceOpen] = useState(initialReminder);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '', role: mode === 'wedding' ? 'Invité' : 'Participant', group_name: '', email: '', phone: '',
    attendance: 'pending', dietary: '', accessibility_needs: '', plus_one: false, table_number: '1', notes: '',
  });

  const counts = useMemo(() => {
    const confirmed = contacts.filter((c) => c.attendance === 'confirmed');
    return {
      confirmed: confirmed.length,
      pending: contacts.filter((c) => c.attendance === 'pending').length,
      declined: contacts.filter((c) => c.attendance === 'declined').length,
      seats: confirmed.reduce((s, c) => s + 1 + (c.plus_one ? 1 : 0), 0),
    };
  }, [contacts]);

  const filtered = contacts.filter((c) => {
    if (focusedId !== undefined) return c.id === focusedId;
    if (filter !== 'all' && c.attendance !== filter) return false;
    if (search && !`${c.name} ${c.group_name} ${c.email} ${c.role}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const pendingList = contacts.filter((c) => c.attendance === 'pending');
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/?invite=${workspaceSlug}` : `/?invite=${workspaceSlug}`;

  const openAdd = () => {
    setEditing(null);
    setError(null);
    setForm({
      name: '', role: mode === 'wedding' ? 'Invité' : 'Participant', group_name: mode === 'wedding' ? 'Famille' : 'Équipe',
      email: '', phone: '', attendance: 'pending', dietary: '', accessibility_needs: '', plus_one: false,
      table_number: String(Math.max(1, ...contacts.map((c) => c.table_number || 1))), notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Contact) => {
    setEditing(c);
    setError(null);
    setForm({
      name: c.name, role: c.role, group_name: c.group_name, email: c.email || '', phone: c.phone || '',
      attendance: c.attendance, dietary: c.dietary || '', accessibility_needs: c.accessibility_needs || '',
      plus_one: Boolean(c.plus_one), table_number: String(c.table_number || 1), notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim()) return setError('Le nom de la personne ou du foyer est requis.');
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError('Cette adresse e-mail n’est pas valide.');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(), role: form.role, group_name: form.group_name || 'Famille & amis',
        email: form.email.trim(), phone: form.phone.trim(),
        attendance: form.attendance as Contact['attendance'], dietary: form.dietary.trim(),
        accessibility_needs: form.accessibility_needs.trim(), plus_one: form.plus_one,
        table_number: Math.max(1, Number(form.table_number) || 1), notes: form.notes.trim(),
      };
      if (editing) await updateContact(editing.id, payload);
      else await addContact(payload);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify('Lien public copié. Partagez-le par SMS, WhatsApp ou e-mail : aucun compte requis.', 'success');
    } catch {
      notify(`Lien à copier : ${shareUrl}`, 'info');
    }
  };

  const copyRelance = async () => {
    const names = pendingList.map((c) => c.name).join(', ');
    const text = `Bonjour, un petit mot pour savoir si vous pourrez vous joindre à nous le ${frDate(workspace?.event_date)} (${workspace?.location}). Vous pouvez répondre en 30 secondes ici, sans compte : ${shareUrl}. Avec toute notre affection — ${workspace?.name}`;
    try {
      await navigator.clipboard.writeText(`${text}\n\nPersonnes à relancer : ${names}`);
      notify('Message de relance copié, prêt à coller dans un SMS ou e-mail.', 'success');
    } catch {
      notify('Sélectionnez le texte pour le copier.', 'info');
    }
  };

  const pendingEmails = pendingList.map((c) => c.email).filter(Boolean).join(',');

  return (
    <div data-app-context="contacts" className="space-y-5">
      {focusedId !== undefined && <button type="button" className="ud-return-list" onClick={() => setFocusedId(undefined)} aria-label="Retour à tous les invités"><ArrowLeft size={16}/> <span>Invités</span></button>}
      {/* Summary */}
      {focusedId === undefined && panel && <div className="aime-guest-filters">
        <select aria-label="Filtrer les invités" value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}>
          <option value="all">Tous · {contacts.length}</option><option value="confirmed">Confirmés · {counts.confirmed}</option><option value="pending">En attente · {counts.pending}</option><option value="declined">Absents · {counts.declined}</option>
        </select>
      </div>}
      {focusedId === undefined && !panel && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { id: 'confirmed', label: 'Confirmés', value: counts.confirmed, sub: `${counts.seats} personnes avec accompagnants`, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { id: 'pending', label: 'En attente', value: counts.pending, sub: 'À relancer en un clic', color: 'text-amber-600', bg: 'bg-amber-50' },
          { id: 'declined', label: 'Absents', value: counts.declined, sub: 'Réponses négatives reçues', color: 'text-[#6e6e73]', bg: 'bg-[#f5f5f7]' },
          { id: 'all', label: 'Tous', value: contacts.length, sub: `${workspace?.headcount || 0} personnes prévues`, color: 'text-[#0071e3]', bg: 'bg-blue-50' },
        ].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilter(c.id as typeof filter)}
            className={`rounded-[20px] p-4 text-left transition ring-2 ${filter === c.id ? 'bg-white ring-[#0071e3] shadow-sm' : 'bg-white ring-black/[0.06] hover:ring-black/15'}`}
            aria-pressed={filter === c.id} data-aime-label={`Filtrer ${c.label}`}
          >
            <span className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-semibold ${c.bg} ${c.color}`}>{c.label}</span>
            <p className={`mt-2 text-[30px] font-bold tracking-tight ${c.color}`}>{c.value}</p>
            {!panel && <p className="text-[11px] text-[#6e6e73]">{c.sub}</p>}
          </button>
        ))}
      </div>}

      {/* Action toolbar */}
      {focusedId === undefined && <div className="ud-contact-toolbar flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#6e6e73]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un nom, un groupe…"
            aria-label="Rechercher un invité ou participant"
            className={`${fieldClass} py-2 pl-9 text-[13px]`}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {panel && <button type="button" onClick={openAdd} className="apple-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px]"><UserPlus size={14}/> Ajouter</button>}
          <PanelDetails title="Partager et exporter">
          {pendingList.length > 0 && (
            <button
              type="button"
              onClick={() => setRelanceOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3.5 py-2 text-[12px] font-semibold text-amber-800 hover:bg-amber-100"
              data-aime-label="Préparer la relance des invités"
            >
              <Send size={13} /> Relancer ({pendingList.length})
            </button>
          )}
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[12px] font-medium text-[#1d1d1f] ring-1 ring-black/10 hover:bg-[#f5f5f7]"
            data-aime-label="Copier le lien de réponse sans compte"
          >
            <Copy size={13} /> Copier le lien
          </button>
          <button
            type="button"
            onClick={() => panelInvite ? panelInvite() : openPublicInvite()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3.5 py-2 text-[12px] font-semibold text-[#0071e3] hover:bg-blue-50"
            data-aime-label="Aperçu de la vue invité sans compte"
          >
            <ExternalLink size={13} /> Vue invité
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'invitations-rsvp.csv',
                ['Nom', 'Groupe', 'Rôle', 'Statut', 'Accompagnant', 'Table', 'Régime', 'Accessibilité', 'Email'],
                contacts.map((c) => [c.name, c.group_name, c.role, attendanceLabel(c.attendance), c.plus_one ? 'Oui' : 'Non', c.table_number, c.dietary || '', c.accessibility_needs || '', c.email || ''])
              )
            }
            className="icon-only inline-flex items-center rounded-full bg-white p-2 text-[#6e6e73] ring-1 ring-black/10 hover:text-[#0071e3]"
            aria-label="Exporter la liste en CSV"
            title="Exporter en CSV"
          >
            <Download size={15} />
          </button>
          </PanelDetails>
          {!panel && <button type="button" onClick={openAdd} className="apple-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px]">
            <UserPlus size={14} /> Ajouter
          </button>}
        </div>
      </div>}

      {/* Contacts list */}
      <div className={focusedId === undefined ? "aime-collection-grid" : "space-y-2.5"}>
        {filtered.map((c) => focusedId === undefined ? (
          <button key={c.id} type="button" className="aime-collection-tile aime-guest-tile" onClick={()=>{setFocusedId(c.id);reportContext(c.name,`contact-${c.id}`,attendanceLabel(c.attendance),'contacts');}}>
            <ProfileAvatar name={c.name}/>
            <strong>{c.name}</strong><small>{c.group_name || c.role} · Table {c.table_number || 1}</small>
            <span className="aime-tile-status" data-status={c.attendance}><i/>{attendanceLabel(c.attendance)}</span>
          </button>
        ) : (
          <div
            key={c.id}
            onClick={() => reportContext(c.name, `contact-${c.id}`, `${attendanceLabel(c.attendance)} · Table ${c.table_number}`, 'contacts')}
            className="ud-contact-card rounded-2xl bg-white p-4 ring-1 ring-black/[0.06] transition hover:ring-[#0071e3]/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-[180px] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <ProfileAvatar name={c.name}/><p className="text-[15px] font-semibold text-[#1d1d1f]">{c.name}</p>
                  <span className="rounded-full bg-[#f5f5f7] px-2 py-0.5 text-[10.5px] font-medium text-[#6e6e73]">{c.group_name}</span>
                  {c.plus_one && <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10.5px] font-medium text-purple-700">+1 accompagnant</span>}
                </div>
                <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
                  {panel && focusedId === undefined ? c.role : c.email || c.phone || c.role} · Table {c.table_number || 1}
                </p>
                {(c.dietary || c.accessibility_needs) && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {c.dietary && <span className="rounded-md bg-orange-50 px-2 py-0.5 text-[10.5px] text-orange-800">🍽 {c.dietary}</span>}
                    {c.accessibility_needs && <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10.5px] text-blue-800">♿ {c.accessibility_needs}</span>}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {panel ? <label className="aime-contact-response"><span>Réponse</span><select aria-label={`Statut de ${c.name}`} value={c.attendance} onChange={e=>updateContact(c.id,{attendance:e.target.value as Contact['attendance']}).catch(()=>undefined)}>
                <option value="confirmed">Confirmé</option><option value="pending">En attente</option><option value="declined">Décliné</option>
                </select></label> : <div className="flex rounded-full bg-[#f5f5f7] p-0.5" role="group" aria-label={`Statut de ${c.name}`}>
                  {([
                    ['confirmed', 'Présent'],
                    ['pending', 'Attente'],
                    ['declined', 'Absent'],
                  ] as const).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        if (c.attendance !== val) updateContact(c.id, { attendance: val }).catch(() => undefined);
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        c.attendance === val
                          ? val === 'confirmed' ? 'bg-emerald-500 text-white shadow-sm' : val === 'declined' ? 'bg-[#1d1d1f] text-white shadow-sm' : 'bg-amber-500 text-white shadow-sm'
                          : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>}
                <button type="button" onClick={() => openEdit(c)} className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-[11.5px] font-medium text-[#0071e3] hover:bg-blue-50">
                  Modifier
                </button>
                {confirmDelete === c.id ? (
                  <button type="button" onClick={() => deleteContact(c.id).catch(() => undefined).finally(() => setConfirmDelete(null))} className="rounded-full bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white">
                    Supprimer ?
                  </button>
                ) : (
                  <button type="button" onClick={() => setConfirmDelete(c.id)} className="icon-only rounded-full p-1.5 text-[#86868b] hover:bg-red-50 hover:text-red-600" aria-label={`Retirer ${c.name}`}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-2xl bg-white px-6 py-10 text-center ring-1 ring-black/[0.06]">
            <p className="text-[15px] font-semibold text-[#1d1d1f]">Aucun contact dans cette vue</p>
            <p className="mt-1 text-[13px] text-[#6e6e73]">Modifiez le filtre ou ajoutez un {mode === 'wedding' ? 'invité' : 'participant'}.</p>
          </div>
        )}
      </div>

      {/* Add / edit modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Modifier ${editing.name}` : mode === 'wedding' ? 'Nouvel invité' : 'Nouveau participant'} subtitle="Une fiche unique utilisée par les invitations, le plan de table et le traiteur.">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className={labelClass}>Nom complet *</label>
              <input id="c-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={fieldClass} placeholder="Ex. Rose & Paul Moreau" />
            </div>
            <div>
              <label htmlFor="c-group" className={labelClass}>Groupe / cercle</label>
              <input id="c-group" value={form.group_name} onChange={(e) => setForm({ ...form, group_name: e.target.value })} className={fieldClass} placeholder="Famille, amis, équipe…" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className={panel ? 'ud-two-fields' : 'contents'}>
            <div>
              <label htmlFor="c-status" className={labelClass}>Réponse</label>
              <select id="c-status" value={form.attendance} onChange={(e) => setForm({ ...form, attendance: e.target.value })} className={fieldClass}>
                <option value="pending">En attente</option>
                <option value="confirmed">Présent</option>
                <option value="declined">Absent</option>
              </select>
            </div>
            <div>
              <label htmlFor="c-table" className={labelClass}>N° de table / place</label>
              <input id="c-table" type="number" min={1} value={form.table_number} onChange={(e) => setForm({ ...form, table_number: e.target.value })} className={fieldClass} />
            </div>
            </div>
            <div>
              <label htmlFor="c-role" className={labelClass}>Rôle</label>
              <input id="c-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={fieldClass} />
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-[14px] font-medium text-[#1d1d1f]">
            <input type="checkbox" checked={form.plus_one} onChange={(e) => setForm({ ...form, plus_one: e.target.checked })} className="h-4 w-4 accent-[#0071e3]" />
            Vient avec un accompagnant (+1)
          </label>
          <PanelDetails title="Coordonnées et besoins particuliers">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="c-email" className={labelClass}>E-mail</label>
              <input id="c-email" type={panel ? "text" : "email"} inputMode="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="c-phone" className={labelClass}>Téléphone</label>
              <input id="c-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={fieldClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="c-diet" className={labelClass}>Contraintes alimentaires</label>
              <input id="c-diet" value={form.dietary} onChange={(e) => setForm({ ...form, dietary: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="c-access" className={labelClass}>Besoins d’accessibilité</label>
              <input id="c-access" value={form.accessibility_needs} onChange={(e) => setForm({ ...form, accessibility_needs: e.target.value })} className={fieldClass} />
            </div>
          </div>
          </PanelDetails>
          <FieldError message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-full bg-[#f5f5f7] px-5 py-2.5 text-[14px] font-medium">Annuler</button>
            <button type="submit" disabled={saving} className="apple-pill px-5 py-2.5 text-[14px]">{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
          </div>
        </form>
      </Modal>

      {/* Relance modal */}
      <Modal open={relanceOpen} onClose={() => setRelanceOpen(false)} title={`Relancer ${pendingList.length} foyer(s) sans effort`} subtitle="Un message simple, un lien qui s’ouvre sur tous les écrans, et les réponses reviennent toutes seules.">
        <div className="rounded-2xl bg-[#f5f5f7] p-4 text-[14px] leading-relaxed text-[#1d1d1f]">
          Bonjour, un petit mot pour savoir si vous pourrez vous joindre à nous le <strong>{frDate(workspace?.event_date)}</strong> ({workspace?.location}).
          Vous pouvez répondre en 30 secondes ici, sans compte : <span className="break-all text-[#0071e3]">{shareUrl}</span>.
        </div>
        <p className="mt-3 text-[12px] text-[#6e6e73]">Concernés : {pendingList.map((c) => c.name).join(', ')}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={copyRelance} className="apple-pill inline-flex items-center gap-2 px-4 py-2.5 text-[13px]">
            <Copy size={14} /> Copier le message
          </button>
          {pendingEmails && (
            <a
              href={`mailto:?bcc=${encodeURIComponent(pendingEmails)}&subject=${encodeURIComponent(`Votre réponse pour ${workspace?.name}`)}&body=${encodeURIComponent(`Bonjour,\n\nNous avons hâte de célébrer avec vous le ${frDate(workspace?.event_date)}.\nRépondez en un clic ici : ${shareUrl}\n\nMerci !`)}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
            >
              <Mail size={14} /> Ouvrir dans ma messagerie
            </a>
          )}
        </div>
      </Modal>
    </div>
  );
}
