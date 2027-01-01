import { CockpitPanel } from '../components/admin/CockpitPanel';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Lock, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../contexts/WorkspaceContext';
import { useLaunch } from '../contexts/LaunchContext';
import { useAuth } from '../contexts/AuthContext';
import { FEATURE_DESCRIPTIONS, FEATURE_KEYS, KIND_LABELS, MODERATION_LABELS, RELEASE_KIND_LABELS } from '../lib/launchShared.js';
import type { FeatureKey, LaunchFeatures } from '../lib/launchShared';
import { fieldClass, labelClass } from '../components/ui/Modal';
import { formatParisDate } from '../lib/launchShared.js';

interface AdminContribution {
  id: number;
  kind: string;
  category: string;
  title: string;
  message: string;
  author_label: string;
  contact_email: string;
  consent_public: boolean;
  status: string;
  priority: string;
  admin_note: string;
  is_public: boolean;
  public_summary: string;
  created_at: string;
}

interface AdminRelease {
  id: number;
  version: string;
  title: string;
  summary: string;
  kind: string;
  status: string;
  published: boolean;
  sort_order: number;
}

interface AdminData {
  cockpit?: unknown;
  admin: { kind: string; label: string };
  diagnostics: { serviceRoleConfigured: boolean; adminTokenConfigured: boolean };
  settings: {
    features: LaunchFeatures;
    signups_verified: boolean;
    signups_note: string;
    phase_override: string;
    updated_at?: string | null;
  };
  state: { phaseLabel: string; timePeriod: string; features: LaunchFeatures };
  contributions: AdminContribution[];
  counts: { total: number; byStatus: Record<string, number> };
  releases: AdminRelease[];
}

export function AdminPage() {
  const { refreshLaunch } = useLaunch();
  const { session, user, loading: authLoading, requestMagicOtp, verifyEmailOtp, signOut } = useAuth();
  const [legacyToken, setLegacyToken] = useState(''); // secours technique en mémoire uniquement
  const [authKind, setAuthKind] = useState<'session' | 'legacy' | null>(null);
  const token = authKind === 'session' ? session?.access_token || '' : legacyToken;
  const [tokenInput, setTokenInput] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpInfo, setOtpInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const requestId = useRef(0);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown(n => Math.max(0, n - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);
  const [videoDiag, setVideoDiag] = useState<Record<string, unknown> | null>(null);
  const [privacyAdmin, setPrivacyAdmin] = useState<Record<string, unknown> | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Brouillons locaux des formulaires admin
  const [flagsDraft, setFlagsDraft] = useState<LaunchFeatures | null>(null);
  const [overrideDraft, setOverrideDraft] = useState<string>('auto');
  const [signupsVerifiedDraft, setSignupsVerifiedDraft] = useState(false);
  const [signupsNoteDraft, setSignupsNoteDraft] = useState('');

  const [relDraft, setRelDraft] = useState({ id: 0, version: '', title: '', summary: '', kind: 'improvement', status: 'shipped', published: false, sort_order: 10 });
  const [rowEdits, setRowEdits] = useState<Record<number, { status: string; priority: string; public_summary: string; is_public: boolean; admin_note: string }>>({});

  const adminFetch = useCallback(async (init?: RequestInit) => {
    return apiFetch('/api/launch-admin', {
      ...init,
      headers: {
        ...(init?.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    }, { retries: 0 }) as Promise<AdminData & Record<string, unknown>>;
  }, [token]);

  const load = useCallback(async (tok?: string, kind?: 'session' | 'legacy') => {
    const useTok = tok ?? token;
    if (!useTok) return;
    const id = ++requestId.current;
    setLoading(true);
    setAuthError(null);
    try {
      const res = await apiFetch('/api/launch-admin', {
        headers: { Authorization: `Bearer ${useTok}` },
      }, { retries: 0 }) as unknown as AdminData;
      if (id !== requestId.current) return;
      setData(res);
      // Diagnostic technique vidéos du Hero réservé à l’administration (requête authentifiée par le jeton admin)
      apiFetch('/api/feedback', { headers: { Authorization: `Bearer ${useTok}` } }, { retries: 0 })
        .then((d) => { if (id === requestId.current) setPrivacyAdmin(d as Record<string, unknown>); })
        .catch(() => { if (id === requestId.current) setPrivacyAdmin({ error: 'Liste non disponible.' }); });
      apiFetch('/api/hero-videos-status', { headers: { Authorization: `Bearer ${useTok}` } }, { retries: 0 })
        .then((d) => { if (id === requestId.current) setVideoDiag(d as Record<string, unknown>); })
        .catch(() => { if (id === requestId.current) setVideoDiag({ error: 'Diagnostic vidéo non disponible sur ce serveur.' }); });
      setFlagsDraft({ ...res.settings.features });
      setOverrideDraft(res.settings.phase_override);
      setSignupsVerifiedDraft(res.settings.signups_verified);
      setSignupsNoteDraft(res.settings.signups_note || '');
      const edits: typeof rowEdits = {};
      for (const c of res.contributions) {
        edits[c.id] = { status: c.status, priority: c.priority, public_summary: c.public_summary || '', is_public: c.is_public, admin_note: c.admin_note || '' };
      }
      setRowEdits(edits);
      if (kind) setAuthKind(kind);
      if (kind === 'legacy' && tok) setLegacyToken(tok);
      setTokenInput('');
    } catch (err) {
      if (id !== requestId.current) return;
      setData(null);
      setAuthError(err instanceof Error ? err.message : 'Accès refusé.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [token]);

  const lock = useCallback(() => {
    requestId.current++;
    setLoading(false); setData(null); setLegacyToken(''); setAuthKind(null); setTokenInput('');
    setFlagsDraft(null); setPrivacyAdmin(null); setVideoDiag(null); setRowEdits({});
    setNotice(null); setActionError(null); setAuthError(null); setOtpInfo(''); setOtpSent(false); setCode('');
  }, []);

  // Ne jamais afficher les données d’un autre compte, y compris après un changement de session dans un autre onglet.
  const sessionMatches = Boolean(session?.access_token && user?.email && data?.admin.label.toLowerCase() === user.email.toLowerCase());
  const authenticated = Boolean(data && (authKind === 'legacy' ? token : authKind === 'session' && sessionMatches));
  useEffect(() => {
    if (!authLoading && data && authKind === 'session' && !sessionMatches) lock();
  }, [authLoading, data, authKind, sessionMatches, lock]);

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null); setOtpInfo(''); setOtpBusy(true);
    try {
      // Connexion à un compte existant uniquement, aucune ouverture d’inscription.
      const result = await requestMagicOtp(email.trim(), 'login');
      if (result.retryAfterSeconds) setCooldown(result.retryAfterSeconds);
      if (!result.ok) { setAuthError(result.message); return; }
      setOtpSent(true); setOtpInfo(result.message);
    } finally { setOtpBusy(false); }
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null); setOtpBusy(true);
    try {
      const result = await verifyEmailOtp(email, code);
      if (!result.ok || !result.accessToken) { setAuthError(result.message || 'Session non établie.'); return; }
      setCode(''); setOtpInfo('');
      await load(result.accessToken, 'session');
    } finally { setOtpBusy(false); }
  };


  const runAction = async (payload: Record<string, unknown>, okLabel?: string) => {
    setActionError(null);
    setNotice(null);
    try {
      const res = await adminFetch({ method: 'POST', body: JSON.stringify(payload) });
      setNotice(String(res.message || okLabel || 'Enregistré.'));
      await load();
      await refreshLaunch();
      return res;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action refusée par le serveur.');
      return null;
    }
  };

  const saveSettings = async () => {
    if (!flagsDraft) return;
    await runAction({
      action: 'update_settings',
      features: flagsDraft,
      phase_override: overrideDraft,
      signups_verified: signupsVerifiedDraft,
      signups_note: signupsNoteDraft,
    });
  };

  const filteredContributions = (data?.contributions || []).filter((c) => filterStatus === 'all' || c.status === filterStatus);


  return (
    <div className="min-h-screen bg-[#f5f5f7] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a href="/" className="inline-flex items-center gap-2 text-[14px] font-medium text-[#0071e3] hover:underline"><ArrowLeft size={16} /> Site public</a>
          <a href="/cadran" className="text-[13px] font-medium text-[#0071e3]">Ouvrir le cadran</a>
        </div>

        <div className="mt-6 flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#12283c] text-white"><ShieldCheck size={22} /></div>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#0071e3]">LE MONDE AIME · Privé</p>
            <h1 className="sf-headline text-[34px] text-[#1d1d1f] sm:text-[44px]">Cockpit d’administration.</h1>
            <p className="mt-1 text-[14px] text-[#6e6e73]">Authentification vérifiée côté serveur. Aucune clé de service n’est présente dans cette page.</p>
          </div>
        </div>

        {!authenticated || !data ? (
          <div className="mt-8 max-w-xl rounded-[28px] bg-white p-7 shadow-sm">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-[#1d1d1f]"><Lock size={17} /> Connexion privée</p>
            <p className="mt-2 text-[14px] leading-relaxed text-[#6e6e73]">Connectez-vous avec votre adresse e-mail autorisée. Un code à usage unique confirme votre identité. Les droits d’administration sont vérifiés sur le serveur.</p>
            {authLoading ? <p className="mt-5 text-sm text-[#6e6e73]">Vérification de la session…</p> : session?.access_token && user ? (
              <div className="mt-5 space-y-3">
                <p className="rounded-xl bg-[#f5f5f7] p-3 text-sm">Compte connecté : <strong>{user.email}</strong></p>
                <button type="button" disabled={loading || otpBusy} onClick={() => void load(session.access_token, 'session')} className="apple-pill inline-flex items-center gap-2 px-6 py-2.5 text-[14px] disabled:opacity-50">{loading && <Loader2 size={15} className="animate-spin" />} Ouvrir le cockpit</button>
                <button type="button" onClick={async () => { lock(); await signOut(); }} className="ml-3 text-sm text-[#0071e3] underline">Changer de compte</button>
              </div>
            ) : (
              <>
                <form onSubmit={sendCode} className="mt-5 space-y-3">
                  <label className={labelClass} htmlFor="admin-email">Adresse e-mail</label>
                  <input id="admin-email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setOtpSent(false); setCode(''); setOtpInfo(''); }} required autoComplete="email" placeholder="Votre adresse e-mail" className={fieldClass} disabled={otpBusy || loading} />
                  <button type="submit" disabled={otpBusy || loading || cooldown > 0 || !email.trim()} className="apple-pill inline-flex items-center gap-2 px-6 py-2.5 text-[14px] disabled:opacity-50">{otpBusy && !otpSent && <Loader2 size={15} className="animate-spin" />}{cooldown > 0 ? `Renvoyer dans ${cooldown} s` : otpSent ? 'Renvoyer le code' : 'Recevoir un code'}</button>
                </form>
                {otpSent && <form onSubmit={verifyCode} className="mt-5 space-y-3">
                  <label className={labelClass} htmlFor="admin-code">Code reçu par e-mail</label>
                  <input id="admin-code" type="text" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))} required placeholder="000000" className={fieldClass} />
                  <button type="submit" disabled={otpBusy || loading || code.length < 6} className="apple-pill inline-flex items-center gap-2 px-6 py-2.5 text-[14px] disabled:opacity-50">{otpBusy && <Loader2 size={15} className="animate-spin" />} Se connecter</button>
                  <p className="text-[12px] text-[#6e6e73]">Si vous utilisez le lien magique à la place du code, revenez ensuite sur cette page avec votre session connectée.</p>
                </form>}
              </>
            )}
            {otpInfo && <p className="mt-4 rounded-xl bg-blue-50 px-3.5 py-2.5 text-[13px] text-[#1d1d1f]" role="status">{otpInfo}</p>}
            <details className="mt-6 border-t border-black/10 pt-4 text-[13px] text-[#6e6e73]">
              <summary className="cursor-pointer">Accès technique de secours</summary>
              <form onSubmit={(e) => { e.preventDefault(); void load(tokenInput.trim(), 'legacy'); }} className="mt-3 space-y-3">
                <input type="password" value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} placeholder="Jeton réservé à la maintenance" aria-label="Jeton administrateur" className={fieldClass} autoComplete="off" />
                <button type="submit" disabled={loading || otpBusy || !tokenInput.trim()} className="apple-pill inline-flex items-center gap-2 px-6 py-2.5 text-[14px] disabled:opacity-50">Ouvrir avec le jeton</button>
              </form>
            </details>
            {authError && <p className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700" role="alert">{authError}</p>}
          </div>
        ) : (
          <div className="mt-8 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3.5 text-[13px] shadow-sm">
              <span>Session : <strong>{data.admin.label}</strong> · Base service role : {data.diagnostics.serviceRoleConfigured ? 'configurée' : 'ABSENTE'}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3.5 py-1.5 font-medium text-[#0071e3]"><RefreshCw size={13} /> Recharger</button>
                <button type="button" onClick={async () => { const wasSession = authKind === 'session'; lock(); if (wasSession) await signOut(); }} className="rounded-full bg-[#f5f5f7] px-3.5 py-1.5 text-[#1d1d1f]">Verrouiller</button>
              </div>
            </div>

            {notice && <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-[13.5px] font-medium text-emerald-800" role="status">{notice}</div>}
            {actionError && <div className="rounded-2xl bg-red-50 px-4 py-3 text-[13.5px] font-medium text-red-800" role="alert">{actionError}</div>}

            <CockpitPanel initial={data.cockpit} onSave={config=>runAction({action:"save_cockpit",config})}/>
            <details className="space-y-5"><summary className="cursor-pointer rounded-2xl bg-white p-5 font-semibold">Administration historique · lancement, modération et diagnostics</summary>
            {/* 1. Configuration sécurisée des 6 activations indépendantes */}
            {flagsDraft && (
              <section className="rounded-[28px] bg-white p-6 shadow-sm sm:p-8" aria-label="Configuration des activations">
                <h2 className="sf-title text-[24px] text-[#1d1d1f]">1. Activations indépendantes et période</h2>
                <p className="mt-1 text-[13.5px] text-[#6e6e73]">Chaque interrupteur est revérifié côté serveur sur les routes concernées. État courant calculé : <strong>{data.state.phaseLabel}</strong>.</p>

                <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {FEATURE_KEYS.map((k: FeatureKey) => (
                    <label key={k} className={`flex items-start justify-between gap-4 rounded-2xl border p-4 cursor-pointer ${flagsDraft[k] ? 'border-[#0071e3]/40 bg-blue-50/40' : 'border-black/8 bg-white'}`}>
                      <div>
                        <p className="text-[14px] font-semibold text-[#1d1d1f]">{data.state.features[k] === flagsDraft[k] ? '' : ''}{featureLabel(k)}</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-[#6e6e73]">{FEATURE_DESCRIPTIONS[k]}</p>
                      </div>
                      <input type="checkbox" checked={Boolean(flagsDraft[k])} onChange={(e) => setFlagsDraft((d) => (d ? { ...d, [k]: e.target.checked } : d))} className="mt-1 h-5 w-5 accent-[#0071e3]" data-testid={`toggle-${k}`} />
                    </label>
                  ))}
                </div>

                <div className="mt-6 rounded-2xl bg-[#f5f5f7] p-5">
                  <p className="text-[13.5px] font-semibold text-[#1d1d1f]">Verrou spécifique inscriptions / connexion</p>
                  <p className="mt-1 text-[12.5px] text-[#6e6e73]">Même coché ci-dessus, le drapeau « Inscriptions et connexion » reste inopérant côté serveur tant que la case ci-dessous n’est pas cochée avec une note de vérification précise.</p>
                  <label className="mt-3 flex items-start gap-2.5 text-[13px] font-medium text-[#1d1d1f]">
                    <input type="checkbox" checked={signupsVerifiedDraft} onChange={(e) => setSignupsVerifiedDraft(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0071e3]" />
                    Je confirme que le parcours réel d’inscription/connexion a été testé de bout en bout en environnement cible
                  </label>
                  <input type="text" value={signupsNoteDraft} onChange={(e) => setSignupsNoteDraft(e.target.value)} placeholder="Note de vérification (ex. date, environnement, e-mail testé — 10 caractères min.)" aria-label="Note de vérification inscription" className={`${fieldClass} mt-3`} />
                </div>

                <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
                  <div className="w-full max-w-sm">
                    <label htmlFor="phase-override" className={labelClass}>Période affichée publiquement (heure de Paris)</label>
                    <select id="phase-override" value={overrideDraft} onChange={(e) => setOverrideDraft(e.target.value)} className={fieldClass}>
                      <option value="auto">Automatique selon l’horloge (recommandé en production)</option>
                      <option value="1">Aperçu forcé Phase 1</option>
                      <option value="2">Aperçu forcé Phase 2 (et Phase 1)</option>
                      <option value="3">Aperçu forcé Phase 3 (compte à rebours 18 janvier)</option>
                    </select>
                    {overrideDraft !== 'auto' && <p className="mt-1.5 text-[11.5px] font-medium text-amber-700">Aperçu forcé actif : pensez à revenir sur « Automatique » après vérification.</p>}
                  </div>
                  <button type="button" onClick={() => void saveSettings()} className="apple-pill inline-flex items-center gap-2 px-6 py-3 text-[14px]" data-testid="admin-save-settings">
                    <Save size={15} /> Enregistrer la configuration
                  </button>
                </div>
              </section>
            )}

            {/* 2. Modération des retours (conservés, jamais supprimés) */}
            <section className="rounded-[28px] bg-white p-6 shadow-sm sm:p-8" aria-label="Modération des contributions">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="sf-title text-[24px] text-[#1d1d1f]">2. Contributions et signalements ({data.counts.total})</h2>
                  <p className="mt-1 text-[13px] text-[#6e6e73]">Comptes réels lus depuis la base · aucune suppression possible (archivage uniquement) · signalements toujours privés.</p>
                </div>
                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className={`${fieldClass} w-auto`} aria-label="Filtrer par statut">
                  <option value="all">Tous les statuts</option>
                  {Object.entries(MODERATION_LABELS).map(([k, v]) => <option key={k} value={k}>{v} ({data.counts.byStatus[k] || 0})</option>)}
                </select>
              </div>

              {filteredContributions.length === 0 ? (
                <p className="mt-6 rounded-2xl bg-[#f5f5f7] p-8 text-center text-[14px] text-[#6e6e73]">Aucune contribution dans ce filtre pour l’instant. Le compteur public est le compte réel de la base.</p>
              ) : (
                <div className="mt-6 space-y-4">
                  {filteredContributions.map((c) => {
                    const ed = rowEdits[c.id] || { status: c.status, priority: c.priority, public_summary: c.public_summary || '', is_public: c.is_public, admin_note: c.admin_note || '' };
                    const setEd = (patch: Partial<typeof ed>) => setRowEdits((prev) => ({ ...prev, [c.id]: { ...ed, ...patch } }));
                    return (
                      <article key={c.id} className="rounded-2xl border border-black/8 bg-[#fafafc] p-5" data-testid={`admin-contribution-${c.id}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#1d1d1f] px-2.5 py-0.5 text-[11px] font-semibold text-white">n°{c.id}</span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${c.kind === 'signalement' ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'}`}>{KIND_LABELS[c.kind] || c.kind}</span>
                            <span className="text-[12px] font-medium text-[#6e6e73]">{c.category} · {formatParisDate(c.created_at, { withTime: true })}</span>
                          </div>
                          <span className="text-[11.5px] text-[#6e6e73]">Consentement publication : <strong>{c.consent_public ? 'oui' : 'non'}</strong></span>
                        </div>
                        <h3 className="mt-3 text-[16px] font-semibold text-[#1d1d1f]">{c.title}</h3>
                        <p className="mt-1.5 whitespace-pre-line rounded-xl bg-white p-3 text-[13.5px] text-[#424245]">{c.message}</p>
                        <p className="mt-2 text-[12px] text-[#6e6e73]">Auteur affiché : {c.author_label || 'Anonyme'} · E-mail privé (jamais public) : {c.contact_email || 'non renseigné'}</p>

                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <label className={labelClass}>Statut
                            <select value={ed.status} onChange={(e) => setEd({ status: e.target.value })} className={`${fieldClass} mt-1`}>
                              {Object.entries(MODERATION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                          </label>
                          <label className={labelClass}>Priorité
                            <select value={ed.priority} onChange={(e) => setEd({ priority: e.target.value })} className={`${fieldClass} mt-1`}>
                              <option value="low">Basse</option><option value="normal">Normale</option><option value="high">Haute</option>
                            </select>
                          </label>
                          <label className="flex items-center gap-2 self-end rounded-xl bg-white px-3 py-2.5 text-[12.5px] font-medium">
                            <input type="checkbox" checked={c.kind === 'signalement' ? false : ed.is_public} disabled={c.kind === 'signalement' || !c.consent_public} onChange={(e) => setEd({ is_public: e.target.checked })} className="accent-[#0071e3]" />
                            {c.kind === 'signalement' ? 'Jamais publié (signalement)' : !c.consent_public ? 'Consentement non donné' : 'Publier résumé'}
                          </label>
                        </div>
                        <label className={`${labelClass} mt-3`}>Résumé public modéré (obligatoire pour publier — le message brut n’est pas publié)
                          <textarea rows={2} value={ed.public_summary} onChange={(e) => setEd({ public_summary: e.target.value })} placeholder="Résumé court et fidèle destiné à la page publique" className={`${fieldClass} mt-1`} />
                        </label>
                        <label className={`${labelClass} mt-3`}>Note interne privée de modération
                          <input type="text" value={ed.admin_note} onChange={(e) => setEd({ admin_note: e.target.value })} className={`${fieldClass} mt-1`} />
                        </label>
                        <button type="button" onClick={() => void runAction({ action: 'moderate_contribution', id: c.id, ...ed })} className="apple-pill mt-3 px-5 py-2 text-[13px]">Enregistrer la modération</button>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 3. Nouveautés et journal public */}
            <section className="rounded-[28px] bg-white p-6 shadow-sm sm:p-8" aria-label="Publication des nouveautés">
              <h2 className="sf-title text-[24px] text-[#1d1d1f]">3. Avancées et journal public des évolutions</h2>
              <p className="mt-1 text-[13px] text-[#6e6e73]">Publier une entrée exige que « Publication des nouveautés » soit active côté serveur. Les entrées non publiées restent en brouillon.</p>

              <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl bg-[#f5f5f7] p-5 sm:grid-cols-2">
                <input type="text" value={relDraft.version} onChange={(e) => setRelDraft((r) => ({ ...r, version: e.target.value }))} placeholder="Version (ex. 0.4.0)" aria-label="Version nouveauté" className={fieldClass} />
                <input type="text" value={relDraft.title} onChange={(e) => setRelDraft((r) => ({ ...r, title: e.target.value }))} placeholder="Titre de l’avancée *" aria-label="Titre nouveauté" className={fieldClass} />
                <div className="flex gap-2">
                  <select value={relDraft.kind} onChange={(e) => {
                    const kind = e.target.value;
                    setRelDraft((r) => ({ ...r, kind, status: kind === 'in-development' ? 'in-development' : kind === 'improvement' ? 'shipped' : 'available' }));
                  }} className={fieldClass} aria-label="Type nouveauté">
                    {Object.entries(RELEASE_KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <select value={relDraft.status} onChange={(e) => setRelDraft((r) => ({ ...r, status: e.target.value }))} className={fieldClass} aria-label="Statut nouveauté">
                    <option value="available">Disponible</option>
                    <option value="shipped">Amélioration livrée</option>
                    <option value="in-development">En développement</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-[13px] font-medium"><input type="checkbox" checked={relDraft.published} onChange={(e) => setRelDraft((r) => ({ ...r, published: e.target.checked }))} /> Publier immédiatement</label>
                <textarea rows={3} value={relDraft.summary} onChange={(e) => setRelDraft((r) => ({ ...r, summary: e.target.value }))} placeholder="Description factuelle de l’amélioration ou du travail en cours" aria-label="Résumé nouveauté" className={`${fieldClass} sm:col-span-2`} />
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <button type="button" onClick={() => void runAction({ action: 'save_release', ...relDraft })} className="apple-pill px-5 py-2.5 text-[13px]">{relDraft.id ? 'Mettre à jour l’entrée' : 'Enregistrer l’entrée'}</button>
                  {relDraft.id !== 0 && <button type="button" onClick={() => setRelDraft({ id: 0, version: '', title: '', summary: '', kind: 'improvement', status: 'shipped', published: false, sort_order: 10 })} className="rounded-full bg-white px-4 py-2.5 text-[13px]">Nouvelle entrée</button>}
                </div>
              </div>

              <div className="mt-5 space-y-2">
                {data.releases.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fafafc] px-4 py-3">
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#1d1d1f]">{r.title} <span className="font-normal text-[#6e6e73]">({RELEASE_KIND_LABELS[r.kind] || r.kind})</span></p>
                      <p className="text-[12px] text-[#6e6e73]">{r.published ? 'Publiée publiquement' : 'Brouillon privé'}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setRelDraft({ id: r.id, version: r.version, title: r.title, summary: r.summary, kind: r.kind, status: r.status, published: r.published, sort_order: r.sort_order })} className="rounded-full bg-white px-3 py-1.5 text-[12px] font-medium">Modifier</button>
                      <button type="button" onClick={() => void runAction({ action: 'save_release', id: r.id, version: r.version, title: r.title, summary: r.summary, kind: r.kind, status: r.status, published: !r.published, sort_order: r.sort_order })} className="rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-[#0071e3]">{r.published ? 'Dépublier' : 'Publier'}</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            {/* 4. Diagnostic technique des vidéos du Hero — réservé à l’administration */}
            <section className="rounded-[28px] bg-white p-6 shadow-sm sm:p-8" aria-label="Diagnostic vidéos du Hero">
              <h2 className="sf-title text-[22px] text-[#1d1d1f]">4. Diagnostic vidéos du Hero (équipe)</h2>
              <p className="mt-1 text-[13px] text-[#6e6e73]">Ce bloc n’apparaît jamais sur le site public. Ordre imposé : 1) Wedding Attire Muse · 2) Wedding Portrait Photographer · 3) Wedding Ceremony Vows · total attendu 7 750 540 octets.</p>
              {videoDiag ? (
                (videoDiag as { files?: Array<Record<string, unknown>> }).files ? (
                  <div className="mt-4 space-y-3">
                    <p className="text-[13px] font-semibold text-[#1d1d1f]">Mode manifeste actuel : <code>{String((videoDiag as { mode?: unknown }).mode)}</code> · Fichiers locaux vérifiés : {String(Boolean((videoDiag as { localFilesVerified?: unknown }).localFilesVerified))}</p>
                    <div className="overflow-x-auto rounded-2xl border border-black/8">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-[#f5f5f7]"><tr><th className="px-3 py-2">Ordre / vidéo</th><th className="px-3 py-2">Fichier local attendu</th><th className="px-3 py-2">Taille attendue</th><th className="px-3 py-2">Taille vérifiée / disque</th><th className="px-3 py-2">Image de secours</th></tr></thead>
                        <tbody>
                          {((videoDiag as { files: Array<Record<string, unknown>> }).files).map((f, i) => (
                            <tr key={i} className="border-t border-black/5">
                              <td className="px-3 py-2 font-medium">{String(f.label || f.originalName)}</td>
                              <td className="px-3 py-2 font-mono text-[11.5px]">{String(f.localFile)}</td>
                              <td className="px-3 py-2">{String(f.expectedBytes)} o</td>
                              <td className="px-3 py-2">{f.manifestVerifiedBytes !== null && f.manifestVerifiedBytes !== undefined ? `${String(f.manifestVerifiedBytes)} o (manifeste)` : f.diskSizeBytes !== null && f.diskSizeBytes !== undefined ? `${String(f.diskSizeBytes)} o` : 'absent'}</td>
                              <td className="px-3 py-2">{f.posterPresent ? 'Présente' : 'À extraire'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="rounded-xl bg-[#f5f5f7] p-3.5 text-[12px] text-[#424245]">
                      <p className="font-semibold text-[#1d1d1f]">Pour installer les 3 fichiers fournis puis extraire les images de secours et activer le mode local :</p>
                      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[11.5px]">{String((videoDiag as { installCommandExample?: unknown }).installCommandExample || '')}</pre>
                      <p className="mt-2">Puis : <code>npm run build</code> et <code>node scripts/build-export.mjs</code>.</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-[13px] text-[#6e6e73]">{String((videoDiag as { error?: unknown }).error || 'Diagnostic indisponible.')}</p>
                )
              ) : (
                <p className="mt-3 text-[13px] text-[#6e6e73]">Chargement du diagnostic…</p>
              )}
            </section>
            {/* 5. Demandes de suppression de compte / données et résumé confidentialité des retours (admin uniquement) */}
            <section className="rounded-[28px] bg-white p-6 shadow-sm sm:p-8" aria-label="Demandes de suppression et confidentialité">
              <h2 className="sf-title text-[22px] text-[#1d1d1f]">5. Demandes de suppression et confidentialité des retours</h2>
              <p className="mt-1 text-[13px] text-[#6e6e73]">Les retours complets (remarques, problèmes, suggestions, idées, appréciations) sont listés et modérés dans la section « Contributions et signalements » ci-dessus, avec leur date et leur contexte. Ici : les demandes de suppression reçues.</p>
              {privacyAdmin && Array.isArray((privacyAdmin as { deletionRequests?: unknown[] }).deletionRequests) ? (
                (privacyAdmin as { deletionRequests: Array<Record<string, unknown>> }).deletionRequests.length === 0 ? (
                  <p className="mt-3 text-[13px] text-[#6e6e73]">Aucune demande de suppression en attente en base.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-[13px]">
                    {(privacyAdmin as { deletionRequests: Array<Record<string, unknown>> }).deletionRequests.map((r, i) => (
                      <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f5f5f7] px-4 py-2.5">
                        <span>{String(r.email)} — <strong>{String(r.status)}</strong> · {String(r.created_at).slice(0, 16).replace('T', ' ')}</span>
                        {r.status === 'pending' && (
                          <button type="button" onClick={async () => {
                            try {
                              await apiFetch('/api/feedback', { method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: r.id }) }, { retries: 0 });
                              setPrivacyAdmin((prev) => prev ? { ...prev, deletionRequests: ((prev.deletionRequests as Array<Record<string, unknown>>) || []).map((x) => x.id === r.id ? { ...x, status: 'processed' } : x) } : prev);
                            } catch { /* ignore */ }
                          }} className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#0071e3]">Marquer vérifié / traité</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )
              ) : (
                <p className="mt-3 text-[13px] text-[#6e6e73]">{privacyAdmin ? String((privacyAdmin as { error?: unknown }).error || '') : 'Chargement…'}</p>
              )}
            </section>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}

function featureLabel(k: FeatureKey) {
  const labels: Record<FeatureKey, string> = {
    demo: 'Démonstration interactive',
    signups: 'Inscriptions et connexion',
    weddings: 'Création de mariages',
    invitations: 'Invitations publiques',
    contributions: 'Contributions et signalements',
    releases: 'Publication des nouveautés',
  };
  return labels[k];
}
