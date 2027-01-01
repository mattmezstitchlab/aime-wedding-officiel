import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, AudioLines, Eraser, Mic, MicOff, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { eur } from '../lib/format';

export function AimeOrbVisual({ size = 34, active = false }: { size?: number; active?: boolean }) {
  return (
    <div
      className={`aime-orb shrink-0 ${active ? 'scale-105' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

export function AimeMessageList({ compact = false }: { compact?: boolean }) {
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

  const welcomeText = workspace
    ? `Bonjour, je suis AIME. Vous êtes dans « ${workspace.name} » (${eur(Number(workspace.budget_total))} de budget prévu). Cliquez sur n’importe quel outil : je m’adapte à ce que vous regardez.`
    : 'Bonjour, je suis AIME. Je guide chacun selon ce sur quoi il clique.';

  return (
    <div ref={containerRef} className={`os-scroll space-y-3 overflow-y-auto ${compact ? 'max-h-[290px] p-4' : 'flex-1 p-4'}`}>
      {messages.length === 0 && (
        <div className="flex items-start gap-2.5">
          <AimeOrbVisual size={28} />
          <div className="max-w-[88%] rounded-2xl rounded-tl-md bg-[#f5f5f7] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#1d1d1f]">
            {welcomeText}
          </div>
        </div>
      )}
      {messages.map((m, idx) => (
        <div key={m.id || `${idx}-${m.created_at}`} className={`flex items-start gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
          {m.role === 'aime' && <AimeOrbVisual size={26} active={m.pending} />}
          <div className={`max-w-[88%] ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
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
              <div className="mt-2 rounded-2xl border border-[#0071e3]/15 bg-[#0071e3]/[0.04] p-3 text-[12px]">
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
                    className="rounded-full border border-[#0071e3]/25 bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#0071e3] transition hover:bg-[#0071e3] hover:text-white"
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
                className="mt-1 inline-flex items-center gap-1 text-[10.5px] text-[#6e6e73] hover:text-[#0071e3]"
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

export function AimeComposer({ autoFocus = false }: { autoFocus?: boolean }) {
  const { sendAimeMessage, aimeSending, suggestedPrompts, accessibility, updateAccessibility, aimeContext } = useWorkspace();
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
    <div className="border-t border-black/8 bg-white/95 p-3">
      <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
        {suggestedPrompts.map((p) => (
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
          placeholder={`Parler à AIME… (vous regardez : ${aimeContext.label.slice(0, 24)})`}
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

export function AimeAssistant() {
  const { aimeOpen, setAimeOpen, guidance, aimeContext, clearAimeMessages, accessibility, updateAccessibility } = useWorkspace();
  const location = useLocation();
  const inFullDesktop = location.pathname === '/bureau';
  const [dockInView, setDockInView] = useState(inFullDesktop);
  const [orbOnly, setOrbOnly] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // La capsule repliée s’écarte de tout élément protégé visible (dock, cadran, libellés, panneaux, hint, widgets).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (aimeOpen) {
      el.style.top = ''; el.style.bottom = ''; el.style.left = ''; el.style.right = '';
      return;
    }

    const placeCapsule = () => {
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const visibleRects = (sel: string) =>
        Array.from(document.querySelectorAll<HTMLElement>(sel))
          .map(n => n.getBoundingClientRect())
          .filter(r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw);

      const docks = visibleRects('.os-dock');
      const nextDockInView = docks.length > 0;
      setDockInView(prev => (prev === nextDockInView ? prev : nextDockInView));
      const wantOrbOnly = nextDockInView && vw < 480;
      setOrbOnly(prev => (prev === wantOrbOnly ? prev : wantOrbOnly));

      // Hors d’un bureau visible : placement standard existant.
      el.style.top = ''; el.style.bottom = ''; el.style.left = ''; el.style.right = '';
      if (!nextDockInView) return;

      const dialSquares = visibleRects('.un-dial-dial');
      const hasVisibleDial = dialSquares.length > 0;

      const overlaps = (a: { left: number; top: number; right: number; bottom: number }, b: { left: number; top: number; right: number; bottom: number }) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;

      const dockBands = docks.map(d => ({ left: 0, right: vw, top: d.top - 8, bottom: Math.min(vh, d.bottom + 40) }));
      const protectedBoxes: Array<{ left: number; top: number; right: number; bottom: number }> = [...docks, ...dockBands];
      const protectedCircles: Array<{ cx: number; cy: number; r: number }> = [];
      if (hasVisibleDial) {
        dialSquares.forEach(d => protectedCircles.push({ cx: d.left + d.width / 2, cy: d.top + d.height / 2, r: d.width * 0.49 }));
        protectedBoxes.push(
          ...visibleRects('.un-dial-hint'),
          ...visibleRects('.un-dial-action-bar'),
          ...visibleRects('.un-dial-caption'),
          ...visibleRects('.un-dial-topbar'),
          ...visibleRects('.un-dial-panel'),
          ...visibleRects('[data-aime-label^="Widget "]'),
        );
      }

      const penaltyOf = (r: { left: number; top: number; right: number; bottom: number }) => {
        let n = 0;
        for (const b of protectedBoxes) {
          if (overlaps(r, b)) {
            const ox = Math.min(r.right, b.right) - Math.max(r.left, b.left);
            const oy = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
            n += ox * oy;
          }
        }
        for (const c of protectedCircles) {
          const nx = Math.max(r.left, Math.min(c.cx, r.right));
          const ny = Math.max(r.top, Math.min(c.cy, r.bottom));
          const dist = Math.hypot(nx - c.cx, ny - c.cy);
          if (dist < c.r + 4) n += (c.r + 4 - dist) * 5000;
        }
        if (r.left < 6 || r.right > vw - 6 || r.top < 44 || r.bottom > vh - 6) n += 1e9;
        return n;
      };

      const r0 = el.getBoundingClientRect();
      // Position par défaut conservée si elle est déjà sans chevauchement.
      if (penaltyOf(r0) === 0) return;

      const homeLeft = vw - r0.width - 14;
      const homeTop = r0.top;
      const xsSet = new Set<number>([Math.round(homeLeft)]);
      const extraXs: Array<number | null> = [vw - r0.width - 12, vw - r0.width - 70, 12, 68];
      if (hasVisibleDial) {
        const d = dialSquares[0];
        extraXs.push(Math.round(d.right + 10), Math.round(d.left - r0.width - 10), Math.round(d.left + 6), Math.round(d.right - r0.width - 6));
      }
      extraXs.forEach(x => { if (x !== null && x >= 4 && x + r0.width <= vw - 4) xsSet.add(x); });

      let bestPos: { x: number; y: number; pen: number; dist: number } | null = null;
      for (const x of xsSet) {
        for (let y = 48; y <= vh - r0.height - 6; y += 24) {
          const rect = { left: x, top: y, right: x + r0.width, bottom: y + r0.height };
          const pen = penaltyOf(rect);
          const dist = Math.hypot(x - homeLeft, y - homeTop);
          if (!bestPos || pen < bestPos.pen || (pen === bestPos.pen && dist < bestPos.dist)) {
            bestPos = { x, y, pen, dist };
          }
          if (pen === 0 && dist < 40) break;
        }
      }
      if (bestPos) {
        el.style.top = `${Math.round(bestPos.y)}px`;
        el.style.left = `${Math.round(bestPos.x)}px`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
      }
    };

    placeCapsule();
    const timer = window.setInterval(placeCapsule, 300);
    window.addEventListener('scroll', placeCapsule, { passive: true, capture: true });
    window.addEventListener('resize', placeCapsule);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('scroll', placeCapsule, true);
      window.removeEventListener('resize', placeCapsule);
      el.style.top = ''; el.style.bottom = ''; el.style.left = ''; el.style.right = '';
    };
  }, [aimeOpen, location.pathname, dockInView, orbOnly]);


  return (
    <div ref={wrapRef} data-aime-ignore data-dock-guide={inFullDesktop && !aimeOpen ? true : undefined} className={`pointer-events-none fixed right-3 z-[75] flex flex-col items-end gap-2.5 sm:right-5 ${inFullDesktop ? 'bottom-20 sm:right-5' : 'bottom-4 sm:bottom-6'}`}>
      {aimeOpen ? (
        <div className="soft-in pointer-events-auto flex w-[calc(100vw-32px)] max-w-[392px] flex-col overflow-hidden rounded-[28px] border border-white/80 bg-white/95 shadow-[0_28px_80px_rgba(20,24,45,0.24)] backdrop-blur-2xl">
          <div className="relative overflow-hidden border-b border-black/6 bg-[#f5f5f7] px-4 py-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AimeOrbVisual size={36} active />
                <div>
                  <p className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">AIME</p>
                  <p className="text-[11px] text-[#6e6e73]">Toujours au courant de votre clic</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => clearAimeMessages()}
                  className="icon-only flex h-8 w-8 items-center justify-center rounded-full text-[#6e6e73] hover:bg-black/5"
                  aria-label="Effacer la conversation"
                  title="Effacer la conversation"
                >
                  <Trash2 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setAimeOpen(false)}
                  className="icon-only flex h-8 w-8 items-center justify-center rounded-full text-[#6e6e73] hover:bg-black/5"
                  aria-label="Réduire AIME"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="mt-3 rounded-2xl bg-white/75 px-3 py-2 text-[12px] leading-snug text-[#1d1d1f] shadow-sm ring-1 ring-black/[0.04]">
              <span className="font-semibold text-[#8b5cf6]">Je regarde : {aimeContext.label}</span>
              <p className="mt-1 line-clamp-2 text-[#424245]">{guidance}</p>
            </div>
          </div>

          <div className="flex h-[360px] flex-col bg-white sm:h-[400px]">
            <AimeMessageList compact={false} />
            <AimeComposer />
          </div>
        </div>
      ) : (
        orbOnly && !aimeOpen ? (
          <button
            type="button"
            onClick={() => setAimeOpen(true)}
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/85 bg-white/92 shadow-[0_10px_28px_rgba(20,24,45,0.18)] backdrop-blur-2xl transition hover:scale-105"
            aria-label="Ouvrir AIME, votre guide intelligent"
            title="Ouvrir AIME"
          >
            <AimeOrbVisual size={32} active />
          </button>
        ) : (
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/80 bg-white/90 p-1.5 shadow-[0_12px_36px_rgba(20,24,45,0.16)] backdrop-blur-2xl">
          <button
            type="button"
            onClick={() => setAimeOpen(true)}
            className="flex items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-left transition hover:bg-[#f5f5f7]"
            aria-label="Ouvrir AIME, votre guide intelligent"
          >
            <AimeOrbVisual size={28} active />
            <span className="pr-1 text-[12.5px] font-semibold text-[#1d1d1f]">AIME</span>
          </button>
        </div>
        )      )}
    </div>
  );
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
          <p className="mt-1">« Simuler un crédit de 6000 € sur 36 mois à 4,8 % », « Qui n’a pas répondu ? », « Ajoute une tâche confirmer la navette ». AIME lit les vraies données de votre espace et peut exécuter des actions.</p>
        </div>
      </div>

      <div className="flex min-h-[440px] flex-col overflow-hidden rounded-[24px] border border-black/8 bg-white lg:col-span-7">
        <AimeMessageList />
        <AimeComposer />
      </div>
    </div>
  );
}
