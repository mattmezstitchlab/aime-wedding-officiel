import React, { useRef, useState } from 'react';
import { Grip, Search, ArrowUp, ArrowDown, Music2, Plus, Trash2 } from 'lucide-react';
import type { Contact, PlaylistTrack, WorkspaceMode } from '../../types';
import { type DialEvent, hm } from '../../lib/dialModel';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import { tableOf, tableLabel } from './radialDepthModel';

export const MAX_TRACKS = 96;
export function readPlaylist(value:unknown):PlaylistTrack[] {
  if(!Array.isArray(value))return [];
  const seen=new Set<string>();
  return value.slice(0,MAX_TRACKS).flatMap((t):PlaylistTrack[]=>{
    if(!t||typeof t.id!=='string'||!t.id||seen.has(t.id)||typeof t.title!=='string'||!t.title.trim())return [];
    seen.add(t.id);
    return [{id:t.id.slice(0,120),title:t.title.trim().slice(0,100),artist:typeof t.artist==='string'?t.artist.slice(0,100):'',seconds:Math.max(0,Math.min(3600,Math.round(Number(t.seconds)||0))),phase:typeof t.phase==='string'?t.phase.slice(0,160):'',cover:Number.isInteger(t.cover)&&t.cover>=0&&t.cover<6?t.cover:0}];
  });
}
export function duration(seconds:number) {
  const h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;
  return h ? h+' h '+String(m).padStart(2,'0') : m+':'+String(s).padStart(2,'0');
}
export function TrackCover({tone=0,className=''}:{tone?:number;className?:string}){
  return <span aria-hidden="true" className={'ud-track-cover '+className} data-cover={tone}><span/><i/></span>;
}

export function PlacementPanel({contacts,mode,selected,busy,onSelect,onHover,onDrop,onNew,canCreate,status}:{contacts:Contact[];mode:WorkspaceMode;selected:number|null;busy:boolean;onSelect:(id:number)=>void;onHover:(target:number|'center'|null)=>void;onDrop:(id:number,target:number|'center')=>void;onNew:()=>void;canCreate:boolean;status:string}){
  const [query,setQuery]=useState('');
  const drag=useRef<{id:number;pointer:number;x:number;y:number;moved:boolean}|null>(null);
  const suppressClick=useRef(false);
  const [ghost,setGhost]=useState<{name:string;x:number;y:number}|null>(null);
  const targetAt=(x:number,y:number):number|'center'|null=>{
    const el=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-placement-table],[data-placement-center]');
    if(!el)return null;
    if(el.hasAttribute('data-placement-center'))return 'center';
    const n=Number(el.dataset.placementTable);return Number.isSafeInteger(n)&&n>0?n:null;
  };
  const cancel=()=>{drag.current=null;setGhost(null);onHover(null);};
  const people=contacts.filter(c=>c.name.toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr'))).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  return <div className="ud-placement-panel">
    <div className="ud-placement-search"><Search size={16}/><input aria-label="Rechercher un invité à placer" placeholder="Rechercher…" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <p className="ud-instrument-hint">{selected?'Choisissez une destination sur le cadran.':'Touchez un profil ou glissez-le sur une table.'}</p>
    {selected!==null&&canCreate&&<button type="button" className="ud-pill ud-dark ud-new-table" onClick={onNew} disabled={busy}><Plus size={15}/> {mode==='wedding'?'Nouvelle table':'Nouveau groupe'}</button>}
    {status&&<p role="status" className="ud-instrument-status">{status}</p>}
    <div className="ud-placement-grid">
      {people.map(c=><button type="button" key={c.id} className="ud-placement-person" aria-pressed={selected===c.id} disabled={busy} data-placement-person={c.id} data-placement-current={tableOf(c)}
        onClick={()=>{if(suppressClick.current){suppressClick.current=false;return;}onSelect(c.id);}}
        onPointerDown={e=>{if(e.button!==0||busy)return;suppressClick.current=false;drag.current={id:c.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false};e.currentTarget.setPointerCapture(e.pointerId);}}
        onPointerMove={e=>{const d=drag.current;if(!d||d.pointer!==e.pointerId)return;if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)return;d.moved=true;setGhost({name:c.name,x:e.clientX,y:e.clientY});onHover(targetAt(e.clientX,e.clientY));}}
        onPointerUp={e=>{const d=drag.current;if(!d||d.pointer!==e.pointerId)return;if(d.moved){suppressClick.current=true;const target=targetAt(e.clientX,e.clientY);if(target!==null)onDrop(d.id,target);}cancel();}}
        onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={e=>{if(e.key==='Escape'){cancel();}}}>
        <ProfileAvatar name={c.name}/><span className="ud-placement-name">{c.name}</span><small>{tableLabel(tableOf(c),mode)}</small><Grip size={13} className="ud-placement-grip" aria-hidden="true"/>
      </button>)}
    </div>
    {!people.length&&<p className="ud-instrument-hint">{contacts.length?'Aucun résultat.':'Ajoutez d’abord des invités.'}</p>}
    {ghost&&<div className="ud-placement-ghost" style={{left:ghost.x,top:ghost.y}}><ProfileAvatar name={ghost.name}/><span>{ghost.name}</span></div>}
  </div>;
}

export function PlaylistEditor({track,defaultPhase,phases,position,total,busy,onSave,onRemove,onMove}:{track?:PlaylistTrack;defaultPhase:string;phases:DialEvent[];position:number;total:number;busy:boolean;onSave:(track:PlaylistTrack)=>Promise<void>;onRemove:()=>Promise<void>;onMove:(direction:number)=>Promise<void>}){
  const [title,setTitle]=useState(track?.title||'');
  const [artist,setArtist]=useState(track?.artist||'');
  const [minutes,setMinutes]=useState(String(Math.floor((track?.seconds||0)/60)));
  const [seconds,setSeconds]=useState(String((track?.seconds||0)%60));
  const [phase,setPhase]=useState(track?.phase||defaultPhase);
  const [cover,setCover]=useState(track?.cover??(total%6));
  const [error,setError]=useState('');
  const [confirm,setConfirm]=useState(false);
  const save=async(e:React.FormEvent)=>{
    e.preventDefault();if(busy)return;setError('');
    const length=Number(minutes)*60+Number(seconds);
    if(!title.trim()||!Number.isInteger(length)||length<0||length>3600){setError('Titre requis · durée de 0 à 60 min.');return;}
    try{await onSave({id:track?.id||crypto.randomUUID(),title:title.trim(),artist:artist.trim(),seconds:length,phase,cover});}catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.');}
  };
  const act=async(fn:()=>Promise<void>)=>{try{setError('');await fn();}catch(e){setError(e instanceof Error?e.message:'Action impossible.');}};
  return <form className="ud-playlist-editor" onSubmit={save}>
    <div className="ud-cover-choices" role="group" aria-label="Illustration de la pochette">{Array.from({length:6},(_,i)=><button type="button" key={i} aria-label={'Pochette abstraite '+(i+1)} aria-pressed={cover===i} onClick={()=>setCover(i)}><TrackCover tone={i}/></button>)}</div>
    <label>Titre<input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Nom du morceau"/></label>
    <label>Artiste<input maxLength={100} value={artist} onChange={e=>setArtist(e.target.value)} placeholder="Facultatif"/></label>
    <label>Durée<div className="ud-playlist-duration"><input aria-label="Minutes" required type="number" min={0} max={60} value={minutes} onChange={e=>setMinutes(e.target.value)}/> min <input aria-label="Secondes" required type="number" min={0} max={59} value={seconds} onChange={e=>setSeconds(e.target.value)}/> s</div></label>
    <label>Moment du mariage<select value={phase} onChange={e=>setPhase(e.target.value)}><option value="">Non attribué</option>{phase&&!phases.some(p=>p.title===phase)&&<option value={phase}>{phase} (ancien moment)</option>}{phases.map(p=><option key={p.id} value={p.title}>{hm(p.t)} · {p.title}</option>)}</select></label>
    <button className="ud-pill ud-dark ud-new-table" type="submit" disabled={busy}>{busy?'Enregistrement…':track?'Enregistrer':'Ajouter le titre'}</button>
    {track&&<><div className="ud-playlist-order"><span>Ordre {position+1}/{total}</span><button type="button" aria-label="Monter le titre" disabled={busy||position<=0} onClick={()=>act(()=>onMove(-1))}><ArrowUp size={17}/></button><button type="button" aria-label="Descendre le titre" disabled={busy||position>=total-1} onClick={()=>act(()=>onMove(1))}><ArrowDown size={17}/></button></div><button type="button" className="ud-track-delete" disabled={busy} onClick={()=>confirm?act(onRemove):setConfirm(true)}><Trash2 size={15}/>{confirm?'Confirmer la suppression':'Retirer de la playlist'}</button></>}
    {error&&<p role="alert" className="ud-action-error">{error}</p>}
    <p className="ud-instrument-hint"><Music2 size={13}/> Playlist d’organisation · sans lecture audio.</p>
  </form>;
}
