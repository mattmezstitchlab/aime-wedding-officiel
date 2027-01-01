import { useLaunch } from '../../contexts/LaunchContext';
import React, { useEffect, useState } from 'react';
import { Accessibility, Check, Contrast, Eye, Hand, Keyboard, Save, Square, Type, Volume2, Zap } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { fieldClass } from '../ui/Modal';

export function AccessibilityPanel({ compact = false }: { compact?: boolean }) {
  const { accessibility, updateAccessibility, speak, contacts, workspace, updateWorkspace, notify } = useWorkspace();
  const { cockpit } = useLaunch();
  const [accessNotes, setAccessNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setAccessNotes(workspace?.profile?.access_notes || '');
  }, [workspace?.slug, workspace?.updated_at]);

  const toggles: { key: keyof typeof accessibility; title: string; desc: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
    { key: 'highContrast', title: 'Contraste renforcé', desc: 'Textes secondaires assombris et bordures plus marquées.', icon: Contrast },
    { key: 'reduceMotion', title: 'Animations réduites', desc: 'Supprime les transitions et mouvements décoratifs.', icon: Zap },
    { key: 'voiceGuide', title: 'Guidage vocal d’AIME', desc: 'AIME lit ses explications à voix haute au fil de vos clics.', icon: Volume2 },
    { key: 'simplified', title: 'Langage & interface simplifiés', desc: 'Masque les options avancées pour une lecture plus directe.', icon: Eye },
    { key: 'largeTargets', title: 'Cibles tactiles larges', desc: 'Boutons plus hauts, plus faciles à viser au doigt.', icon: Hand },
  ];

  const needsContacts = contacts.filter((c) => c.accessibility_needs && c.attendance !== 'declined');

  const saveNotes = async () => {
    setSavingNotes(true);
    try {
      await updateWorkspace({ profile: { access_notes: accessNotes } }, 'Accessibilité');
      notify('Informations d’accessibilité propagées au site public et à la page RSVP.', 'success');
    } catch {
      // Toast handled by context
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div data-app-context="accessibility" className="space-y-5"><button type="button" onClick={()=>updateAccessibility(cockpit.accessibility)} className="rounded-full bg-[#f5f5f7] px-4 py-2 text-sm font-medium text-[#0071e3]">Appliquer le profil de confort recommandé</button>
      <div className={`grid grid-cols-1 gap-4 ${compact ? '' : 'lg:grid-cols-12'}`}>
        <div className={`space-y-4 ${compact ? '' : 'lg:col-span-7'}`}>
          <div className="rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Type size={20} className="text-[#0071e3]" />
                <h4 className="text-[15px] font-semibold text-[#1d1d1f]">Taille du texte</h4>
              </div>
              <span className="text-[12px] font-semibold text-[#0071e3]">{Math.round(accessibility.fontScale * 100)} %</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                [1, 'Standard', 'text-[13px]'],
                [1.1, 'Grand', 'text-[15px]'],
                [1.2, 'Très grand', 'text-[17px]'],
              ].map(([val, label, cls]) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => updateAccessibility({ fontScale: Number(val) })}
                  className={`rounded-2xl py-3 font-semibold transition ${accessibility.fontScale === val ? 'bg-[#0071e3] text-white shadow-sm' : 'bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]'}`}
                  aria-pressed={accessibility.fontScale === val}
                >
                  <span className={String(cls)}>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {toggles.map((t) => {
              const active = Boolean(accessibility[t.key]);
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => updateAccessibility({ [t.key]: !active })}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between gap-4 rounded-2xl bg-white p-4 text-left ring-1 transition ${active ? 'ring-2 ring-[#0071e3]' : 'ring-black/[0.06] hover:ring-black/15'}`}
                  data-aime-label={t.title}
                >
                  <div className="flex items-start gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#0071e3]'}`}>
                      <t.icon size={19} />
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-[#1d1d1f]">{t.title}</p>
                      <p className="mt-0.5 text-[12px] text-[#6e6e73]">{t.desc}</p>
                    </div>
                  </div>
                  <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${active ? 'bg-emerald-500' : 'bg-[#d2d2d7]'}`}>
                    <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${active ? 'left-[22px]' : 'left-0.5'}`} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`space-y-4 ${compact ? '' : 'lg:col-span-5'}`}>
          <div className="rounded-[24px] bg-gradient-to-br from-blue-50 to-indigo-50 p-5">
            <p className="text-[11px] font-semibold tracking-wide text-[#0071e3] uppercase">Aperçu immédiat</p>
            <h5 className="sf-title mt-2 text-[22px] text-[#1d1d1f]">Bienvenue à notre table.</h5>
            <p className="mt-2 text-[14px] leading-relaxed text-[#424245]">
              Le texte que vous lisez respecte la taille choisie. Les boutons sont larges, contrastés et pensés pour les doigts comme pour le clavier.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => speak('Bienvenue. Votre réglage d’accessibilité est actif. Vous pouvez naviguer entièrement au clavier avec la touche tabulation.')} className="apple-pill inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px]">
                <Volume2 size={14} /> Tester la voix
              </button>
              <button type="button" onClick={() => window.speechSynthesis?.cancel()} className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-2 text-[12px] font-medium text-[#1d1d1f]">
                <Square size={12} /> Arrêter
              </button>
            </div>
          </div>

          <div className="rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06]">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-[#1d1d1f]"><Keyboard size={17} className="text-[#0071e3]" /> Pensé pour le clavier</p>
            <div className="mt-3 space-y-2 text-[12px] text-[#424245]">
              <p className="flex items-center justify-between"><span>Naviguer d’un bouton à l’autre</span><kbd className="rounded bg-[#f5f5f7] px-2 py-1 font-mono text-[11px]">Tab ↹</kbd></p>
              <p className="flex items-center justify-between"><span>Recherche Spotlight dans le bureau</span><kbd className="rounded bg-[#f5f5f7] px-2 py-1 font-mono text-[11px]">⌘ K / Ctrl K</kbd></p>
              <p className="flex items-center justify-between"><span>Fermer une fenêtre ou un dossier</span><kbd className="rounded bg-[#f5f5f7] px-2 py-1 font-mono text-[11px]">Échap</kbd></p>
            </div>
          </div>

          {!compact && (
            <>
              <div className="rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06]">
                <p className="text-[14px] font-semibold text-[#1d1d1f]">Besoins signalés par les invités ({needsContacts.length})</p>
                <div className="mt-3 space-y-2">
                  {needsContacts.map((c) => (
                    <div key={c.id} className="rounded-xl bg-blue-50/70 px-3 py-2 text-[12px] text-blue-950">
                      <strong>{c.name}</strong> : {c.accessibility_needs}
                    </div>
                  ))}
                  {needsContacts.length === 0 && <p className="text-[12px] text-[#6e6e73]">Aucun besoin particulier signalé pour l’instant. Les réponses invitées remontent ici automatiquement.</p>}
                </div>
              </div>

              <div className="rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06]">
                <p className="flex items-center gap-2 text-[14px] font-semibold text-[#1d1d1f]"><Accessibility size={17} className="text-emerald-600" /> Fiche d’accueil accessible</p>
                <textarea value={accessNotes} onChange={(e) => setAccessNotes(e.target.value)} rows={3} aria-label="Informations d’accessibilité affichées sur le site public" className={`${fieldClass} mt-3 text-[13px]`} />
                <button type="button" onClick={saveNotes} disabled={savingNotes} className="apple-pill mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-[12px]">
                  {savingNotes ? <Check size={13} /> : <Save size={13} />} {savingNotes ? 'Propagation…' : 'Propager au site public'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
