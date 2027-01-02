import React, { useEffect, useMemo, useState } from 'react';
import { Accessibility, CalendarPlus, Check, CheckCircle2, Heart, Loader2, MapPin, Search, Users, Volume2, X } from 'lucide-react';
import type { Contact, Workspace } from '../types';
import { apiFetch, fetchWorkspaceBundle, useWorkspace } from '../contexts/WorkspaceContext';
import { downloadIcs, frDate } from '../lib/format';
import { fieldClass } from './ui/Modal';

export function PublicInviteView({ slug, onClose, embedded = false }: { slug: string; onClose?: () => void; embedded?: boolean }) {
  const { refresh, notify, reportContext } = useWorkspace();
  useEffect(() => { reportContext('Vue invité — répondre sans compte', 'public-invite', '1 Trouvez votre nom · 2 Votre réponse · 3 Envoyez'); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Contact | null>(null);
  const [attendance, setAttendance] = useState<'confirmed' | 'declined'>('confirmed');
  const [dietary, setDietary] = useState('');
  const [accessNeeds, setAccessNeeds] = useState('');
  const [plusOne, setPlusOne] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [localLargeText, setLocalLargeText] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchWorkspaceBundle(slug, { publicRsvp: true });
      if (!data.workspace) {
        setWorkspace(null);
        setContacts([]);
        throw new Error('Invitation introuvable.');
      }
      setWorkspace(data.workspace);
      setContacts(data.contacts);
      setError(null);
    } catch (err) {
      setWorkspace(null);
      setError(err instanceof Error ? err.message : 'Chargement impossible. Cliquez sur Réessayer.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = contacts.filter((c) => !q || c.name.toLowerCase().includes(q));
    return list.slice(0, 8);
  }, [contacts, search]);

  const chooseContact = (c: Contact) => {
    setSelected(c);
    setAttendance(c.attendance === 'declined' ? 'declined' : 'confirmed');
    setDietary(c.dietary || '');
    setAccessNeeds(c.accessibility_needs || '');
    setPlusOne(Boolean(c.plus_one));
    setDone(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) {
      setError('Choisissez votre nom dans la liste ci-dessus.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch('/api/contacts', {
        method: 'PUT',
        headers: { 'X-RSVP-Public': '1' },
        body: JSON.stringify({
          id: selected.id,
          attendance,
          dietary: dietary.trim(),
          accessibility_needs: accessNeeds.trim(),
          plus_one: plusOne,
        }),
      });
      await load();
      await refresh(true);
      setDone(true);
      notify('Votre réponse est transmise. Les organisateurs la voient immédiatement.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi impossible. Réessayez.');
    } finally {
      setSubmitting(false);
    }
  };

  const isWedding = workspace?.mode === 'wedding';

  return (
    <div
      className={`${embedded ? "ud-embedded-invite" : "fixed inset-0 z-[120] overflow-y-auto bg-white"} ${localLargeText ? 'text-[19px]' : ''}`}
      data-aime-ignore
      role={embedded ? "region" : "dialog"}
      aria-modal={embedded ? undefined : true}
      onKeyDown={e => { if (embedded && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose?.(); } }}
      aria-label="Page d’invitation publique"
    >
      {/* Top bar */}
      <div className="glass-bar sticky top-0 z-10 flex h-14 items-center justify-between border-b border-black/8 px-5">
        <span className="text-[17px] font-semibold tracking-tight text-[#1d1d1f]">AIME<sup className="ml-0.5 text-[10px] font-semibold text-[#0071e3]">®</sup></span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLocalLargeText((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition ${localLargeText ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#1d1d1f]'}`}
            aria-pressed={localLargeText}
          >
            <Accessibility size={16} /> {localLargeText ? 'Texte agrandi activé' : 'Agrandir le texte'}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="icon-only flex h-10 w-10 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]"
              aria-label="Fermer l’aperçu invité"
            >
              <X size={20} />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 text-[#6e6e73]">
          <Loader2 className="animate-spin text-[#0071e3]" size={32} />
          <p className="text-[16px]">Ouverture de votre invitation…</p>
        </div>
      ) : !workspace ? (
        <div className="mx-auto max-w-lg px-6 py-24 text-center">
          <p className="text-[22px] font-semibold text-[#1d1d1f]">{error === 'Invitation introuvable.' ? 'Invitation introuvable' : 'Connexion impossible'}</p>
          <p className="mt-2 text-[#6e6e73]">{error || 'Ce lien n’existe pas ou a été déplacé.'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => void load()} className="apple-pill px-5 py-2.5 text-[14px]">
              Réessayer
            </button>
            {onClose && (
              <button type="button" onClick={onClose} className="rounded-full bg-[#f5f5f7] px-5 py-2.5 text-[14px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]">
                Fermer
              </button>
            )}
          </div>
        </div>
      ) : (
        <div>
          <div className="w-full bg-white">
            <div className="w-full overflow-hidden bg-[#f5f5f7]">
              <img
                src={isWedding ? '/images/hero-wedding.webp' : '/images/universal-team.webp'}
                alt={isWedding ? 'Couple de mariés accueilli par leurs proches' : 'Équipe réunie autour d’un projet'}
                className="block h-[280px] w-full object-cover sm:h-[460px]"
              />
            </div>
            <div className="mx-auto max-w-5xl px-5 pt-6 sm:px-8">
              <p className="text-[13px] font-semibold tracking-wide text-[#0071e3] uppercase">
                {isWedding ? 'Vous êtes invité(e)' : 'Invitation officielle'}
              </p>
              <h1 className="sf-headline mt-2 text-[34px] text-[#1d1d1f] sm:text-[56px]">{workspace.name}</h1>
              <p className="mt-2 text-[17px] font-medium text-[#6e6e73] sm:text-[20px]">
                {frDate(workspace.event_date)} · {workspace.location}
              </p>
            </div>
          </div>

          <div className="mx-auto max-w-5xl px-5 sm:px-8">
            <div className="grid gap-8 py-10 lg:grid-cols-12">
              {/* Info */}
              <div className="space-y-6 lg:col-span-5">
                <div>
                  <Heart className="text-[#ff5a5f]" size={28} />
                  <h2 className="sf-title mt-3 text-[28px] text-[#1d1d1f]">Un mot des organisateurs</h2>
                  <p className="mt-3 text-[18px] leading-relaxed text-[#424245]">
                    {workspace.profile?.welcome_message || 'Nous avons hâte de vous retrouver.'}
                  </p>
                </div>

                <div className="space-y-3 rounded-[24px] bg-[#f5f5f7] p-5">
                  <p className="flex items-start gap-3 text-[16px] text-[#1d1d1f]">
                    <CalendarPlus size={20} className="mt-0.5 shrink-0 text-[#0071e3]" />
                    <span><strong>Date :</strong> {frDate(workspace.event_date)}</span>
                  </p>
                  <p className="flex items-start gap-3 text-[16px] text-[#1d1d1f]">
                    <MapPin size={20} className="mt-0.5 shrink-0 text-[#0071e3]" />
                    <span><strong>Lieu :</strong> {workspace.location}</span>
                  </p>
                  <p className="flex items-start gap-3 text-[16px] text-[#1d1d1f]">
                    <Users size={20} className="mt-0.5 shrink-0 text-[#0071e3]" />
                    <span><strong>Programme :</strong> {workspace.profile?.program_note || 'Cérémonie, cocktail et dîner'}</span>
                  </p>
                  {workspace.profile?.dress_code && (
                    <p className="text-[15px] text-[#424245]"><strong>Tenue conseillée :</strong> {workspace.profile.dress_code}</p>
                  )}
                </div>

                <div className="rounded-[24px] border border-emerald-200 bg-emerald-50/60 p-5">
                  <p className="flex items-center gap-2 text-[16px] font-semibold text-emerald-900">
                    <Accessibility size={20} /> Tout le monde est le bienvenu
                  </p>
                  <p className="mt-2 text-[15px] leading-relaxed text-emerald-950/80">
                    {workspace.profile?.access_notes || 'Accès de plain-pied et accompagnement sur demande.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadIcs({
                        title: workspace.name,
                        date: workspace.event_date,
                        location: workspace.location,
                        description: workspace.profile?.welcome_message || workspace.name,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-5 py-3 text-[15px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
                  >
                    <CalendarPlus size={17} /> Ajouter à mon calendrier
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if ('speechSynthesis' in window) {
                        window.speechSynthesis.cancel();
                        const u = new SpeechSynthesisUtterance(`${workspace.name}. ${frDate(workspace.event_date)}, à ${workspace.location}. ${workspace.profile?.welcome_message || ''}`);
                        u.lang = 'fr-FR';
                        window.speechSynthesis.speak(u);
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-5 py-3 text-[15px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
                    aria-label="Écouter les informations de l’invitation"
                  >
                    <Volume2 size={17} /> Écouter
                  </button>
                </div>
              </div>

              {/* RSVP Form */}
              <div className="lg:col-span-7">
                <div className="rounded-[28px] border border-black/8 bg-white p-6 shadow-[0_14px_44px_rgba(0,0,0,0.06)] sm:p-8">
                  {done ? (
                    <div className="py-8 text-center">
                      <CheckCircle2 size={56} className="mx-auto text-emerald-500" />
                      <h2 className="sf-title mt-4 text-[30px] text-[#1d1d1f]">
                        Merci, {selected?.name.split(' ')[0]} !
                      </h2>
                      <p className="mx-auto mt-3 max-w-md text-[17px] leading-relaxed text-[#6e6e73]">
                        Votre réponse ({attendance === 'confirmed' ? 'présence confirmée' : 'absence signalée'}) est déjà propagée aux organisateurs, au plan de table et à la cuisine. Aucune autre démarche.
                      </p>
                      <div className="mt-6 flex flex-wrap justify-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            downloadIcs({
                              title: workspace.name,
                              date: workspace.event_date,
                              location: workspace.location,
                              description: workspace.profile?.welcome_message || '',
                            })
                          }
                          className="apple-pill px-6 py-3 text-[15px]"
                        >
                          Ajouter au calendrier
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDone(false);
                            setSelected(null);
                            setSearch('');
                          }}
                          className="rounded-full bg-[#f5f5f7] px-6 py-3 text-[15px] font-medium text-[#1d1d1f]"
                        >
                          Répondre pour un autre foyer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={submit}>
                      <p className="text-[13px] font-semibold tracking-wide text-[#0071e3] uppercase">Réponse en 30 secondes · Sans compte</p>
                      <h2 className="sf-title mt-2 text-[28px] text-[#1d1d1f]">Serez-vous des nôtres ?</h2>

                      <div className="mt-5">
                        <label htmlFor="guest-search" className="mb-2 block text-[15px] font-semibold text-[#1d1d1f]">
                          1. Trouvez votre nom
                        </label>
                        <div className="relative">
                          <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6e6e73]" />
                          <input
                            id="guest-search"
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Tapez votre prénom ou nom…"
                            className={`${fieldClass} py-3.5 pl-11 text-[17px]`}
                          />
                        </div>
                        <div className="mt-2 grid max-h-48 gap-1.5 overflow-y-auto">
                          {filtered.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => chooseContact(c)}
                              className={`flex items-center justify-between rounded-xl px-4 py-3 text-left text-[16px] transition ${
                                selected?.id === c.id ? 'bg-[#0071e3] text-white shadow-sm' : 'bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]'
                              }`}
                            >
                              <span className="font-medium">{c.name}</span>
                              <span className={`text-[12px] ${selected?.id === c.id ? 'text-white/80' : 'text-[#6e6e73]'}`}>
                                {c.attendance === 'confirmed' ? 'Déjà confirmé' : c.attendance === 'declined' ? 'Absent' : 'Répondre'}
                              </span>
                            </button>
                          ))}
                          {filtered.length === 0 && (
                            <p className="rounded-xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
                              Aucun nom trouvé. Vérifiez l’orthographe ou demandez aux organisateurs de vous ajouter depuis l’app Invitations.
                            </p>
                          )}
                        </div>
                      </div>

                      {selected && (
                        <div className="mt-6 space-y-5 border-t border-black/8 pt-5 soft-in">
                          <div>
                            <p className="mb-2 text-[15px] font-semibold text-[#1d1d1f]">2. Votre réponse pour {selected.name}</p>
                            <div className="grid grid-cols-2 gap-3">
                              <button
                                type="button"
                                onClick={() => setAttendance('confirmed')}
                                className={`flex items-center justify-center gap-2 rounded-2xl border-2 py-4 text-[16px] font-semibold transition ${
                                  attendance === 'confirmed' ? 'border-[#0071e3] bg-[#0071e3]/8 text-[#0071e3]' : 'border-black/10 text-[#1d1d1f]'
                                }`}
                              >
                                {attendance === 'confirmed' && <Check size={18} />} Oui, présent(e)
                              </button>
                              <button
                                type="button"
                                onClick={() => setAttendance('declined')}
                                className={`rounded-2xl border-2 py-4 text-[16px] font-semibold transition ${
                                  attendance === 'declined' ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white' : 'border-black/10 text-[#1d1d1f]'
                                }`}
                              >
                                Non, absent(e)
                              </button>
                            </div>
                          </div>

                          {attendance === 'confirmed' && (
                            <>
                              <label className="flex items-center gap-3 rounded-2xl bg-[#f5f5f7] px-4 py-3.5 text-[16px] font-medium text-[#1d1d1f]">
                                <input
                                  type="checkbox"
                                  checked={plusOne}
                                  onChange={(e) => setPlusOne(e.target.checked)}
                                  className="h-5 w-5 accent-[#0071e3]"
                                />
                                Je viens accompagné(e) (+1 personne)
                              </label>
                              <div>
                                <label htmlFor="dietary" className="mb-1.5 block text-[14px] font-semibold text-[#1d1d1f]">
                                  Allergies ou régime alimentaire (facultatif)
                                </label>
                                <input
                                  id="dietary"
                                  value={dietary}
                                  onChange={(e) => setDietary(e.target.value)}
                                  placeholder="Ex. végétarien, sans gluten, aucune…"
                                  className={`${fieldClass} py-3 text-[16px]`}
                                />
                              </div>
                              <div>
                                <label htmlFor="access-needs" className="mb-1.5 block text-[14px] font-semibold text-[#1d1d1f]">
                                  Besoin d’accessibilité ou d’accompagnement (facultatif)
                                </label>
                                <input
                                  id="access-needs"
                                  value={accessNeeds}
                                  onChange={(e) => setAccessNeeds(e.target.value)}
                                  placeholder="Ex. fauteuil roulant, place au rez-de-chaussée, malentendant…"
                                  className={`${fieldClass} py-3 text-[16px]`}
                                />
                              </div>
                            </>
                          )}

                          <p className="text-[15px] font-semibold text-[#1d1d1f]">3. Envoyez — rien d’autre à faire</p>
                          <button
                            type="submit"
                            disabled={submitting}
                            className="apple-pill flex w-full items-center justify-center gap-2 py-4 text-[17px] disabled:opacity-50"
                          >
                            {submitting ? <Loader2 size={20} className="animate-spin" /> : <Check size={20} />}
                            {submitting ? 'Envoi en cours…' : 'Envoyer ma réponse'}
                          </button>
                        </div>
                      )}

                      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700" role="alert">{error}</p>}
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
