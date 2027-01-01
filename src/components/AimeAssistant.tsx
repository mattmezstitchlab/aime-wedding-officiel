import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Eraser, Mic, MicOff, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { eur } from '../lib/format';
import { AimeGuide, AimeRosace, guideTopics, type GuideId } from './AimeGuide';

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

  const welcomeText = guide ? "Je peux vous montrer un geste ou répondre à une question sur votre espace." : workspace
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
      {!guide&&<div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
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
      </div>}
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

export function AimeAssistant() {
  const { aimeOpen, setAimeOpen, aimeContext, clearAimeMessages, accessibility, workspaceSlug } = useWorkspace();
  const location=useLocation();
  const inDial=location.pathname==='/cadran';
  const [topic,setTopic]=useState<GuideId>('explore');
  const [activeGuide,setActiveGuide]=useState<GuideId|null>(null);
  useEffect(()=>{setActiveGuide(null);},[location.pathname,workspaceSlug]);
  useEffect(()=>{if(aimeOpen)setActiveGuide(null);},[aimeOpen]);
  const showGuide=()=>{
    setAimeOpen(false);setActiveGuide(topic);
  };
  return <>
    {inDial&&activeGuide&&<AimeGuide key={activeGuide} topic={activeGuide} reducedMotion={accessibility.reduceMotion} onStop={()=>setActiveGuide(null)}/>}
    <div data-aime-ignore className="pointer-events-none fixed right-3 z-[75] flex flex-col items-end gap-2 sm:right-5 bottom-4 sm:bottom-5">
      {aimeOpen?<section className="aime-guide-chat" role="dialog" aria-label="AIME, guide du cadran">
        <header className="aime-guide-chat-head"><AimeRosace size={32}/><div className="min-w-0 flex-1"><strong>AIME®</strong><small>{inDial && !aimeContext.key.startsWith('dial:')?'Mon cadran':aimeContext.label}</small></div>
          <button type="button" onClick={clearAimeMessages} aria-label="Effacer la conversation" title="Effacer la conversation"><Trash2 size={14}/></button>
          <button type="button" onClick={()=>setAimeOpen(false)} aria-label="Fermer AIME"><X size={16}/></button>
        </header>
        {inDial&&<div className="aime-guide-topics"><select aria-label="Choisir un geste à découvrir" value={topic} onChange={e=>setTopic(e.target.value as GuideId)}>{guideTopics.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select><button type="button" onClick={showGuide}>Me montrer</button></div>}
        <AimeMessageList guide/>
        <AimeComposer guide/>
        {inDial&&<div className="aime-guide-info"><button type="button" onClick={()=>{setAimeOpen(false);window.dispatchEvent(new Event('aime:cadran-info'));}}>Informations et raccourcis clavier</button></div>}
      </section>:!activeGuide&&<button type="button" className="aime-guide-launcher" onClick={()=>setAimeOpen(true)} aria-label="Ouvrir AIME, guide du cadran" title="Ouvrir AIME"><AimeRosace size={34}/></button>}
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
