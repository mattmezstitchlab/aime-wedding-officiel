import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, History, KeyRound, Loader2, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import { useLaunch } from '../contexts/LaunchContext';
import { useAuth } from '../contexts/AuthContext';
import { useWorkspace, apiFetch } from '../contexts/WorkspaceContext';
import { fieldClass, labelClass } from '../components/ui/Modal';
import { useNavigate } from 'react-router-dom';
import { ProfileAvatar } from '../components/ui/ProfileAvatar';
import { safeInternalNext } from '../lib/safeNext';
import { VITRINE_UNIVERSES, isUniverseId, universeById } from '../lib/universes';

interface ProfilePayload {
  profile: {
    user_id: string;
    display_name: string;
    preferences: Record<string, unknown>;
    folders_state: Record<string, unknown>;
    created_at: string;
    updated_at: string;
  };
  personalWorkspaceSlug: string;
  history: Array<{ id: number; kind: string; detail: string; context_label: string; created_at: string }>;
  contributionsCount: number;
  user: { id: string; email: string; emailVerified: boolean };
}

function frDateTime(iso?: string) {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }).format(new Date(t));
}

export function PersonalSpacePage() {
  const { launch } = useLaunch();
  const { user, session, loading: authLoading, requestMagicOtp, verifyEmailOtp, signOut } = useAuth();
  const { enterLocalDemo, enterPersonalWorkspace, reportContext, openWorkspaceCreator } = useWorkspace();
  const navigate = useNavigate();

  const signupsOpen = launch.features.signups;
  const nextParam = new URLSearchParams(window.location.search).get('next') || (window.location.hostname === 'cadran.lemondeaime.com' ? '/cadran' : null);
  const pendingUniverse = new URLSearchParams(window.location.search).get('univers');
  const pendingCreate = new URLSearchParams(window.location.search).get('creer') === '1';
  const universeHint = isUniverseId(pendingUniverse) && VITRINE_UNIVERSES.includes(pendingUniverse) ? universeById(pendingUniverse) : null;
  const initialHashRef = useRef(typeof window !== 'undefined' ? window.location.hash : '');
  const magicHashHandledRef = useRef(false);
  const afterVerifyRedirectRef = useRef(false);

  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  const [profileData, setProfileData] = useState<ProfilePayload | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const targetAfterAuth = useCallback((slug: string) => {
    if (pendingCreate) return `/espace-personnel?creer=1${universeHint ? `&univers=${universeHint.id}` : ''}`;
    if (nextParam === '/cadran') return '/cadran';
    return safeInternalNext(nextParam) || '/cadran';
  }, [nextParam, pendingCreate, universeHint]);

  // Gérer les liens magiques expirés / refusés renvoyés dans l’URL par Supabase Auth
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const query = new URLSearchParams(window.location.search);
    const errCode = hash.get('error_code') || query.get('error_code') || '';
    const errDesc = hash.get('error_description') || query.get('error_description') || '';
    const err = hash.get('error') || query.get('error');
    if (err || errCode || errDesc) {
      const decoded = decodeURIComponent(errDesc.replace(/\+/g, ' '));
      setError(
        /expired|otp_expired|expir/i.test(errCode + decoded)
          ? 'Ce lien magique a expiré ou a déjà été utilisé. Demandez-en un nouveau ci-dessous.'
          : `Connexion par lien impossible (${decoded || err || errCode}). Demandez un nouveau lien magique.`,
      );
      reportContext('Lien magique expiré', 'otp-expired', 'Demander un nouveau code ci-dessous, puis recopier les 6 chiffres dans les 10 minutes');
      window.history.replaceState({}, document.title, window.location.pathname + (nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''));
      initialHashRef.current = '';
    }
  }, [nextParam]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const fetchProfile = useCallback(async (token: string) => {
    return (await apiFetch('/api/personal-profile', {
      headers: { Authorization: `Bearer ${token}` },
    }, { retries: 0 })) as ProfilePayload;
  }, []);

  const applyProfile = useCallback((res: ProfilePayload) => {
    setProfileData(res);
    setDisplayName(res.profile?.display_name || '');
    const fs = res.profile?.folders_state;
    if (fs && typeof fs === 'object') {
      if (fs.widgets && typeof fs.widgets === 'object') {
        try { localStorage.setItem('aime_desk_widgets', JSON.stringify(fs.widgets)); } catch { /* ignore */ }
      }
      if (fs.positions && typeof fs.positions === 'object') {
        try { localStorage.setItem('aime_desk_positions', JSON.stringify(fs.positions)); } catch { /* ignore */ }
      }
    }
  }, []);

  // Arrivée par lien magique (fragment #access_token=...) : profil auto-créé puis redirection vers le cadran personnel
  useEffect(() => {
    if (authLoading || !user || !session?.access_token || magicHashHandledRef.current) return;
    if (!initialHashRef.current.includes('access_token=')) return;
    magicHashHandledRef.current = true;
    initialHashRef.current = '';
    setRedirecting(true);
    (async () => {
      try {
        const prof = await fetchProfile(session.access_token!);
        applyProfile(prof);
        enterPersonalWorkspace(prof.personalWorkspaceSlug);
        if (pendingCreate) {
          setRedirecting(false);
          window.history.replaceState({}, '', '/espace-personnel');
          openWorkspaceCreator(universeHint?.id ?? null);
          return;
        }
        navigate(targetAfterAuth(prof.personalWorkspaceSlug), { replace: true });
      } catch (e) {
        setRedirecting(false);
        setError(e instanceof Error ? e.message : 'Impossible de préparer votre profil. Réessayez.');
      }
    })();
  }, [authLoading, user, session?.access_token, fetchProfile, applyProfile, enterPersonalWorkspace, navigate, targetAfterAuth, pendingCreate, universeHint, openWorkspaceCreator]);

  // Si déjà connecté et arrivant sur ?next=/cadran explicitement, permettre l’accès direct demandé
  useEffect(() => {
    if (!authLoading && user && session?.access_token && nextParam === '/cadran' && !initialHashRef.current && !afterVerifyRedirectRef.current) {
      afterVerifyRedirectRef.current = true;
      navigate('/cadran', { replace: true });
    }
  }, [authLoading, user, session?.access_token, nextParam, navigate]);

  const creatorOpenedRef = useRef(false);
  useEffect(() => {
    if (authLoading || !user || !pendingCreate || creatorOpenedRef.current) return;
    if (initialHashRef.current.includes('access_token=')) return;
    creatorOpenedRef.current = true;
    openWorkspaceCreator(universeHint?.id ?? null);
    window.history.replaceState({}, '', '/espace-personnel');
  }, [authLoading, user, pendingCreate, universeHint, openWorkspaceCreator]);

  // Chargement profil affiché uniquement sur la page de compte non redirigée automatiquement
  useEffect(() => {
    if (user && session?.access_token && !redirecting && !initialHashRef.current.includes('access_token=')) {
      fetchProfile(session.access_token)
        .then((res) => { applyProfile(res); setProfileError(null); })
        .catch((e) => setProfileError(e instanceof Error ? e.message : 'Profil momentanément indisponible.'));
    }
    if (!user) {
      setProfileData(null);
    }
  }, [user?.id, session?.access_token, redirecting, fetchProfile, applyProfile]);

  const sendMagic = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null); setInfo(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Saisissez une adresse e-mail valide.');
      return;
    }
    setBusy(true);
    try {
      const res = await requestMagicOtp(email.trim(), 'auto');
      if (res.retryAfterSeconds) setCooldown(res.retryAfterSeconds);
      if (!res.ok) { setError(res.message); return; }
      setOtpSent(true);
      setInfo(res.message);
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setInfo(null);
    setBusy(true);
    try {
      const res = await verifyEmailOtp(email, otpCode);
      if (!res.ok) { setError(res.message); return; }
      setOtpCode('');
      const token = res.accessToken || session?.access_token;
      if (!token) { setError('Session non établie par le serveur. Demandez un nouveau code.'); return; }
      setRedirecting(true);
      // Création automatique du profil (et de l’espace personnel) puis redirection directe vers le cadran personnel
      const prof = await fetchProfile(token);
      applyProfile(prof);
      enterPersonalWorkspace(prof.personalWorkspaceSlug);
      reportContext('Connexion sans mot de passe réussie', 'otp-verify', 'E-mail vérifié par Supabase Auth et profil créé');
      if (pendingCreate) {
        setRedirecting(false);
        openWorkspaceCreator(universeHint?.id ?? null);
        window.history.replaceState({}, '', '/espace-personnel');
        return;
      }
      navigate(targetAfterAuth(prof.personalWorkspaceSlug), { replace: true });
    } catch (e) {
      setRedirecting(false);
      setError(e instanceof Error ? e.message : 'Vérification impossible. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  const openPersonalBureau = async () => {
    let slug = profileData?.personalWorkspaceSlug || '';
    if (!slug && session?.access_token) {
      try { slug = (await fetchProfile(session.access_token)).personalWorkspaceSlug; } catch { /* ignore */ }
    }
    if (!slug) {
      setProfileError('Espace personnel indisponible. La démonstration publique reste accessible.');
      return;
    }
    enterPersonalWorkspace(slug);
    navigate('/cadran');
  };

  const saveProfilePrefs = async () => {
    if (!session?.access_token) return;
    setProfileSavedMsg(null);
    try {
      let widgets = {}; let positions = {};
      try { widgets = JSON.parse(localStorage.getItem('aime_desk_widgets') || '{}'); } catch { /* ignore */ }
      try { positions = JSON.parse(localStorage.getItem('aime_desk_positions') || '{}'); } catch { /* ignore */ }
      const res = (await apiFetch('/api/personal-profile', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({
          display_name: displayName,
          preferences: { ...(profileData?.profile.preferences || {}), langue: 'fr' },
          folders_state: { widgets, positions },
        }),
      }, { retries: 0 })) as { profile: { updated_at: string }; savedAt: string };
      setProfileData((prev) => prev ? { ...prev, profile: { ...prev.profile, ...res.profile, created_at: prev.profile.created_at } } : prev);
      setProfileSavedMsg('Profil, préférences et dossiers sauvegardés — restaurés à votre prochaine connexion.');
    } catch (e) {
      setProfileError(e instanceof Error ? e.message : 'Sauvegarde impossible.');
    }
  };

  const deleteAccount = async () => {
    if (!session?.access_token || confirmDelete !== 'SUPPRIMER') return;
    setBusy(true);
    setProfileError(null);
    try {
      const res = (await apiFetch('/api/personal-profile', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ action: 'delete_account', confirm: 'SUPPRIMER' }),
      }, { retries: 0 })) as { deleted?: boolean };
      if (res.deleted) {
        await signOut();
        enterLocalDemo();
        navigate('/', { replace: true });
      } else {
        setProfileError('La suppression n’a pas été confirmée par le serveur. Votre compte est toujours actif : réessayez ou écrivez-nous depuis la page confidentialité.');
      }
    } catch (e) {
      setProfileError(e instanceof Error ? e.message : 'Suppression impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-white px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <a href="/" className="inline-flex items-center gap-2 text-[14px] font-medium text-[#0071e3] hover:underline">
          <ArrowLeft size={16} /> Retour à AIME® Wedding
        </a>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[#0071e3]">AIME® Wedding</p>
          <span className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${signupsOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-[#f5f5f7] text-[#6e6e73]'}`} data-testid="signups-state-badge">
            {signupsOpen ? 'Création de compte par e-mail ouverte' : 'Création de nouveaux comptes désactivée pendant validation'}
          </span>
        </div>
        <h1 className="sf-headline mt-3 text-[38px] text-[#1d1d1f] sm:text-[54px]">Accéder à mon cadran personnel.</h1>
        {universeHint && (
          <p className="mt-4 max-w-2xl rounded-2xl bg-[#f5f5f7] px-5 py-4 text-[15px] leading-relaxed text-[#1d1d1f]" data-testid="pending-universe">
            Univers présélectionné : <strong>{universeHint.label}</strong> — {universeHint.verb}. Après le profil, vous nommerez l’espace. La place choisie n’accorde aucun droit d’administration.
          </p>
        )}
        <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73]">
          Une seule adresse e-mail suffit : recevez un lien magique et un code temporaire, sans mot de passe. Le cadran de démonstration fictif Camille &amp; Gabriel reste ouvert sans compte.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-[#f5f5f7] p-5">
          <p className="text-[13.5px] text-[#424245]">Envie d’essayer sans e-mail ? Le mariage fictif local est toujours disponible.</p>
          <button type="button" onClick={() => { enterLocalDemo(); navigate('/cadran?view=public'); }} className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#1d1d1f] ring-1 ring-black/10" data-testid="personal-goto-demo">
            Ouvrir la démonstration
          </button>
        </div>

        <div className="mt-6 rounded-[32px] border border-black/[0.07] bg-white p-6 shadow-[0_12px_36px_rgba(0,0,0,0.04)] sm:p-9" data-testid="personal-mode-panel">
          {authLoading ? (
            <div className="flex items-center gap-2 py-6 text-[14px] text-[#6e6e73]"><Loader2 size={16} className="animate-spin" /> Vérification de session…</div>
          ) : redirecting ? (
            <div className="flex items-center gap-2 py-8 text-[14px] text-[#6e6e73]" data-testid="auth-redirecting">
              <Loader2 size={18} className="animate-spin text-[#0071e3]" /> Création du profil et ouverture de votre cadran personnel…
            </div>
          ) : user ? (
            <div data-testid="personal-account-space">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-5 py-4">
                <div className="flex items-center gap-3 min-w-0"><ProfileAvatar name={displayName||user.email?.split('@')[0]}/><div className="min-w-0">
                  <p className="text-[17px] font-semibold break-words text-[#1d1d1f]">{displayName||'Mon profil'}</p><p className="break-all text-[12px] text-[#424245]">{user.email}</p>
                  <p className="mt-1 text-[12px] font-medium text-emerald-800" data-testid="email-verified-badge">
                    {profileData?.user?.emailVerified || user.email_confirmed_at ? 'E-mail vérifié par Supabase Auth' : 'E-mail non encore confirmé'}
                  </p>
                </div></div>
                <button
                  type="button"
                  onClick={() => { void signOut().then(() => { enterLocalDemo(); setProfileData(null); setOtpSent(false); setInfo('Vous êtes déconnecté.'); }); }}
                  className="rounded-full bg-white px-4 py-1.5 text-[13px] font-medium text-[#1d1d1f]"
                  data-testid="personal-signout"
                >
                  Se déconnecter
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#0071e3]/20 bg-[#f5f9ff] p-5">
                <div>
                  <h2 className="text-[17px] font-semibold text-[#1d1d1f]">Votre espace personnel</h2>
                  <p className="mt-1 text-[13px] text-[#424245]">Vos dossiers et données enregistrés vous sont retrouvés à chaque connexion.</p>
                </div>
                <button type="button" onClick={() => void openPersonalBureau()} className="apple-pill px-5 py-2.5 text-[14px]" data-testid="open-personal-bureau-btn">
                  Accéder directement à mon cadran <ArrowRight size={15} className="ml-1.5 inline" />
                </button>
              </div>

              {profileError && <p className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-[13px] text-red-700" role="alert">{profileError}</p>}
              {profileData ? (
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2" data-testid="user-profile-card">
                  <div className="rounded-2xl bg-[#f5f5f7] p-5">
                    <h3 className="text-[15px] font-semibold text-[#1d1d1f]">Profil et préférences</h3>
                    <label htmlFor="prof-display-name" className="mt-3 block text-[12px] font-medium text-[#424245]">Nom affiché</label>
                    <input id="prof-display-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} className={fieldClass} />
                    <button type="button" onClick={() => void saveProfilePrefs()} className="mt-3 rounded-full bg-white px-4 py-2 text-[12.5px] font-semibold text-[#0071e3] ring-1 ring-[#0071e3]/25" data-testid="save-profile-btn">Sauvegarder profil et dossiers</button>
                    {profileSavedMsg && <p className="mt-2 text-[12px] text-emerald-700" role="status">{profileSavedMsg}</p>}
                    <div className="mt-4 space-y-1 text-[11.5px] text-[#6e6e73]">
                      <p>Profil créé le : {frDateTime(profileData.profile?.created_at)} (Paris)</p>
                      <p>Dernière mise à jour : {frDateTime(profileData.profile?.updated_at)} (Paris)</p>
                      <p>Contributions enregistrées : {profileData.contributionsCount}</p>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#f5f5f7] p-5">
                    <h3 className="flex items-center gap-1.5 text-[15px] font-semibold text-[#1d1d1f]"><History size={15} /> Historique récent</h3>
                    {profileData.history.length === 0 ? (
                      <p className="mt-2 text-[12.5px] text-[#6e6e73]">Aucune activité enregistrée pour l’instant.</p>
                    ) : (
                      <ul className="mt-2 max-h-44 space-y-1.5 overflow-y-auto text-[12px] text-[#424245]">
                        {profileData.history.slice(0, 10).map((h) => (
                          <li key={h.id} className="border-b border-black/5 pb-1.5 last:border-0">
                            <span className="text-[#6e6e73]">{frDateTime(h.created_at)}</span> — {h.detail || h.context_label}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ) : (
                !profileError && <p className="mt-5 text-[13px] text-[#6e6e73]">Chargement de votre profil…</p>
              )}

              <div className="mt-7 border-t border-black/10 pt-5">
                <button type="button" onClick={() => setDeleteOpen((v) => !v)} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-red-600 hover:underline" data-testid="open-delete-account">
                  <Trash2 size={14} /> Supprimer mon compte et mes données
                </button>
                {deleteOpen && (
                  <div className="mt-3 rounded-2xl bg-red-50 p-4 text-[13px] text-red-900" data-testid="delete-account-box">
                    <p>Action irréversible : votre profil, votre historique, vos espaces personnels et votre compte de connexion sont supprimés.</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      <input value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} placeholder="Tapez SUPPRIMER" aria-label="Confirmer SUPPRIMER" className="rounded-xl bg-white px-3 py-2 text-[13px] ring-1 ring-red-300 outline-none" />
                      <button type="button" onClick={() => void deleteAccount()} disabled={busy || confirmDelete !== 'SUPPRIMER'} className="rounded-full bg-red-600 px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-40" data-testid="confirm-delete-account">Supprimer définitivement</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-lg" data-testid="passwordless-only-panel">
              <div className="mb-5 flex items-center gap-3 rounded-2xl border border-black/10 p-4"><ProfileAvatar name={email.includes('@')?email.split('@')[0]:''}/><div><h2 className="text-[18px] font-semibold text-[#1d1d1f]">Mon profil AIME®</h2><p className="text-[13px] text-[#6e6e73]">Un e-mail, un accès personnel.</p></div></div>
              {!otpSent ? (
                <form onSubmit={sendMagic} className="space-y-4" data-testid="magic-email-form">
                  <div>
                    <label htmlFor="pa-email" className={labelClass}>Adresse e-mail</label>
                    <input id="pa-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.fr" className={fieldClass} data-testid="email-input" />
                  </div>
                  <button type="submit" disabled={busy || cooldown > 0} className="apple-pill inline-flex items-center gap-2 px-6 py-3 text-[14.5px] disabled:opacity-60" data-testid="send-magic-btn">
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <Mail size={16} />}
                    {cooldown > 0 ? `Renvoyer dans ${cooldown} s` : 'Recevoir mon lien magique et mon code'}
                  </button>
                  <p className="text-[12.5px] leading-relaxed text-[#6e6e73]">
                    {signupsOpen
                      ? 'Création automatique du profil au premier code vérifié, puis ouverture directe de votre cadran personnel.'
                      : 'Les comptes déjà créés peuvent se connecter. La création de nouveaux comptes par le public est temporairement fermée tant que l’envoi et la réception réels des e-mails ne sont pas validés.'}
                  </p>
                </form>
              ) : (
                <form onSubmit={verifyOtp} className="space-y-4" data-testid="otp-verify-form">
                  <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-[13.5px] text-emerald-900" role="status">
                    <p className="font-semibold">Vérifiez votre boîte de réception</p>
                    <p className="mt-1 text-[12.5px]">Un lien magique et un code temporaire ont été demandés pour <strong>{email}</strong>. Consultez aussi le dossier indésirables.</p>
                  </div>
                  <div>
                    <label htmlFor="pa-otp" className={labelClass}>Code temporaire reçu par e-mail</label>
                    <input
                      id="pa-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="123456"
                      maxLength={12}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9 ]/g, ''))}
                      className={`${fieldClass} text-center text-[20px] font-semibold tracking-[0.25em]`}
                      data-testid="otp-code-input"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button type="submit" disabled={busy || otpCode.trim().length < 4} className="apple-pill inline-flex items-center gap-2 px-6 py-3 text-[14px] disabled:opacity-60" data-testid="verify-otp-btn">
                      {busy ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />}
                      Vérifier et ouvrir mon cadran
                    </button>
                    <button type="button" onClick={() => void sendMagic()} disabled={busy || cooldown > 0} className="rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[12.5px] font-semibold text-[#1d1d1f] disabled:opacity-50" data-testid="resend-magic-btn">
                      {cooldown > 0 ? `Renvoyer dans ${cooldown} s` : 'Renvoyer lien et code'}
                    </button>
                    <button type="button" onClick={() => { setOtpSent(false); setOtpCode(''); setError(null); setInfo(null); }} className="px-2 py-2 text-[12.5px] font-medium text-[#0071e3] hover:underline" data-testid="change-email-btn">
                      Changer d’adresse
                    </button>
                  </div>
                </form>
              )}

              {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-700" role="alert" data-testid="auth-error-box">{error}</p>}
              {info && !otpSent && <p className="mt-4 rounded-xl bg-blue-50 px-4 py-3 text-[13px] text-blue-900" role="status" data-testid="auth-info-box">{info}</p>}
              <p className="mt-5 flex items-start gap-2 text-[12px] leading-relaxed text-[#6e6e73]"><ShieldCheck size={15} className="mt-0.5 shrink-0" /> Authentification Supabase Auth (signInWithOtp / verifyOtp) · session persistante sécurisée · aucun mot de passe stocké · aucune clé de service dans le navigateur.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
