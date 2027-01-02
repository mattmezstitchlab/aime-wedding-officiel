import React, { useState } from 'react';
import { ArrowLeft, Loader2, Trash2 } from 'lucide-react';
import { LegalPrivacyContent } from '../components/launch/LegalPrivacyContent';
import { apiFetch } from '../contexts/WorkspaceContext';
import { PageGuide } from '../components/PageGuide';

function DeletionRequestForm() {
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setOk(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErr('Saisissez une adresse e-mail valide.');
      return;
    }
    setBusy(true);
    try {
      const res = (await apiFetch('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({ action: 'deletion_request', email: email.trim(), reason, website }),
      }, { retries: 0 })) as { message?: string };
      setOk(res.message || 'Votre demande de suppression a été transmise à l’administration.');
      setReason('');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Envoi impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 rounded-3xl bg-white p-5 sm:p-7" data-testid="public-deletion-request">
      <h3 className="flex items-center gap-2 text-[18px] font-semibold text-[#1d1d1f]"><Trash2 size={17} className="text-[#0071e3]" /> Demander la suppression de mon compte et de mes données</h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#6e6e73]">
        Si vous êtes connecté, vous pouvez supprimer immédiatement votre compte depuis votre <a href="/espace-personnel" className="apple-link font-medium">espace personnel</a> (« Supprimer mon compte et mes données »). Sinon, utilisez ce formulaire : l’administration vérifiera votre identité avant suppression. Aucune donnée n’est publiée.
      </p>
      {ok ? (
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-[13.5px] text-emerald-800" role="status">{ok}</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="del-email" className="mb-1 block text-[12.5px] font-medium text-[#1d1d1f]">Adresse e-mail associée au compte</label>
            <input id="del-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#d2d2d7] bg-white px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0071e3]" />
          </div>
          <div>
            <label htmlFor="del-reason" className="mb-1 block text-[12.5px] font-medium text-[#1d1d1f]">Précision facultative</label>
            <textarea id="del-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-xl border border-[#d2d2d7] bg-white px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0071e3]" />
          </div>
          <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700" role="alert">{err}</p>}
          <button type="submit" disabled={busy} className="apple-pill inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] disabled:opacity-60">
            {busy && <Loader2 size={14} className="animate-spin" />} Transmettre ma demande de suppression
          </button>
        </form>
      )}
    </div>
  );
}

export function LegalPage() {
  return (
    <div className="min-h-screen bg-white px-4 py-10 sm:px-6 sm:py-16">
      <PageGuide label="Confidentialité" contextKey="page-legal" detail="Vos données restent dans votre espace" />
      <div className="mx-auto max-w-3xl">
        <a href="/" className="inline-flex items-center gap-2 text-[14px] font-medium text-[#0071e3] hover:underline">
          <ArrowLeft size={16} /> Retour à la page publique AIME®
        </a>
        <p className="mt-8 text-[14px] font-semibold text-[#0071e3]">AIME® — EXPÉRIMENTATION PUBLIQUE</p>
        <h1 className="sf-headline mt-2 text-[38px] text-[#1d1d1f] sm:text-[52px]">Politique de confidentialité.</h1>
        <p className="mt-3 text-[15px] text-[#6e6e73]">Voir aussi nos <a href="/conditions" className="apple-link font-medium">conditions d’utilisation et informations sur le caractère expérimental</a>.</p>
        <div className="mt-8 rounded-[32px] bg-[#f5f5f7] p-6 sm:p-10">
          <LegalPrivacyContent />
          <DeletionRequestForm />
        </div>
      </div>
    </div>
  );
}
