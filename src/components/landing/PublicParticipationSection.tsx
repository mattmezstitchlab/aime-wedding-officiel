import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, MessageSquareHeart } from 'lucide-react';
import { apiFetch } from '../../contexts/WorkspaceContext';
import { useLaunch } from '../../contexts/LaunchContext';

export function PublicParticipationSection() {
  const { launch, refreshLaunch, counterReal } = useLaunch();
  const [kind, setKind] = useState<'contribution' | 'suggestion' | 'signalement'>('contribution');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOkMsg(null);
    if (title.trim().length < 3) return setError('Indiquez un titre court (3 caractères minimum).');
    if (message.trim().length < 12) return setError('Décrivez votre remarque en quelques mots (12 caractères minimum).');
    if (/\b\d{13,19}\b|\bFR\d{25}\b/i.test(`${title} ${message}`)) {
      return setError('Ne partagez aucune coordonnée bancaire ici : il n’y a ni paiement ni collecte bancaire.');
    }
    setBusy(true);
    try {
      const res = (await apiFetch('/api/launch', {
        method: 'POST',
        body: JSON.stringify({
          kind,
          category: kind === 'signalement' ? 'anomalie' : 'bureau',
          title: title.trim(),
          message: message.trim(),
          author_label: pseudo.trim(),
          contact_email: '',
          consent_public: kind === 'signalement' ? false : consent,
          website,
        }),
      }, { retries: 0 })) as { id?: number | null; message?: string };
      setOkMsg(`${res.message || 'Merci, votre retour est enregistré.'}${res.id ? ` Référence n° ${res.id}.` : ''}`);
      setTitle(''); setMessage(''); setConsent(false);
      await refreshLaunch();
    } catch (err) {
      setError(err instanceof Error ? `Envoi impossible pour le moment : ${err.message}` : 'Envoi impossible pour le moment. Réessayez plus tard.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="participer" className="scroll-mt-0 bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-2xl px-5 sm:px-6">
        <div className="text-center">
          <p className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#0071e3]"><MessageSquareHeart size={17} /> Votre avis compte</p>
          <h2 className="sf-headline mt-3 text-[34px] text-[#1d1d1f] sm:text-[48px]">Participer à l’expérimentation.</h2>
          <p className="mx-auto mt-4 max-w-xl text-[15.5px] leading-relaxed text-[#6e6e73] sm:text-[17px]">
            Du 1er au 17 janvier 2027, dites-nous ce qui fonctionne et ce qui manque. Nous lisons chaque message : rien n’est publié automatiquement.
          </p>
          {counterReal && (
            <p className="mt-3 text-[12px] text-[#6e6e73]">{launch.community.totalContributions} retour{launch.community.totalContributions > 1 ? 's' : ''} reçu{launch.community.totalContributions > 1 ? 's' : ''} à ce jour.</p>
          )}
        </div>

        <div className="mt-8 rounded-[28px] bg-[#f5f5f7] p-5 sm:p-8">
          {launch.features.contributions ? (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div role="group" aria-label="Type de message" className="grid grid-cols-3 gap-2">
                {([
                  ['contribution', 'Remarque'],
                  ['suggestion', 'Idée'],
                  ['signalement', 'Anomalie'],
                ] as const).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    aria-pressed={kind === k}
                    className={`rounded-full py-2 text-[13px] font-semibold transition ${kind === k ? 'bg-[#1d1d1f] text-white' : 'bg-white text-[#1d1d1f]'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="pp-title" className="mb-1.5 block text-[12.5px] font-semibold text-[#1d1d1f]">Titre</label>
                <input id="pp-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder="En une phrase…" className="w-full rounded-xl bg-white px-3.5 py-2.5 text-[14px] text-[#1d1d1f] ring-1 ring-black/10" required />
              </div>
              <div>
                <label htmlFor="pp-msg" className="mb-1.5 block text-[12.5px] font-semibold text-[#1d1d1f]">Votre message</label>
                <textarea id="pp-msg" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={3000} placeholder="Dites-nous ce que vous avez essayé ou ce que vous aimeriez améliorer…" className="w-full rounded-xl bg-white px-3.5 py-2.5 text-[14px] text-[#1d1d1f] ring-1 ring-black/10" required />
              </div>
              <div>
                <label htmlFor="pp-pseudo" className="mb-1.5 block text-[12.5px] font-semibold text-[#1d1d1f]">Prénom ou pseudo (facultatif)</label>
                <input id="pp-pseudo" type="text" value={pseudo} onChange={(e) => setPseudo(e.target.value)} maxLength={60} placeholder="Anonyme par défaut" className="w-full rounded-xl bg-white px-3.5 py-2.5 text-[14px] text-[#1d1d1f] ring-1 ring-black/10" />
              </div>
              {kind !== 'signalement' && (
                <label className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-[#424245]">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0071e3]" />
                  <span>J’accepte qu’un résumé de ma remarque soit publié après accord de l’équipe (sinon, elle reste privée).</span>
                </label>
              )}
              <p className="rounded-xl bg-white px-3.5 py-2.5 text-[12px] text-[#6e6e73]">
                Simulations uniquement : aucun paiement réel et aucune collecte de coordonnées bancaires. Les signalements restent toujours privés.
              </p>
              <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

              {error && <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900" role="alert">{error}</p>}
              {okMsg && <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800" role="status" data-testid="public-feedback-success"><CheckCircle2 size={16} className="mt-0.5 shrink-0" /> {okMsg}</p>}

              <button type="submit" disabled={busy} className="apple-pill inline-flex w-full items-center justify-center gap-2 py-3 text-[14.5px] disabled:opacity-60">
                {busy && <Loader2 size={15} className="animate-spin" />}
                {busy ? 'Envoi…' : 'Envoyer ma remarque'}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl bg-white p-5 text-center text-[14px] text-[#424245]" role="status">
              Le formulaire de retours est momentanément fermé. La démonstration du bureau reste accessible librement ci-dessus.
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-center text-[13px]">
          <a href="/disponibilites" className="inline-flex items-center gap-1 font-medium text-[#0071e3] hover:underline">
            Disponibilités des fonctions <ArrowRight size={13} />
          </a>
          <a href="/espace-personnel" className="inline-flex items-center gap-1 text-[#6e6e73] hover:text-[#0071e3]">
            Espace personnel (ouverture progressive) <ArrowRight size={13} />
          </a>
        </div>
      </div>
    </section>
  );
}
