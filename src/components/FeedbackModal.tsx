import React, { useState } from 'react';
import { Loader2, MessageSquarePlus, X } from 'lucide-react';
import { apiFetch } from '../contexts/WorkspaceContext';
import { useAuth } from '../contexts/AuthContext';
import { useLaunch } from '../contexts/LaunchContext';

interface Props {
  open: boolean;
  onClose: () => void;
  surface: 'bureau' | 'cadran' | 'site';
  contextLabel: string;
}

const TYPES = [
  ['remarque', 'Remarque'],
  ['probleme', 'Problème'],
  ['suggestion', 'Suggestion'],
  ['idee', 'Idée'],
  ['appreciation', 'Appréciation'],
] as const;

export function FeedbackModal({ open, onClose, surface, contextLabel }: Props) {
  const { user, session } = useAuth();
  const { launch } = useLaunch();
  const [type, setType] = useState<string>('remarque');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOkMsg(null);
    if (message.trim().length < 5) {
      setError('Décrivez votre retour en quelques mots (5 caractères minimum).');
      return;
    }
    setBusy(true);
    try {
      const res = (await apiFetch('/api/feedback', {
        method: 'POST',
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
        body: JSON.stringify({
          type,
          surface,
          context_label: contextLabel,
          message: message.trim(),
          contact_email: (user?.email || email).trim(),
          author_label: user?.email ? `Compte ${user.email}` : 'Visiteur',
          website,
        }),
      }, { retries: 0 })) as { id?: number; message?: string; createdAt?: string };
      setOkMsg(`${res.message || 'Votre retour est enregistré.'}${res.id ? ` (n° ${res.id})` : ''}`);
      setMessage('');
      setWebsite('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/désactiv|fermé|feature|contributions/i.test(msg) && !launch.features.contributions) {
        setError('Le formulaire de retours est actuellement fermé par configuration serveur.');
      } else {
        setError(msg || 'Envoi impossible : votre retour n’a pas été enregistré.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/20 p-4" role="dialog" aria-modal="true" aria-label={`Envoyer une remarque — ${surface}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-2xl ring-1 ring-black/10 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MessageSquarePlus size={20} className="text-[#0071e3]" />
            <h2 className="sf-title text-[22px] text-[#1d1d1f]">Votre retour ({surface})</h2>
          </div>
          <button type="button" onClick={onClose} className="icon-only rounded-full p-1.5 hover:bg-[#f5f5f7]" aria-label="Fermer la fenêtre de remarque"><X size={18} /></button>
        </div>
        <p className="mt-2 text-[13px] text-[#6e6e73]">Contexte enregistré automatiquement : <strong className="font-semibold text-[#1d1d1f]">{contextLabel}</strong>. Rien n’est publié sans accord : seul un administrateur autorisé consulte vos remarques.</p>

        {okMsg ? (
          <div className="mt-5 rounded-2xl bg-emerald-50 p-4 text-[14px] text-emerald-900" role="status" data-testid="feedback-success">
            <p className="font-semibold">{okMsg}</p>
            <button type="button" onClick={onClose} className="apple-pill mt-4 px-5 py-2 text-[13px]">Fermer</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-3.5" data-testid="feedback-form">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nature du retour">
              {TYPES.map(([k, lbl]) => (
                <button key={k} type="button" onClick={() => setType(k)} aria-pressed={type === k} className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${type === k ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#424245]'}`}>
                  {lbl}
                </button>
              ))}
            </div>
            <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            <div>
              <label htmlFor="fb-msg" className="mb-1.5 block text-[12.5px] font-medium text-[#1d1d1f]">Votre message</label>
              <textarea id="fb-msg" rows={4} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Décrivez une idée, un problème, une suggestion ou ce que vous avez apprécié…" className="w-full rounded-xl border border-[#d2d2d7] bg-white px-3.5 py-2.5 text-[14px] text-[#1d1d1f] outline-none focus:border-[#0071e3] focus:ring-4 focus:ring-[#0071e3]/10" />
            </div>
            {!user?.email && (
              <div>
                <label htmlFor="fb-email" className="mb-1.5 block text-[12.5px] font-medium text-[#1d1d1f]">E-mail de contact (facultatif, privé)</label>
                <input id="fb-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#d2d2d7] bg-white px-3.5 py-2 text-[14px] outline-none focus:border-[#0071e3]" />
              </div>
            )}
            {error && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700" role="alert">{error}</p>}
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11.5px] text-[#6e6e73]">Date et contexte enregistrés côté serveur</span>
              <button type="submit" disabled={busy} className="apple-pill inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] disabled:opacity-60">
                {busy && <Loader2 size={14} className="animate-spin" />}
                Envoyer à l’administration
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
