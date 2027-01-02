import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, Check, Eraser, Mic, MicOff, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiFetch, useWorkspace } from '../contexts/WorkspaceContext';
import { useAuth } from '../contexts/AuthContext';
import { eur } from '../lib/format';
import { AimeGuide, AimeRosace, guideTopics, type GuideId } from './AimeGuide';
import { GUIDE_PROFILES, EMPTY_GUIDE_PROGRESS, currentStepIndex, finalAppForProfile, isGuideProfile, isStepDone, journeyForProfile, mergeJourneySnapshots, parseJourneySnapshot, type GuideProgress, type GuideProfile, type JourneySnapshot, type JourneyStep } from '../lib/guideJourney';

export function AimeOrbVisual({ size = 34 }: { size?: number; active?: boolean }) {
  return <AimeRosace size={size}/>;
}

export function AimeMessageList({ compact = false, guide = false }: { compact?: boolean; guide?:boolean }) {
  const { messages, aimeSending, runAimeAction, workspace, speak, accessibility } = useWorkspace();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastMsgLenRef = useRef(messages.length);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    // Only scroll inside the chat container, never the host window.
    if (messages.length > 0 && (messages.length !== lastMsgLenRef.current || aimeSending)) {
      el.scrollTo({ top: el.scrollHeight, behavior: accessibility.reduceMotion ? 'auto' : 'smooth' });
    } else if (messages.length > 0) {
      el.scrollTop = el.scrollHeight;
    }
    lastMsgLenRef.current = messages.length;
  }, [messages.length, aimeSending, accessibility.reduceMotion]);

  const welcomeText = guide ? "Je vous accompagne étape par étape : dites-moi qui vous êtes dans le parcours juste au-dessus, puis suivez toujours la prochaine étape — je reste là, en bas à droite, sur toutes les pages." : workspace
    ? `Bonjour, je suis AIME. Vous êtes dans « ${workspace.name} » (${eur(Number(workspace.budget_total))} de budget prévu). Cliquez sur n’importe quel outil : je m’adapte à ce que vous regardez.`
    : 'Bonjour, je suis AIME. Je guide chacun selon ce sur quoi il clique.';

  return (
    <div ref={containerRef} className={`os-scroll space-y-3 overflow-y-auto ${compact ? 'max-h-[290px] p-4' : 'flex-1 p-4'}`}>
      {messages.length === 0 && (
        <div className="flex items-start gap-2.5">
          <AimeOrbVisual size={28} />
          <div className="aime-bubble max-w-[88%] rounded-2xl rounded-tl-md bg-[#f5f5f7] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#1d1d1f]">
            {welcomeText}
          </div>
        </div>
      )}
      {messages.map((m, idx) => (
        <div key={m.id || `${idx}-${m.created_at}`} className={`flex items-start gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
          {m.role === 'aime' && <AimeOrbVisual size={26} active={m.pending} />}
          <div className={`max-w-[88%] ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`aime-bubble ${m.role==='user'?'aime-bubble-user':''} rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                m.role === 'user'
                  ? 'rounded-tr-md bg-[#0071e3] text-white'
                  : m.pending
                  ? 'animate-pulse rounded-tl-md bg-[#f5f5f7] text-[#6e6e73]'
                  : 'rounded-tl-md bg-[#f5f5f7] text-[#1d1d1f]'
              }`}
            >
              {m.content}
            </div>

            {m.meta?.simulation ? (
              <div className="aime-msg-simulation mt-2 rounded-2xl border border-[#0071e3]/15 bg-[#0071e3]/[0.04] p-3 text-[12px]">
                {(() => {
                  const s = (m.meta as { simulation: Record<string, number> }).simulation;
                  return (
                    <div className="grid grid-cols-2 gap-2">
                      <div><span className="text-[#6e6e73]">Mensualité</span><p className="text-[16px] font-bold text-[#0071e3]">{eur(s.monthlyPayment, 2)}</p></div>
                      <div><span className="text-[#6e6e73]">Coût total</span><p className="font-semibold text-[#1d1d1f]">{eur(s.totalCost)}</p></div>
                    </div>
                  );
                })()}
              </div>
            ) : null}

            {m.actions && m.actions.length > 0 && !m.pending && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {m.actions.map((action, aIdx) => (
                  <button
                    key={`${action.label}-${aIdx}`}
                    type="button"
                    onClick={() => runAimeAction(action)}
                    className="aime-message-action rounded-full border border-[#0071e3]/25 bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#0071e3] transition hover:bg-[#0071e3] hover:text-white"
                    data-aime-ignore
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}

            {m.role === 'aime' && !m.pending && (
              <button
                type="button"
                onClick={() => speak(m.content)}
                className="aime-message-voice mt-1 inline-flex items-center gap-1 text-[10.5px] text-[#6e6e73] hover:text-[#0071e3]"
                aria-label="Écouter cette réponse"
                data-aime-ignore
              >
                <Volume2 size={11} /> Écouter
              </button>
            )}
          </div>
        </div>
      ))}
      <div aria-hidden="true" />
    </div>
  );
}

export function AimeComposer({ autoFocus = false, guide = false }: { autoFocus?: boolean; guide?:boolean }) {
  const { sendAimeMessage, aimeSending, suggestedPrompts, accessibility, updateAccessibility } = useWorkspace();
  const [value, setValue] = useState('');
  const [listening, setListening] = useState(false);
  const [micSupported, setMicSupported] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!value.trim() || aimeSending) return;
    const text = value.trim();
    setValue('');
    await sendAimeMessage(text);
  };

  const startVoice = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setMicSupported(false);
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'fr-FR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) setValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setMicSupported(false);
    }
  };

  useEffect(() => () => recognitionRef.current?.stop(), []);

  return (
    <div className="aime-composer border-t border-black/8 bg-white/95 p-3">
      <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
        {(guide ? suggestedPrompts.slice(0, 2) : suggestedPrompts).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendAimeMessage(p)}
            disabled={aimeSending}
            className="shrink-0 rounded-full bg-[#f5f5f7] px-2.5 py-1 text-[11px] font-medium text-[#1d1d1f] transition hover:bg-[#0071e3]/10 hover:text-[#0071e3] disabled:opacity-50"
            data-aime-ignore
          >
            {p}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="flex items-center gap-1.5 rounded-full border border-black/12 bg-[#f5f5f7] py-1 pr-1 pl-3 focus-within:border-[#0071e3] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0071e3]/10">
        <button
          type="button"
          onClick={startVoice}
          className={`icon-only flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
            listening ? 'bg-red-500 text-white animate-pulse' : micSupported ? 'text-[#6e6e73] hover:bg-black/5' : 'text-[#c7c7cc]'
          }`}
          aria-label={listening ? 'Arrêter la dictée vocale' : 'Dicter à AIME'}
          title={micSupported ? 'Dicter à AIME' : 'La dictée n’est pas prise en charge par ce navigateur'}
          data-aime-ignore
        >
          {listening ? <MicOff size={15} /> : <Mic size={15} />}
        </button>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          placeholder="Parler à AIME…"
          aria-label="Message pour AIME"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[13px] text-[#1d1d1f] outline-none placeholder:text-[#86868b]"
          data-aime-ignore
        />
        <button
          type="button"
          onClick={() => updateAccessibility({ voiceGuide: !accessibility.voiceGuide })}
          className={`icon-only flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${accessibility.voiceGuide ? 'bg-[#0071e3]/12 text-[#0071e3]' : 'text-[#6e6e73] hover:bg-black/5'}`}
          aria-label={accessibility.voiceGuide ? 'Couper la voix d’AIME' : 'Activer la voix d’AIME'}
          title={accessibility.voiceGuide ? 'Voix activée' : 'Activer la lecture vocale'}
          data-aime-ignore
        >
          {accessibility.voiceGuide ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
        <button
          type="submit"
          disabled={!value.trim() || aimeSending}
          className="icon-only flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0071e3] text-white transition hover:bg-[#0077ed] disabled:bg-[#d2d2d7]"
          aria-label="Envoyer le message à AIME"
          data-aime-ignore
        >
          <ArrowUp size={16} strokeWidth={2.5} />
        </button>
      </form>
    </div>
  );
}

const GUIDE_JOURNEY_KEY = 'aime-guide-journey:v1';
const LEGACY_PROFILE_KEY = 'aime-guide-profile:v1';
const LEGACY_PROGRESS_KEY = 'aime-guide-progress:v1';
interface StoredJourney extends JourneySnapshot { owner: string }
const GUIDE_ALERTS_KEY = 'aime-guide-alerts:v1';
function loadSeenAlerts(): string[] {
  try { const v = JSON.parse(localStorage.getItem(GUIDE_ALERTS_KEY) || '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; }
}
function loadStoredJourney(): StoredJourney {
  try {
    const raw = localStorage.getItem(GUIDE_JOURNEY_KEY);
    if (raw) {
      const parsed = parseJourneySnapshot(JSON.parse(raw));
      const owner = (JSON.parse(raw) as { owner?: unknown }).owner;
      if (parsed) return { ...parsed, owner: typeof owner === 'string' && owner ? owner : 'anon' };
    }
  } catch { /* stockage illisible : on repart de zéro */ }
  try {
    const legacyProfile = localStorage.getItem(LEGACY_PROFILE_KEY);
    const legacyProgress = parseJourneySnapshot({ profile: null, progress: JSON.parse(localStorage.getItem(LEGACY_PROGRESS_KEY) || '{}'), updatedAt: 0 });
    return { profile: isGuideProfile(legacyProfile) ? legacyProfile : null, progress: legacyProgress?.progress || EMPTY_GUIDE_PROGRESS, updatedAt: 0, owner: 'anon' };
  } catch { return { profile: null, progress: EMPTY_GUIDE_PROGRESS, updatedAt: 0, owner: 'anon' }; }
}

export function AimeAssistant() {
  const { aimeOpen, setAimeOpen, aimeContext, clearAimeMessages, accessibility, workspaceSlug, messages, speak, workspace, contacts, budgetItems, vendors, tasks, updateWorkspace, dataSource, sendAimeMessage } = useWorkspace();
  const { user, session, loading: authLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const inDial = location.pathname === '/cadran';
  const [topic, setTopic] = useState<GuideId>('explore');
  const [activeGuide, setActiveGuide] = useState<GuideId | null>(null);
  const [pendingGuide, setPendingGuide] = useState<GuideId | null>(null);
  const [profile, setProfile] = useState<GuideProfile | null>(() => loadStoredJourney().profile);
  const [progress, setProgress] = useState<GuideProgress>(() => loadStoredJourney().progress);
  const [journeyUpdatedAt, setJourneyUpdatedAt] = useState<number>(() => loadStoredJourney().updatedAt);
  const [accountSynced, setAccountSynced] = useState(false);
  const journeyOwnerRef = useRef(loadStoredJourney().owner);
  const journeyRef = useRef<JourneySnapshot>({ profile, progress, updatedAt: journeyUpdatedAt });
  journeyRef.current = { profile, progress, updatedAt: journeyUpdatedAt };
  const serverPrefsRef = useRef<Record<string, unknown>>({});
  const syncUserRef = useRef<string | null>(null);
  const lastSyncedJsonRef = useRef('');
  const [prefillDate, setPrefillDate] = useState('');
  const [prefillLieu, setPrefillLieu] = useState('');
  const [prefillBusy, setPrefillBusy] = useState(false);
  const [prefillMsg, setPrefillMsg] = useState<string | null>(null);
  const [seenAlerts, setSeenAlerts] = useState<string[]>(loadSeenAlerts);
  useEffect(() => { setPrefillLieu(workspace?.location || ''); setPrefillDate(workspace?.event_date || ''); setPrefillMsg(null); }, [workspace?.slug]);
  useEffect(() => { setActiveGuide(null); }, [location.pathname, workspaceSlug]);
  useEffect(() => { if (aimeOpen) setActiveGuide(null); }, [aimeOpen]);
  useEffect(() => {
    if (pendingGuide && location.pathname === '/cadran') { setActiveGuide(pendingGuide); setPendingGuide(null); }
  }, [pendingGuide, location.pathname]);

  const mark = (patch: Partial<GuideProgress>) => {
    const changed = Object.entries(patch).some(([k, v]) => v === true && !progress[k as keyof GuideProgress]);
    if (!changed) return;
    setProgress({ ...progress, ...patch });
    setJourneyUpdatedAt(Date.now());
  };
  useEffect(() => { if (location.pathname === '/cadran') mark({ visitedCadran: true }); }, [location.pathname]);
  // La rosace suit la personne : chaque signal réel de son contexte fait avancer le parcours.
  useEffect(() => {
    const patch: Partial<GuideProgress> = {};
    const key = aimeContext.key || '';
    if (key.startsWith('dial:')) {
      if (key.includes(':simuler:')) patch.simulated = true;
      if (key.includes(':jour:')) patch.dayOpened = true;
    }
    if (aimeContext.appId) patch.toolOpened = true;
    if (profile && aimeContext.appId && aimeContext.appId === finalAppForProfile(profile)) patch.finalOpened = true;
    if (Object.keys(patch).length) mark(patch);
  }, [aimeContext, profile]);
  useEffect(() => { if (messages.some((m) => m.role === 'user')) mark({ questionAsked: true }); }, [messages]);
  useEffect(() => {
    try {
      localStorage.setItem(GUIDE_JOURNEY_KEY, JSON.stringify({ owner: journeyOwnerRef.current, profile, progress, updatedAt: journeyUpdatedAt }));
      localStorage.removeItem(LEGACY_PROFILE_KEY);
      localStorage.removeItem(LEGACY_PROGRESS_KEY);
    } catch { /* navigation privée : le parcours reste en mémoire de l’onglet */ }
  }, [profile, progress, journeyUpdatedAt]);

  // Changement de compte sur ce navigateur : on ne mélange jamais deux comptes.
  // En revanche, un parcours commencé en visiteur anonyme se fusionne au compte à la connexion.
  useEffect(() => {
    if (authLoading) return;
    const owner = user?.id ?? 'anon';
    const previousOwner = journeyOwnerRef.current;
    if (previousOwner === owner) return;
    journeyOwnerRef.current = owner;
    syncUserRef.current = null;
    lastSyncedJsonRef.current = '';
    setAccountSynced(false);
    if (previousOwner !== 'anon') {
      setProfile(null);
      setProgress(EMPTY_GUIDE_PROGRESS);
      setJourneyUpdatedAt(0);
    }
  }, [authLoading, user?.id]);

  // Arrivée du compte : lire son parcours sauvegardé (préférences du profil), fusionner par date.
  useEffect(() => {
    if (authLoading || !user || !session?.access_token || syncUserRef.current === user.id) return;
    syncUserRef.current = user.id;
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch('/api/personal-profile', { headers: { Authorization: `Bearer ${session.access_token}` } }, { retries: 0 }) as { profile?: { preferences?: Record<string, unknown> } };
        if (cancelled) return;
        serverPrefsRef.current = res.profile?.preferences && typeof res.profile.preferences === 'object' ? res.profile.preferences : {};
        const remote = parseJourneySnapshot(serverPrefsRef.current.guideJourney);
        if (remote) {
          lastSyncedJsonRef.current = JSON.stringify(remote);
          const winner = mergeJourneySnapshots(journeyRef.current, remote);
          if (winner === remote) { setProfile(remote.profile); setProgress(remote.progress); setJourneyUpdatedAt(remote.updatedAt); }
        }
        setAccountSynced(true);
      } catch { /* hors ligne ou inscriptions verrouillées : le parcours reste local, sans erreur affichée */ }
    })();
    return () => { cancelled = true; };
  }, [authLoading, user?.id, session?.access_token]);

  // Chaque progression est renvoyée au compte (Fusion avec les autres préférences, jamais d’écrasement).
  useEffect(() => {
    if (authLoading || !user || !session?.access_token || !accountSynced || journeyUpdatedAt === 0) return;
    const snapshot: JourneySnapshot = { profile, progress, updatedAt: journeyUpdatedAt };
    const json = JSON.stringify(snapshot);
    if (json === lastSyncedJsonRef.current) return;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await apiFetch('/api/personal-profile', { method: 'PUT', headers: { Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ preferences: { ...serverPrefsRef.current, guideJourney: snapshot } }) }, { retries: 0 }) as { profile?: { preferences?: Record<string, unknown> } };
          if (res.profile?.preferences) serverPrefsRef.current = res.profile.preferences;
          lastSyncedJsonRef.current = json;
        } catch { /* réseau : le prochain changement réessaiera */ }
      })();
    }, 800);
    return () => window.clearTimeout(timer);
  }, [authLoading, user?.id, session?.access_token, accountSynced, profile, progress, journeyUpdatedAt]);

  const chooseProfile = (id: GuideProfile) => {
    setProfile(id);
    setJourneyUpdatedAt(Date.now());
  };
  const resetJourney = () => {
    setProfile(null);
    setProgress(EMPTY_GUIDE_PROGRESS);
    setJourneyUpdatedAt(Date.now());
  };
  const savePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    const patch: Parameters<typeof updateWorkspace>[0] = {};
    if (prefillDate) patch.event_date = prefillDate;
    if (prefillLieu.trim()) patch.location = prefillLieu.trim();
    if (!Object.keys(patch).length) { setPrefillMsg('Indiquez au moins la date ou le lieu.'); return; }
    setPrefillBusy(true); setPrefillMsg(null);
    try {
      const res = await updateWorkspace(patch, 'aime-guide');
      setPrefillMsg(res ? 'Enregistré dans votre espace ✓ — briefs, invitations et cadran le reprennent.' : 'Enregistrement impossible pour le moment — réessayez dans un instant.');
    } catch { setPrefillMsg('Enregistrement impossible pour le moment — réessayez dans un instant.'); }
    finally { setPrefillBusy(false); }
  };
  const launchGuide = (id: GuideId) => {
    mark({ guideRan: true });
    setAimeOpen(false);
    if (location.pathname === '/cadran') setActiveGuide(id);
    else { setPendingGuide(id); navigate('/cadran?mode=bureau'); }
  };
  const showGuide = () => launchGuide(topic);
  const goToStep = (step: JourneyStep) => {
    setAimeOpen(false);
    if (step.guideTopic) { launchGuide(step.guideTopic as GuideId); return; }
    if (!step.href) return;
    if (step.appId && location.pathname === '/cadran' && !step.href.includes('mode=simuler')) {
      window.dispatchEvent(new CustomEvent('aime:dial-app', { detail: { id: step.appId } }));
      return;
    }
    if (location.pathname === '/cadran' && step.href.startsWith('/cadran')) { window.location.assign(step.href); return; }
    navigate(step.href);
  };

  const steps = journeyForProfile(profile ?? 'decouverte');
  const facts: Record<string, boolean> = {
    contacts: contacts.some((c) => c.workspace_slug === workspaceSlug),
    budgetItems: budgetItems.some((b) => b.workspace_slug === workspaceSlug),
    vendors: vendors.some((v) => v.workspace_slug === workspaceSlug),
    vendorsQuoted: vendors.some((v) => v.workspace_slug === workspaceSlug && Number(v.quoted_amount) > 0),
    tasks: tasks.some((t) => t.workspace_slug === workspaceSlug),
    websiteInfo: Boolean(workspace?.location || workspace?.profile?.welcome_message),
  };
  const currentIndex = currentStepIndex(steps, progress, Boolean(profile), facts);
  const currentStep = currentIndex >= 0 ? steps[currentIndex] : undefined;
  const chipText = !profile ? 'Qui êtes-vous ? Je vous guide' : currentStep ? `Étape ${currentIndex + 1}/${steps.length} · ${currentStep.title}` : null;
  const syncNote = user
    ? (accountSynced ? 'Parcours sauvegardé sur votre compte : vous le retrouverez sur vos autres appareils.' : 'Synchronisation de votre parcours avec votre compte…')
    : 'Parcours conservé sur cet appareil — connectez-vous pour le retrouver sur tous vos appareils.';
  const [bubble, setBubble] = useState<string | null>(null);
  const [alert, setAlert] = useState<{ key: string; text: string } | null>(null);
  const [recapOpen, setRecapOpen] = useState(false);
  const prevStepRef = useRef<number | null>(null);
  useEffect(() => {
    try { localStorage.setItem(GUIDE_ALERTS_KEY, JSON.stringify(seenAlerts)); } catch { /* navigation privée */ }
  }, [seenAlerts]);
  useEffect(() => {
    if (!profile) { prevStepRef.current = null; return; }
    const previous = prevStepRef.current;
    prevStepRef.current = currentIndex;
    if (previous !== null && currentIndex > previous) {
      const next = currentIndex >= 0 ? steps[currentIndex] : undefined;
      const text = next ? `Étape terminée ✓ Suivant : ${next.title}` : 'Parcours terminé ✓ La rosace reste avec vous.';
      setBubble(text);
      if (accessibility.voiceGuide) speak(text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, profile]);
  useEffect(() => {
    if (!bubble) return;
    const timer = window.setTimeout(() => setBubble(null), 4500);
    return () => window.clearTimeout(timer);
  }, [bubble]);
  // Alertes douces : un fait réel, une fois, près de la rosace — jamais d’interruption.
  useEffect(() => {
    if (!profile || !workspace) return;
    const candidates: { key: string; text: string }[] = [];
    const over = budgetItems.filter((b) => b.workspace_slug === workspaceSlug && Number(b.committed) > Number(b.planned));
    if (over.length) candidates.push({ key: `budget-over:${over[0].id}`, text: `${over.length} poste(s) au-dessus de l’enveloppe — on commence par « ${over[0].label} » ?` });
    const today = new Date().toISOString().slice(0, 10);
    const overdue = tasks.filter((t) => t.workspace_slug === workspaceSlug && t.status !== 'done' && t.due_date && t.due_date < today);
    if (overdue.length) candidates.push({ key: `task-overdue:${overdue[0].id}`, text: `« ${overdue[0].title} » est en retard — je vous la montre ?` });
    const pendingCount = contacts.filter((c) => c.workspace_slug === workspaceSlug && c.attendance === 'pending').length;
    const days = workspace.event_date ? Math.ceil((new Date(`${workspace.event_date}T12:00:00`).getTime() - Date.now()) / 86400000) : null;
    if (pendingCount > 0 && days !== null && days >= 0 && days <= 30) candidates.push({ key: `rsvp-j30:${pendingCount}`, text: `J-${days} : ${pendingCount} réponse(s) en attente — je prépare la relance ?` });
    const fresh = candidates.find((c) => !seenAlerts.includes(c.key));
    if (fresh) setAlert((prev) => (prev?.key === fresh.key ? prev : fresh));
  }, [profile, workspace, workspaceSlug, budgetItems, tasks, contacts, seenAlerts]);
  const dismissAlert = () => { if (alert) setSeenAlerts((prev) => [...prev, alert.key]); setAlert(null); };
  const bubbleText = bubble ?? alert?.text ?? null;
  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
  const lastAimeMessage = [...messages].reverse().find((m) => m.role === 'aime');
  const recapText = `Vous en êtes à : ${currentStep ? `étape ${currentIndex + 1}/${steps.length} — ${currentStep.title}` : 'parcours terminé'}.${lastUserMessage ? ` Votre dernière question : « ${lastUserMessage.content.slice(0, 120)} »` : ''}${lastAimeMessage ? ` Ma dernière réponse commençait par : « ${lastAimeMessage.content.slice(0, 120)}… »` : ''}`;
  return <>
    {inDial && activeGuide && <AimeGuide key={activeGuide} topic={activeGuide} reducedMotion={accessibility.reduceMotion} onStop={() => setActiveGuide(null)} />}
    <div data-aime-ignore className="pointer-events-none fixed right-3 z-[75] flex flex-col items-end gap-2 sm:right-5 bottom-4 sm:bottom-5">
      {aimeOpen ? <section className="aime-guide-chat" role="dialog" aria-label="AIME, guide du cadran">
        <header className="aime-guide-chat-head"><AimeRosace size={32} /><div className="min-w-0 flex-1"><strong>AIME®</strong><small>{inDial && !aimeContext.key.startsWith('dial:') ? 'Mon cadran' : aimeContext.label}</small></div>
          <button type="button" onClick={clearAimeMessages} aria-label="Effacer la conversation" title="Effacer la conversation"><Trash2 size={14} /></button>
          <button type="button" onClick={() => setAimeOpen(false)} aria-label="Fermer AIME"><X size={16} /></button>
        </header>
        <section className="aime-journey" aria-label="Parcours guidé">
          {!profile ? <>
            <p className="aime-journey-q">Pour que vous ne soyez jamais perdu, dites-moi d’abord qui vous êtes :</p>
            <div className="aime-journey-profiles">{GUIDE_PROFILES.map((p) => <button key={p.id} type="button" onClick={() => chooseProfile(p.id)}><span>{p.label}</span><small>{p.hint}</small></button>)}</div>
            <span className="aime-journey-note">Je vous suivrai ensuite d’étape en étape, sur toutes les pages, jusqu’au bout du parcours — la prochaine étape sera toujours affichée ici et près de la rosace.</span>
          </> : <>
            <div className="aime-journey-head"><strong>{currentStep ? 'Prochaine étape' : 'Parcours terminé'}</strong><small>{currentStep ? `Étape ${currentIndex + 1} sur ${steps.length}` : `${steps.length} étapes accomplies`}</small></div>
            <ol className="aime-journey-list">
              {steps.map((step, i) => {
                const done = isStepDone(step, progress, true);
                const current = i === currentIndex;
                return <li key={step.id} className={done ? 'is-done' : current ? 'is-current' : ''} aria-current={current ? 'step' : undefined}>
                  <span className="aime-journey-ic" aria-hidden="true">{done ? <Check size={11} /> : current ? <ArrowRight size={11} /> : i + 1}</span>
                  <div className="min-w-0">
                    <p className="aime-journey-name">{step.title}</p>
                    {current && <>
                      <p className="aime-journey-text">{step.text}</p>
                      <div className="aime-journey-actions">
                        {(step.href || step.guideTopic) && <button type="button" className="aime-journey-go" onClick={() => goToStep(step)}>{step.cta ?? 'Me montrer le geste'}</button>}
                        {step.prompt && <button type="button" className="aime-journey-ask" onClick={() => void sendAimeMessage(step.prompt!)}>Demander : « {step.prompt} »</button>}
                        <button type="button" className="aime-journey-listen" onClick={() => speak(`${step.title}. ${step.text}`)} aria-label="Écouter cette étape"><Volume2 size={12} /> Écouter</button>
                      </div>
                    </>}
                  </div>
                </li>;
              })}
            </ol>
            {!currentStep && <p className="aime-journey-done">Vous connaissez le cadran : restez-y, je continue de vous suivre à chaque clic et je réponds à vos questions.</p>}
            <div className="aime-journey-actions">
              <button type="button" className="aime-journey-go" onClick={() => void sendAimeMessage('Fais-moi mon brief : où en suis-je ?')}>Mon brief</button>
              <button type="button" className="aime-journey-listen" onClick={() => setRecapOpen((o) => !o)}>Reprendre où j’en étais</button>
            </div>
            {recapOpen && <p className="aime-journey-text" role="status">{recapText}</p>}
            {profile === 'couple' && dataSource === 'personal' && workspace && (!workspace.location || !workspace.event_date) && (
              <form className="aime-journey-prefill" onSubmit={savePlace}>
                <p><strong>Deux choses pour votre espace</strong> — enregistrées seulement si vous validez :</p>
                <label>Date du mariage<input type="date" value={prefillDate} onChange={(e) => setPrefillDate(e.target.value)} /></label>
                <label>Lieu<input type="text" value={prefillLieu} onChange={(e) => setPrefillLieu(e.target.value)} placeholder="Ex. Château…, mairie de…" maxLength={120} /></label>
                <button type="submit" className="aime-journey-go" disabled={prefillBusy}>{prefillBusy ? 'Enregistrement…' : 'Enregistrer dans mon espace'}</button>
                {prefillMsg && <small role="status">{prefillMsg}</small>}
              </form>
            )}
            <div className="aime-journey-foot"><button type="button" onClick={resetJourney}>Recommencer le parcours / changer de profil</button></div>
          </>}
          <span className="aime-journey-note">{syncNote}</span>
        </section>
        {inDial && <div className="aime-guide-topics"><select aria-label="Choisir un geste à découvrir" value={topic} onChange={e => setTopic(e.target.value as GuideId)}>{guideTopics.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select><button type="button" onClick={showGuide}>Me montrer</button></div>}
        <AimeMessageList guide />
        <AimeComposer guide />
        {inDial && <div className="aime-guide-info"><button type="button" onClick={() => { setAimeOpen(false); window.dispatchEvent(new Event('aime:cadran-info')); }}>Informations et raccourcis clavier</button></div>}
      </section> : !activeGuide && <>
        {bubbleText && <div className={`aime-journey-bubble${bubble ? ' is-step' : ''}`} role="status"><button type="button" onClick={() => setAimeOpen(true)}>{bubbleText}</button>{alert && !bubble && <button type="button" className="aime-journey-bubble-x" aria-label="Ignorer cette alerte" onClick={dismissAlert}><X size={12} /></button>}</div>}
        {chipText && <button type="button" className="aime-journey-chip" onClick={() => setAimeOpen(true)} aria-label={`${chipText} — ouvrir le guide`}>{chipText}</button>}
        <button type="button" className="aime-guide-launcher" onClick={() => setAimeOpen(true)} aria-label="Ouvrir AIME, guide du cadran" title="Ouvrir AIME">{!profile && <span className="aime-journey-dot" aria-hidden="true" />}<AimeRosace size={34} /></button>
      </>}
    </div>
  </>;
}

export function AimeFullApp() {
  const { guidance, aimeContext, clearAimeMessages, sendAimeMessage, workspace, budgetItems, contacts, tasks, reportContext } = useWorkspace();

  const insights = [
    {
      title: 'Marge de manœuvre',
      body: `Budget engagé : ${eur(budgetItems.reduce((s, b) => s + Number(b.committed), 0))} sur ${eur(Number(workspace?.budget_total || 0))}.`,
      prompt: 'Où en est le budget ?',
    },
    {
      title: 'Réponses en attente',
      body: `${contacts.filter((c) => c.attendance === 'pending').length} foyer(s) n’ont pas encore répondu. Je peux préparer la relance.`,
      prompt: 'Qui n’a pas répondu ?',
    },
    {
      title: 'Prochaine étape',
      body: `${tasks.filter((t) => t.status !== 'done').length} tâche(s) ouverte(s). Je peux en ajouter une en une phrase.`,
      prompt: 'Quelles sont les prochaines priorités ?',
    },
  ];

  return (
    <div data-app-context="aime" className="grid h-full grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-[24px] bg-[#f5f5f7] p-5">
          <div className="flex items-center gap-3">
            <AimeOrbVisual size={52} active />
            <div>
              <h3 className="sf-title text-[22px] text-[#1d1d1f]">AIME est avec vous.</h3>
              <p className="text-[12px] text-[#6e6e73]">Contexte actuel : {aimeContext.label}</p>
            </div>
          </div>
          <p className="mt-4 text-[14px] leading-relaxed text-[#1d1d1f]">{guidance}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => sendAimeMessage('Que dois-je regarder en priorité ?')}
              className="apple-pill px-4 py-2 text-[12px]"
            >
              Analyser mon écran
            </button>
            <button
              type="button"
              onClick={clearAimeMessages}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3.5 py-2 text-[12px] font-medium text-[#6e6e73] hover:bg-white"
            >
              <Eraser size={13} /> Effacer l’historique
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-[12px] font-semibold tracking-wide text-[#6e6e73] uppercase">Recommandations en direct</p>
          {insights.map((ins) => (
            <button
              key={ins.title}
              type="button"
              onClick={() => {
                reportContext(ins.title, 'aime-insight', ins.body);
                sendAimeMessage(ins.prompt);
              }}
              className="w-full rounded-2xl border border-black/8 bg-white p-4 text-left transition hover:border-[#0071e3]/35 hover:shadow-md"
            >
              <p className="text-[14px] font-semibold text-[#1d1d1f]">{ins.title}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#6e6e73]">{ins.body}</p>
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-[#f5f5f7] p-4 text-[12px] leading-relaxed text-[#6e6e73]">
          <p className="font-semibold text-[#1d1d1f]">Comment parler à AIME ?</p>
          <p className="mt-1">« Simuler un financement de 6000 € sur 36 mois à 4,8 % », « Qui n’a pas répondu ? », « Ajoute une tâche confirmer la navette ». AIME lit les vraies données de votre espace et peut exécuter des actions, sans souscription à un crédit.</p>
        </div>
      </div>

      <div className="flex min-h-[440px] flex-col overflow-hidden rounded-[24px] border border-black/8 bg-white lg:col-span-7">
        <AimeMessageList />
        <AimeComposer />
      </div>
    </div>
  );
}
