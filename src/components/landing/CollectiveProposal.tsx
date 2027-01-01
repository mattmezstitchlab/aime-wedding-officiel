import React, { useState } from 'react';
import { useLaunch } from '../../contexts/LaunchContext';
import { apiFetch } from '../../contexts/WorkspaceContext';

const field = 'mt-2 block w-full rounded-xl border border-black/15 bg-white p-3 font-normal';

export function CollectiveProposal() {
  const { launch, loading } = useLaunch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<number | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !launch.features.contributions) return;
    const fields = new FormData(event.currentTarget);
    const message = String(fields.get('message') || '').trim();
    if (message.length < 12) return setError('Décrivez votre idée en 12 caractères au minimum.');
    if (/\b\d{13,19}\b|\bFR\d{25}\b/i.test(message)) return setError('Retirez les coordonnées bancaires du message.');
    setBusy(true);
    setError('');
    try {
      const result = await apiFetch('/api/launch', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'contribution', category: 'bureau', title: 'Ensemble · ' + fields.get('mission'),
          message, contact_email: fields.get('email'), consent_public: false, website: fields.get('website'),
        }),
      }, { retries: 0 }) as { ok?: boolean; id?: number };
      if (!result.ok || !result.id) throw new Error();
      setReceipt(result.id);
    } catch {
      setError('Réception non confirmée. Gardez une copie de votre proposition et réessayez plus tard.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mt-4 border-t border-black/15 pt-5">
      <summary className="apple-link cursor-pointer py-2 font-semibold">Proposer ma contribution</summary>
      {receipt ? <p role="status">Proposition privée reçue sous la référence n° {receipt}. Merci !</p>
        : !launch.features.contributions ? <p role="status">{loading ? 'Vérification de la disponibilité…' : 'Les propositions sont momentanément fermées.'}</p>
        : <form onSubmit={submit} className="mt-3 space-y-4">
          <p className="text-sm leading-relaxed">Votre message sera transmis à l’équipe de LE MONDE AIME et restera privé. Aucun rôle ni accès n’est attribué par cet envoi. N’indiquez aucune donnée bancaire. <a href="/confidentialite" className="underline">Confidentialité</a></p>
          <fieldset disabled={busy} className="space-y-4">
            <label className="block font-medium">Je souhaite aider à…
              <select name="mission" className={field}>
                <option>Animer un atelier</option><option>Accueillir les participants</option>
                <option>Organiser un événement</option><option>Documenter et transmettre</option><option>Proposer une autre idée</option>
              </select>
            </label>
            <label className="block font-medium">Ma proposition
              <textarea name="message" rows={4} minLength={12} maxLength={3000} required className={field} />
            </label>
            <label className="block font-medium">Mon e-mail pour recevoir une réponse (facultatif)
              <input type="email" name="email" autoComplete="email" maxLength={180} className={field} />
            </label>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          </fieldset>
          {error && <p role="alert" className="text-red-800">{error}</p>}
          <button type="submit" className="apple-pill px-6 py-3" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer ma proposition'}</button>
        </form>}
    </details>
  );
}
