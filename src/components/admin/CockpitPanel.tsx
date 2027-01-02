import React, { useEffect, useState } from 'react';
import { Home, Calculator, Globe2, Accessibility, Palette, ShieldCheck, Settings2, Save } from 'lucide-react';
import { ACCENTS, DEFAULT_COCKPIT, normalizeCockpit } from '../../lib/cockpitConfig.js';
import type { CockpitConfig } from '../../lib/cockpitConfig.js';

const tabs = [
  ['hero','Accueil & temps',Home], ['finance','Financement',Calculator], ['website','Mini-sites',Globe2],
  ['accessibility','Accessibilité',Accessibility], ['design','Design system',Palette], ['roles','Équipe & droits',ShieldCheck], ['future','Laboratoire',Settings2]
] as const;
const box = 'rounded-2xl bg-white p-4 ring-1 ring-black/[.07]';
const input = 'mt-2 w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-[15px]';
function Field({label,children}:{label:string;children:React.ReactNode}) {return <label className={box}><span className="block text-[14px] font-semibold">{label}</span>{children}</label>;}
function Toggle({title,checked,onChange}:{title:string;checked:boolean;onChange:(b:boolean)=>void}) {return <label className={box+' flex items-center justify-between gap-4'}><span className="text-sm font-semibold">{title}</span><input type="checkbox" className="h-5 w-5 accent-[#0064C8]" checked={checked} onChange={e=>onChange(e.target.checked)}/></label>;}
export function CockpitPanel({initial,onSave}:{initial:unknown;onSave:(c:CockpitConfig)=>Promise<unknown>}) {
  const [tab,setTab]=useState<typeof tabs[number][0]>('hero');
  const [draft,setDraft]=useState(()=>normalizeCockpit(initial));
  const [saving,setSaving]=useState(false);
  const [dirty,setDirty]=useState(false);
  useEffect(()=>{if(!dirty)setDraft(normalizeCockpit(initial));},[initial,dirty]);
  function patch<K extends keyof CockpitConfig>(key:K,value:Partial<CockpitConfig[K]>) {setDirty(true);setDraft(d=>({...d,[key]:{...d[key],...value}}));}
  const dt=new Date(draft.hero.target);
  const dateValid=Number.isFinite(dt.getTime()) && /(?:Z|[+-]\d{2}:\d{2})$/.test(draft.hero.target);
  const dateLabel=Number.isFinite(dt.getTime())?dt.toLocaleString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'}):'Date invalide';
  return <section aria-label="Cockpit de configuration" className="rounded-[28px] bg-white p-4 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-semibold">Centre de configuration</h2><p className="mt-1 text-sm text-[#6e6e73]">Un seul endroit pour régler la vitrine et les modèles.</p></div><div className="flex items-center gap-2"><button type="button" className="rounded-full bg-[#f5f5f7] px-4 py-2 text-sm" disabled={saving} onClick={()=>{setDraft(normalizeCockpit(initial));setDirty(false);}}>Annuler</button><button type="button" className="apple-pill inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50" disabled={!dirty||saving||!dateValid} onClick={async()=>{setSaving(true);try{const result=await onSave(normalizeCockpit(draft));if(result)setDirty(false);}finally{setSaving(false);}}}><Save size={16}/>{saving?'Publication…':'Publier les réglages'}</button></div></div>
    <div className="mt-6 grid gap-5 lg:grid-cols-[210px_1fr]">
      <nav className="flex flex-wrap gap-2 self-start lg:flex-col" aria-label="Catégories du cockpit">{tabs.map(([id,label,Icon])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)} className={'flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium '+(tab===id?'bg-[#17171B] text-white':'bg-[#f5f5f7] text-[#424245]')}><Icon size={18}/>{label}</button>)}</nav>
      <div className="space-y-3 rounded-[24px] bg-[#f5f5f7] p-4 sm:p-5">
      {tab==='hero'&&<>
        <h3 className="text-xl font-semibold">Accueil & compte à rebours</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div className={box}><p className="font-semibold">Les trois phrases du hero</p><p className="mt-1 text-sm text-[#6e6e73]">Comprendre, Relier, Agir : elles tournent avec les vidéos et se règlent dans le manifeste vidéo (`public/videos/manifest.json`). Le titre et le sous-titre uniques ne pilotent plus l’affichage et ne sont donc plus proposés ici.</p></div>
          <Field label="Date et heure ISO (avec fuseau)"><input className={input} value={draft.hero.target} onChange={e=>patch('hero',{target:e.target.value})}/><span className="mt-1 block text-xs text-[#6e6e73]">Paris : {dateLabel} · format 2027-01-18T13:13:00+01:00</span></Field>
          <Toggle title="Afficher le compte à rebours" checked={draft.hero.countdown} onChange={v=>patch('hero',{countdown:v})}/>
          <Field label="Bouton principal"><input className={input} value={draft.hero.cta} onChange={e=>patch('hero',{cta:e.target.value})}/></Field>
          <Field label="Destination"><select className={input} value={draft.hero.href} onChange={e=>patch('hero',{href:e.target.value})}><option value="https://cadran.lemondeaime.com/cadran">Mon cadran</option><option value="/ensemble">Ensemble</option><option value="#participer">Participer</option><option value="#budget">Financement</option><option value="#accessibilite">Accessibilité</option></select></Field>
          <Field label="Texte à l’échéance"><input className={input} value={draft.hero.ended} onChange={e=>patch('hero',{ended:e.target.value})}/></Field>
        </div>
        <div className="rounded-2xl bg-[#17171B] p-7 text-center text-white"><p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70">Comprendre</p><h4 className="mt-2 text-2xl font-semibold">Et si aimer commençait par comprendre ?</h4><p className="mt-2 text-sm text-white/80">Comprendre les personnes, leurs histoires, leurs besoins et ce qui les relie.</p><p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70">Relier</p><p className="mt-1 font-medium">Et si chaque intention pouvait devenir un projet partagé ?</p><p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70">Agir</p><p className="mt-1 font-medium">Et si la technologie nous aidait à faire vivre l’essentiel ?</p>{draft.hero.countdown&&<p className="mt-4 text-xl tabular-nums">{dateLabel}</p>}<span className="mt-5 inline-block rounded-full bg-white px-4 py-2 text-sm text-[#17171B]">{draft.hero.cta}</span></div>
        <h4 className="pt-3 font-semibold">Sections publiques</h4>
        {([['ensemble','Organisation collective'],['causality','Causalité'],['budget','Budget et simulateur'],['inclusion','Transmission et inclusion'],['participation','Participation']] as const).map(([id,label])=><Toggle key={id} title={label} checked={draft.sections[id]} onChange={v=>patch('sections',{[id]:v})}/>)}
        <p className="text-xs text-[#6e6e73]">Masquer une section ne désactive pas les permissions serveur ni la fonctionnalité du cadran.</p>
      </>}
      {tab==='finance'&&<>
        <h3 className="text-xl font-semibold">Hypothèses de financement</h3><p className="text-sm text-[#6e6e73]">Valeurs de référence modifiables par les utilisateurs. Aucune offre de crédit, aucun accès bancaire.</p>
        <div className="grid gap-3 md:grid-cols-2">
          {([['annualRate','Taux nominal annuel (%)',0,20,.1],['insurance','Assurance mensuelle (€)',0,500,1],['guestCost','Coût variable par invité supplémentaire (€)',0,2000,1],['reserve','Réserve imprévus (%)',0,30,1]] as const).map(([key,label,min,max,step])=><Field key={key} label={label}><input className={input} type="number" min={min} max={max} step={step} value={draft.finance[key]} onChange={e=>patch('finance',{[key]:Number(e.target.value)})}/></Field>)}
          <Field label="Durée (mois)"><select className={input} value={draft.finance.duration} onChange={e=>patch('finance',{duration:Number(e.target.value)})}>{[12,24,36,48,60].map(n=><option key={n}>{n}</option>)}</select></Field>
        </div><div className={box}><p className="font-semibold">Budget associé au projet</p><p className="mt-1 text-sm text-[#6e6e73]">Effectif, coût par invité, réserve, dépenses déjà réglées et fonds disponibles alimentent le même calcul. Les revenus et contributions hypothétiques ne sont pas assimilés à de l'argent disponible.</p></div>
      </>}
      {tab==='website'&&<>
        <h3 className="text-xl font-semibold">Modèles de mini-sites</h3><p className="text-sm text-[#6e6e73]">Modèle proposé dans l’éditeur de mini-site. Aucun mini-site existant n’est modifié sans action de son propriétaire.</p>
        {([['welcome_message','Message d’accueil'],['program_note','Programme'],['access_notes','Informations d’accès']] as const).map(([k,label])=><Field key={k} label={label}><textarea rows={3} className={input} value={draft.website[k]} onChange={e=>patch('website',{[k]:e.target.value})}/></Field>)}
      </>}
      {tab==='accessibility'&&<>
        <h3 className="text-xl font-semibold">Profil de confort recommandé</h3><p className="text-sm text-[#6e6e73]">Le visiteur choisit de l'appliquer. Ses préférences personnelles et l’accessibilité native du navigateur restent prioritaires.</p>
        <Field label="Taille du texte"><select className={input} value={draft.accessibility.fontScale} onChange={e=>patch('accessibility',{fontScale:Number(e.target.value)})}><option value={1}>Standard</option><option value={1.1}>Grand</option><option value={1.2}>Très grand</option></select></Field>
        {([['highContrast','Contraste renforcé'],['reduceMotion','Animations réduites'],['voiceGuide','Guidage vocal'],['simplified','Interface simplifiée'],['largeTargets','Cibles larges']] as const).map(([k,label])=><Toggle key={k} title={label} checked={draft.accessibility[k]} onChange={v=>patch('accessibility',{[k]:v})}/>)}
      </>}
      {tab==='design'&&<>
        <h3 className="text-xl font-semibold">Design system · vitrine</h3><div className={box}><p className="font-semibold">Outfit</p><p className="mt-1 text-sm text-[#6e6e73]">Typographie unique. Rosace officielle et 144 graduations inchangées.</p></div>
        <Field label="Couleur des actions publiques"><div className="mt-3 flex flex-wrap gap-3">{ACCENTS.map(c=><button key={c} type="button" aria-label={'Accent '+c} aria-pressed={draft.design.accent===c} onClick={()=>patch('design',{accent:c})} className="h-10 w-10 rounded-full border-2 border-white ring-1 ring-black/10" style={{background:c,outline:draft.design.accent===c?'2px solid #17171B':undefined}}/>)}</div></Field>
        <Field label="Rayon des cartes de réglage"><input className="mt-4 w-full accent-[#0064C8]" type="range" min={12} max={32} value={draft.design.radius} onChange={e=>patch('design',{radius:Number(e.target.value)})}/><span>{draft.design.radius} px</span></Field>
        <div className="bg-white p-5 ring-1 ring-black/10" style={{borderRadius:draft.design.radius}}><p className="text-lg font-semibold">Aperçu</p><span className="mt-3 inline-block rounded-full px-4 py-2 text-white" style={{background:draft.design.accent}}>Action principale</span></div>
      </>}
      {tab==='roles'&&<>
        <h3 className="text-xl font-semibold">Équipe & permissions</h3><p className="text-sm text-[#6e6e73]">Préparation des accès professionnels. Aucun droit n’est attribué dans cette version.</p>
        {([['Administrateur','Configuration globale, publications et modération.'],['Trésorier','Budget de l’organisation, suivi et validation.'],['Comptable','Justificatifs, rapprochement et exports.'],['Expert-comptable','Lecture et exports du périmètre autorisé.'],['Banquier','Dossier de financement partagé explicitement, en lecture limitée.']] as const).map(([r,v])=><div key={r} className={box}><p className="font-semibold">{r}</p><p className="mt-1 text-sm text-[#6e6e73]">{v}</p></div>)}
        <p className="text-xs text-[#6e6e73]">À réaliser avant activation : rôles par organisation et dossier, autorisations serveur distinctes, journal d’accès, révocation.</p>
      </>}
      {tab==='future'&&<>
        <h3 className="text-xl font-semibold">Laboratoire</h3><p className="text-sm text-[#6e6e73]">Modules à préparer, non activés. Les paramètres existants du lancement sont disponibles dans Administration historique ci-dessous.</p>
        {['Dossiers comptables et justificatifs','Gestion des partenaires financiers','Modèles de mini-sites et publication planifiée','Jetons de design partagés à tous les espaces','Historique de versions et restauration','Accès professionnels par invitation'].map(v=><div key={v} className={box+' flex items-center justify-between gap-2'}><span className="text-sm font-medium">{v}</span><span className="text-xs text-[#6e6e73]">À préparer</span></div>)}
        <button type="button" className="rounded-full bg-white px-4 py-2 text-sm" onClick={()=>{setDraft(normalizeCockpit(DEFAULT_COCKPIT));setDirty(true);}}>Rétablir les réglages de référence (brouillon)</button>
      </>}
      </div>
    </div>
  </section>;
}
