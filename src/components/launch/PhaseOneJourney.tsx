import React, { useState } from 'react';
import { Accessibility, ArrowRight, BriefcaseBusiness, CheckCircle2, Heart, Loader2, Mail, MessageSquareHeart, ShieldAlert, Zap } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useLaunch } from '../../contexts/LaunchContext';
import { CATEGORIES } from '../../lib/launchShared.js';
import { apiFetch } from '../../contexts/WorkspaceContext';
import type { AppId } from '../../types';
import { FeatureStatusGrid } from './FeatureStatusGrid';
import { fieldClass, labelClass } from '../ui/Modal';

export function PhaseOneJourney() {
  const { switchMode, requestOpenApp, openPublicInvite } = useWorkspace();
  const { launch, refreshLaunch, counterReal } = useLaunch();

  const [kind, setKind] = useState<'contribution' | 'suggestion' | 'signalement'>('contribution');
  const [category, setCategory] = useState('bureau');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [authorLabel, setAuthorLabel] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [consentPublic, setConsentPublic] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot anti-robots
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);

  const openRoleApp = (target: AppId) => {
    if (switchModeToWeddingIfNeeded()) {
      window.setTimeout(() => requestOpenApp(target), 80);
    } else {
      requestOpenApp(target);
    }
  };

  const switchModeToWeddingIfNeeded = () => {
    // Le trio Mariés / Prestataires / Invités correspond au mode Mariage du bureau.
    switchMode('wedding');
    return true;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessInfo(null);
    if (title.trim().length < 3) return setFormError('Donnez un titre d’au moins 3 caractères.');
    if (message.trim().length < 12) return setFormError('Décrivez votre retour en au moins 12 caractères pour qu’il soit utile à l’équipe.');
    if (contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      return setFormError('L’adresse e-mail facultative n’est pas valide.');
    }
    if (/\b\d{13,19}\b|\bFR\d{25}\b/i.test(`${title} ${message}`)) {
      return setFormError('Ne saisissez aucun numéro de carte bancaire ni IBAN : ce formulaire ne traite aucun paiement.');
    }
    setSubmitting(true);
    try {
      const res = (await apiFetch('/api/launch', {
        method: 'POST',
        body: JSON.stringify({
          kind, category,
          title: title.trim(),
          message: message.trim(),
          author_label: authorLabel.trim(),
          contact_email: contactEmail.trim(),
          consent_public: kind === 'signalement' ? false : consentPublic,
          website,
        }),
      })) as { message?: string; id?: number | null };
      setSuccessInfo(res.message || 'Votre retour a été enregistré.');
      setTitle('');
      setMessage('');
      setConsentPublic(false);
      setWebsite('');
      // Relecture du vrai compteur depuis la base, jamais d’incrément fictif côté client.
      await refreshLaunch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Envoi impossible. Réessayez dans un instant.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="participer" className="scroll-mt-0 bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-[1080px] px-6">
        <div id="histoire" className="text-center">
          <p className="text-[18px] font-semibold text-[#0071e3] sm:text-[21px]">Histoire et expérimentation</p>
          <h2 className="sf-headline mt-3 text-[36px] text-[#1d1d1f] sm:text-[56px]">
            Trois années de recherche.
            <br />
            Dix-sept jours pour apprendre ensemble.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-[18px] leading-relaxed text-[#6e6e73] sm:text-[21px]">
            AIME® est née d’une conviction simple : les outils d’un mariage — comme ceux d’une équipe — ne devraient pas se contredire. Pendant dix-sept jours, nous ouvrons le laboratoire. Vous testez le bureau classique, et vos retours décident de la suite.
          </p>
        </div>

        {/* Accès direct par rôle + cadran */}
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: 'Bureau Mariés', desc: 'Budget, planning, tables et causalité.', icon: Heart, color: 'text-rose-500 bg-rose-50', run: () => openRoleApp('overview') },
            { title: 'Bureau Prestataires', desc: 'Devis, briefs synchronisés et contrats.', icon: BriefcaseBusiness, color: 'text-blue-600 bg-blue-50', run: () => openRoleApp('vendors') },
            { title: 'Bureau Invités', desc: 'Réponses RSVP simples et sans compte.', icon: Mail, color: 'text-purple-600 bg-purple-50', run: () => openRoleApp('contacts') },
            { title: 'Causalité & simulations', desc: 'Propagation, effectif et scénarios réversibles.', icon: Zap, color: 'text-amber-600 bg-amber-50', run: () => { switchMode('wedding'); window.setTimeout(() => requestOpenApp('causality'), 80); } },
          ].map((card) => (
            <div key={card.title} className={`rounded-[28px] bg-[#f5f5f7] p-6 text-center ${!launch.features.demo ? 'opacity-60' : ''}`}>
              <span className={`mx-auto flex h-11 w-11 items-center justify-center rounded-2xl ${card.color}`}><card.icon size={22} /></span>
              <h3 className="mt-4 text-[19px] font-semibold tracking-tight text-[#1d1d1f]">{card.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6e6e73]">{card.desc}</p>
              <button
                type="button"
                onClick={card.run}
                disabled={false}
                className="apple-link mt-4 inline-flex items-center gap-1 text-[14px] font-medium disabled:cursor-not-allowed disabled:text-[#86868b]"
              >
                Explorer <ArrowRight size={14} />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-center text-[13px] text-[#6e6e73]">
          <span>Pour tester l’expérience d’un invité sans compte :</span>
          <button type="button" onClick={() => openPublicInvite()} className="apple-link font-medium disabled:text-[#86868b]" disabled={!launch.features.demo}>
            Ouvrir la vue Invité de démonstration →
          </button>
        </div>

        {/* Formulaire de contribution et signalement */}
        <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="rounded-[32px] bg-[#f5f5f7] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0071e3]"><MessageSquareHeart size={18} /> Votre voix compte</span>
                <span className="text-[12px] text-[#6e6e73]">Modération avant toute publication</span>
              </div>
              <h3 className="sf-title mt-2 text-[28px] text-[#1d1d1f]">Contribuer ou signaler un problème.</h3>

              {!launch.features.contributions ? (
                <div className="mt-6 rounded-2xl bg-white p-5 text-[14px] leading-relaxed text-[#424245] ring-1 ring-black/5" role="status" data-testid="contribution-disabled">
                  <p className="font-semibold text-[#1d1d1f]">Formulaire actuellement fermé.</p>
                  <p className="mt-1.5">{launch.featureStatuses.contributions.note} Ce contrôle est aussi appliqué côté serveur : aucun message ne peut contourner cette fermeture.</p>
                </div>
              ) : (
                <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                  <div role="group" aria-label="Type de retour" className="grid grid-cols-3 gap-2">
                    {([
                      ['contribution', 'Contribution'],
                      ['suggestion', 'Suggestion'],
                      ['signalement', 'Signalement'],
                    ] as const).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setKind(val)}
                        className={`rounded-2xl py-2.5 text-[13px] font-semibold transition ${kind === val ? 'bg-[#1d1d1f] text-white shadow-sm' : 'bg-white text-[#1d1d1f] ring-1 ring-black/8 hover:bg-white/80'}`}
                        aria-pressed={kind === val}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {kind === 'signalement' && (
                    <p className="flex items-start gap-2 rounded-xl bg-blue-50 px-3.5 py-2.5 text-[12.5px] text-blue-950">
                      <ShieldAlert size={15} className="mt-0.5 shrink-0" /> Un signalement est toujours traité en privé et n’est jamais publié sur le site.
                    </p>
                  )}

                  <div>
                    <label htmlFor="contrib-cat" className={labelClass}>Catégorie</label>
                    <select id="contrib-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={fieldClass}>
                      {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="contrib-title" className={labelClass}>Titre du retour *</label>
                    <input id="contrib-title" type="text" maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Ajouter un filtre sur le plan de table" className={fieldClass} required />
                  </div>
                  <div>
                    <label htmlFor="contrib-msg" className={labelClass}>Votre message *</label>
                    <textarea id="contrib-msg" rows={4} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Décrivez votre expérience, votre idée ou les étapes pour reproduire un problème." className={fieldClass} required />
                    <p className="mt-1 text-[11.5px] text-[#6e6e73]">{message.length} / 4000 caractères</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contrib-author" className={labelClass}>Prénom ou pseudo affiché (facultatif)</label>
                      <input id="contrib-author" type="text" maxLength={60} value={authorLabel} onChange={(e) => setAuthorLabel(e.target.value)} placeholder="Anonyme par défaut" className={fieldClass} />
                    </div>
                    <div>
                      <label htmlFor="contrib-email" className={labelClass}>E-mail de contact privé (facultatif)</label>
                      <input id="contrib-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Jamais publié" className={fieldClass} />
                    </div>
                  </div>

                  {kind !== 'signalement' && (
                    <label className="flex items-start gap-2.5 rounded-xl bg-white/70 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#424245]">
                      <input type="checkbox" checked={consentPublic} onChange={(e) => setConsentPublic(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#0071e3]" />
                      <span>J’autorise l’équipe, après modération, à publier un <strong>résumé</strong> de ma suggestion avec mon prénom/pseudo ci-dessus. Mon message complet et mon e-mail restent privés.</span>
                    </label>
                  )}

                  {/* Honeypot invisible aux humains */}
                  <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" />

                  <div className="rounded-xl bg-white px-3.5 py-2.5 text-[12px] text-[#6e6e73]">
                    Fonctions financières : simulations uniquement. <strong>Aucun paiement réel</strong> et aucune collecte de coordonnées bancaires — ne saisissez jamais de numéro de carte ni d’IBAN.
                  </div>

                  {formError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700" role="alert">{formError}</p>}
                  {successInfo && (
                    <div className="rounded-xl bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900" role="status" data-testid="contribution-success">
                      <p className="flex items-start gap-2 font-medium"><CheckCircle2 size={16} className="mt-0.5 shrink-0" /> {successInfo}</p>
                      {counterReal && <p className="mt-1 text-[12px]">Total réel actuel enregistré en base : {launch.community.totalContributions} (rechargé depuis le serveur).</p>}
                    </div>
                  )}

                  <button type="submit" disabled={submitting} className="apple-pill inline-flex items-center gap-2 px-6 py-3 text-[15px] disabled:opacity-60" data-testid="submit-contribution">
                    {submitting ? <Loader2 size={16} className="animate-spin" /> : null}
                    {submitting ? 'Envoi en cours…' : kind === 'signalement' ? 'Envoyer le signalement privé' : 'Envoyer à l’équipe'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* État des fonctions sensibles */}
          <div className="lg:col-span-5">
            <div className="rounded-[32px] border border-black/[0.06] bg-white p-6 shadow-sm sm:p-7">
              <h3 className="sf-title text-[22px] text-[#1d1d1f]">État clair des accès.</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#6e6e73]">Aucune fonction sensible n’est ouverte par défaut sans vérification. Chaque activation est contrôlée côté serveur.</p>
              <div className="mt-5 space-y-3" data-testid="sensitive-status-list">
                {(['demo', 'signups', 'weddings', 'invitations', 'contributions', 'releases'] as const).map((k) => {
                  const st = launch.featureStatuses[k];
                  return (
                    <div key={k} className="flex items-start justify-between gap-3 border-b border-black/5 pb-3 last:border-0 last:pb-0">
                      <div>
                        <p className="text-[13px] font-semibold text-[#1d1d1f]">{st.label}</p>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-[#6e6e73]">{k === 'signups' ? 'Vérification réelle exigée avant activation' : st.enabled ? st.note.split(' · ')[0] : 'Contrôle serveur actif'}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${st.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-[#f5f5f7] text-[#6e6e73]'}`}>
                        {st.enabled ? 'Active' : 'Indisponible'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap gap-3 text-[12.5px]">
                <a href="/espace-personnel" className="apple-link font-medium">Espace personnel →</a>
                <a href="/admin" className="text-[#6e6e73] hover:text-[#0071e3]">Accès administrateur</a>
              </div>
              <p className="mt-4 flex items-start gap-2 rounded-xl bg-[#f5f5f7] p-3 text-[11.5px] leading-relaxed text-[#424245]">
                <Accessibility size={16} className="mt-0.5 shrink-0 text-[#0071e3]" />
                La démonstration publique utilise des espaces préchargés isolés. Elle ne supprime et ne remplace jamais les données réelles.
              </p>
            </div>
          </div>
        </div>

        {/* Grille complète des six drapeaux serveur */}
        <div className="mt-12">
          <FeatureStatusGrid />
        </div>
      </div>
    </section>
  );
}
