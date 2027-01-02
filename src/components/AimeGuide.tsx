import React, { useEffect, useId, useState } from 'react';
import { ArrowDown, ArrowRight, MousePointer2, X } from 'lucide-react';
import './aime-guide.css';

// Same woven geometry and color direction as UniversalDial (30 circles).
export function AimeRosace({size=36}:{size?:number}) {
  const gradient=useId().replace(/:/g,'');
  const opacities=[.78,.83,.88,.90,.91,.89,.85,.80,.75,.70,.66,.64,.65,.67,.72,.77,.83,.88,.90,.91,.89,.85,.80,.75,.70,.66,.64,.65,.67,.72];
  return <svg width={size} height={size} viewBox="9 9 182 182" fill="none" aria-hidden="true" focusable="false" style={{flexShrink:0}}>
    <defs><linearGradient id={gradient} x1="100%" y1="0%" x2="0%" y2="100%"><stop stopColor="#61e9c8"/><stop offset=".28" stopColor="#50bfff"/><stop offset=".52" stopColor="#8b72ff"/><stop offset=".76" stopColor="#f16cb9"/><stop offset="1" stopColor="#ffbf57"/></linearGradient></defs>
    <g stroke={`url(#${gradient})`} strokeWidth="2.3">{opacities.map((opacity,i)=><circle key={i} cx={100+19*Math.cos(i*Math.PI/15)} cy={100+19*Math.sin(i*Math.PI/15)} r="70" opacity={opacity}/>)}</g>
  </svg>;
}

export type GuideId='explore'|'placement'|'simulation'|'day'|'music'|'edit'|'couronne'|'arrivee'|'appliquer'|'ariane';
export const guideTopics: {id:GuideId;label:string}[]=[
  {id:'explore',label:'Découvrir le cadran'},{id:'placement',label:'Placer un invité'},{id:'simulation',label:'Simuler une décision'},
  {id:'day',label:'Naviguer dans le jour J'},{id:'music',label:'Consulter une playlist'},{id:'edit',label:'Modifier cet élément'},
  {id:'couronne',label:'Simuler à la couronne'},{id:'arrivee',label:'Pointer une arrivée'},{id:'appliquer',label:'Appliquer un brouillon'},{id:'ariane',label:'Remonter avec le fil d’Ariane'}
];
type Step={selector:string;message:string;dragTo?:string;optional?:boolean};
const mode=(m:string)=>`[data-guide-mode-button="${m}"]`;
const node=(key:string)=>`[data-depth-node^="${key}"]`;
const action=(a:string)=>`[data-guide-action="${a}"]`;
const flows:Record<GuideId,Step[]>={
  explore:[
    {selector:mode('bureau'),message:'Touchez Bureau pour retrouver tous les instruments.'},
    {selector:node('tool-1'),message:'Touchez Invités. La couronne affiche les groupes.'},
    {selector:node('group-'),message:'Choisissez un groupe pour voir ses invités.',optional:true},
    {selector:node('guest-'),message:'Choisissez une personne. Ses informations apparaissent au centre.',optional:true},
    {selector:action('back'),message:'La flèche à 6 heures remonte d’un niveau.',optional:true}],
  placement:[
    {selector:mode('bureau'),message:'Revenez aux instruments.'},
    {selector:node('tool-2'),message:'Ouvrez Tables.'},
    {selector:'[data-placement-person]',dragTo:'[data-placement-table]',message:'Exemple de geste : glissez un profil vers une table. Au clavier ou au toucher, sélectionnez le profil puis sa destination. Seul votre geste réel peut enregistrer le placement.'}],
  simulation:[
    {selector:mode('bureau'),message:'Revenez à la racine pour commencer.'},
    {selector:mode('simuler'),message:'Ouvrez Simuler : vous travaillez sur un brouillon.'},
    {selector:action('increase'),message:'Augmentez la valeur pour voir les impacts. Le brouillon ne modifie pas vos données.'}],
  day:[
    {selector:mode('jour'),message:'Ouvrez Jour J pour retrouver les phases horaires.'},
    {selector:node('phase-'),message:'Touchez une heure. Le cadran présente les outils de cette phase.',optional:true},
    {selector:node('tool-'),message:'Choisissez un instrument utile à ce moment.',optional:true},
    {selector:action('back'),message:'Revenez d’un niveau sans quitter le cadran.',optional:true}],
  music:[
    {selector:mode('bureau'),message:'Retrouvez les instruments.'},
    {selector:node('tool-8'),message:'Ouvrez Musique pour retrouver la playlist.'},
    {selector:node('track-'),message:'Choisissez une pochette pour consulter un titre.',optional:true},
    {selector:action('edit'),message:'Le crayon à 12 heures ouvre la modification du titre.',optional:true}],
  edit:[{selector:action('edit'),message:'Touchez le crayon à 12 heures. Vous pourrez modifier ou annuler sans quitter le cadran.'}],
  couronne:[
    {selector:mode('simuler'),message:'Ouvrez Simuler : le centre devient une couronne de réglage.'},
    {selector:action('increase'),message:'Tournez la couronne (ou +) : chaque cran ajuste le réglage du centre. Le brouillon reste local.'},
    {selector:action('edit'),message:'Le crayon à 12 heures ouvre la saisie exacte de la valeur, sans quitter le cadran.',optional:true}],
  arrivee:[
    {selector:mode('jour'),message:'Ouvrez Jour J : les phases du programme réel remplacent les instruments.'},
    {selector:node('phase-'),message:'Touchez l’heure en cours : ses instruments utiles apparaissent.',optional:true},
    {selector:node('tool-1'),message:'Ouvrez Invités pour retrouver les personnes de cette phase.',optional:true},
    {selector:node('guest-'),message:'Choisissez une personne. Sa fiche apparaît au centre.',optional:true},
    {selector:action('arrival'),message:'« Confirmer arrivée » pointe la personne — en mémoire de session uniquement, rien n’est envoyé au serveur.',optional:true}],
  appliquer:[
    {selector:mode('simuler'),message:'Ouvrez Simuler pour préparer un brouillon.'},
    {selector:action('increase'),message:'Ajustez une valeur : le centre devient « Brouillon non appliqué ».',optional:true},
    {selector:'[data-testid="dial-apply"]',message:'« Appliquer » enregistre l’effectif après relecture du projet. Si le bouton est grisé, annulez le brouillon : rien n’a été modifié.',optional:true}],
  ariane:[
    {selector:node('tool-1'),message:'Ouvrez un instrument, puis descendez dans ses éléments (groupes, personnes).',optional:true},
    {selector:action('back'),message:'La flèche à 6 heures remonte d’un niveau ; répétez pour revenir aux instruments, sans quitter le cadran.',optional:true}]
};
type Rect={x:number;y:number;w:number;h:number};
const rectOf=(el:Element):Rect=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};};
const visible=(el:Element)=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight&&!el.closest('[hidden]')&&!el.matches(':disabled');};
const locate=(s:string)=>Array.from(document.querySelectorAll('[data-guide-root] '+s)).find(visible);
const center=(r:Rect)=>({x:r.x+r.w/2,y:r.y+r.h/2});
export function AimeGuide({topic,onStop,reducedMotion}:{topic:GuideId;onStop:()=>void;reducedMotion:boolean}){
  const [index,setIndex]=useState(0);
  const [geometry,setGeometry]=useState<{target?:Rect;destination?:Rect}>({});
  const steps=flows[topic], step=steps[index], complete=!step;
  useEffect(()=>{
    if(!step){setGeometry({});return;}
    const read=()=>{
      const el=locate(step.selector);
      const current=el?.getAttribute('data-placement-current');
      const dst=step.dragTo?locate(step.dragTo+(current?'[data-placement-table]:not([data-placement-table="'+current+'"])':''))||locate(step.dragTo):undefined;
      const next={target:el?rectOf(el):undefined,destination:dst?rectOf(dst):undefined};
      setGeometry(prev=>JSON.stringify(prev)===JSON.stringify(next)?prev:next);
    };
    read();const timer=window.setInterval(read,180);window.addEventListener('resize',read);window.addEventListener('scroll',read,true);
    const click=(e:MouseEvent)=>{
      if(step.dragTo||!e.isTrusted)return;
      if(e.target instanceof Element && e.target.closest(step.selector)?.closest('[data-guide-root]'))setIndex(i=>i+1);
    };
    document.addEventListener('click',click,true);
    return()=>{clearInterval(timer);window.removeEventListener('resize',read);window.removeEventListener('scroll',read,true);document.removeEventListener('click',click,true);};
  },[step]);
  useEffect(()=>{const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onStop();}};window.addEventListener('keydown',esc,true);return()=>window.removeEventListener('keydown',esc,true);},[onStop]);
  const t=geometry.target,d=geometry.destination, tc=t?center(t):null,dc=d?center(d):null;
  const markerX=tc?Math.max(28,Math.min(innerWidth-28,tc.x+Math.min(t!.w/2+28,110))):innerWidth-35;
  const markerY=tc?Math.max(28,Math.min(innerHeight-28,tc.y-20)):innerHeight-35;
  const narrow=innerWidth<700;
  const style={left:markerX,top:markerY} as React.CSSProperties;
  return <div className={'aime-gesture-layer'+(reducedMotion?' aime-guide-reduced':'')} data-aime-ignore data-testid="aime-gesture-guide">
    {t&&tc&&<>
      <div className="aime-gesture-target" style={{left:t.x-4,top:t.y-4,width:t.w+8,height:t.h+8}}/>
      <svg className="aime-gesture-line" width="100%" height="100%" aria-hidden="true"><defs><marker id="aime-guide-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#80d8ff"/></marker></defs>
        <path d={dc?'M '+tc.x+' '+tc.y+' Q '+((tc.x+dc.x)/2)+' '+(Math.min(tc.y,dc.y)-36)+' '+dc.x+' '+dc.y:'M '+markerX+' '+markerY+' L '+tc.x+' '+tc.y} fill="none" stroke="#80d8ff" strokeWidth="2" strokeDasharray="5 6" markerEnd="url(#aime-guide-arrow)"/>
      </svg>
      {dc&&d&&<div className="aime-gesture-target aime-gesture-drop" style={{left:d.x-4,top:d.y-4,width:d.w+8,height:d.h+8}}/>}
      <div className={'aime-gesture-orb'+(dc?' aime-gesture-drag':'')} style={dc?{left:tc.x,top:tc.y,'--drag-x':(dc.x-tc.x)+'px','--drag-y':(dc.y-tc.y)+'px'} as React.CSSProperties:style}><AimeRosace size={34}/><MousePointer2 size={12}/></div>
    </>}
    <section className="aime-gesture-instructions" style={narrow&&tc&&tc.y>innerHeight*.63?{top:12,bottom:'auto'}:tc&&tc.x<innerWidth*.45&&!narrow?{right:18,left:'auto'}:undefined} aria-label="Guide animé AIME">
      <div className="aime-gesture-head"><AimeRosace size={24}/><strong>{complete?'À vous de jouer':guideTopics.find(x=>x.id===topic)?.label}</strong><button type="button" onClick={onStop} aria-label="Arrêter le guide"><X size={15}/></button></div>
      <p role="status" aria-live="polite">{complete?'Vous êtes toujours dans le cadran. Le guide n’a effectué aucune modification.':(t||step.dragTo)?step.message:step.optional?'Aucun élément visible à cette étape. Vous pouvez passer ou arrêter.':'L’élément n’est pas encore visible. Faites défiler si nécessaire, ou passez cette étape.'}</p>
      <div className="aime-gesture-footer"><small>{complete?'Terminé':`${index+1} / ${steps.length}`}</small><button type="button" onClick={()=>complete||step.dragTo?onStop():setIndex(i=>i+1)}>{complete||step.dragTo?'Terminer':'Passer'} {complete||step.dragTo?<ArrowDown size={13}/>:<ArrowRight size={13}/>}</button></div>
    </section>
  </div>;
}
