import React, { useRef, useState } from 'react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Attendance, Contact } from '../../types';
import { actionScopeMatches, type ActionScope } from './RadialActions';
import { tableOf, tableLabel } from './radialDepthModel';

const RSVP: Record<Attendance,string>={ confirmed:'Confirmé', pending:'En attente', declined:'Décliné' };

export function GuestDepthCore({ guest, scope, blocked, arrived, onToggleArrival, onMove, onBack, onDetails, time }: {
  guest: Contact; scope: ActionScope; blocked: boolean; arrived: boolean; onToggleArrival: () => void;
  onMove: (table: number) => void; onBack: () => void; onDetails?: () => void; time?: string;
}) {
  const { workspace, workspaceSlug, dataSource, loading, error: workspaceError, mode, updateContact }=useWorkspace();
  const [edit,setEdit]=useState<'table'|'rsvp'|null>(null);
  const [table,setTable]=useState(String(tableOf(guest)||1));
  const [rsvp,setRsvp]=useState<Attendance>(guest.attendance);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  const flight=useRef(false);
  const ready=()=>actionScopeMatches(scope,workspaceSlug,workspace,dataSource)&&guest.workspace_slug===workspaceSlug&&!loading&&!workspaceError&&!blocked;
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(flight.current||!ready())return;
    const dest=Number(table);
    if(edit==='table'&&(!Number.isSafeInteger(dest)||dest<1||dest>999)){setError('Table : 1 à 999.');return;}
    if(edit==='rsvp'&&!Object.keys(RSVP).includes(rsvp)) return;
    if(!edit)return;
    const change=edit;
    flight.current=true;setBusy(true);setError('');setFeedback('');
    try {
      if(change==='table'&&dest!==tableOf(guest)){await updateContact(guest.id,{table_number:dest});onMove(dest);}
      if(change==='rsvp'&&rsvp!==guest.attendance)await updateContact(guest.id,{attendance:rsvp});
      setFeedback(change==='table'?'Placement enregistré':'RSVP enregistré');setEdit(null);
    }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.');}
    finally{flight.current=false;setBusy(false);}
  };
  if(edit)return <form className="ud-action-form" onSubmit={submit} onKeyDown={e=>{if(e.key==='Escape'&&!busy){e.stopPropagation();setEdit(null);setError('');}}}>
    <div className="ud-key" title={guest.name}>{guest.name}</div>
    {edit==='table'?<><label className="ud-action-label" htmlFor="depth-table">Nouvelle table</label><input id="depth-table" type="number" min={1} max={999} required value={table} onChange={e=>setTable(e.target.value)} disabled={busy}/><span className="ud-action-note">{tableLabel(tableOf(guest),mode)} → {tableLabel(Number(table)||0,mode)}</span></>:<><label className="ud-action-label" htmlFor="depth-rsvp">Réponse RSVP</label><select id="depth-rsvp" value={rsvp} onChange={e=>setRsvp(e.target.value as Attendance)} disabled={busy}>{Object.entries(RSVP).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></>}
    <button className="ud-pill ud-dark ud-mini" type="submit" disabled={busy||!ready()}>{busy?'En cours…':'Enregistrer'}</button>
    {error&&<span role="alert" className="ud-action-error" title={error}>{error}</span>}
    <button type="button" className="ud-central-link" disabled={busy} onClick={()=>{setEdit(null);setError('');}}>Annuler</button>
  </form>;
  return <div className="ud-depth-guest" data-testid="depth-guest-card">
    <div className="ud-key">{time?time+' · ':''}{tableLabel(tableOf(guest),mode)}</div>
    <div className="ud-depth-name" data-testid="dial-core-big" title={guest.name}>{guest.name}</div>
    <span className="ud-unit">{RSVP[guest.attendance]||'RSVP inconnu'}{guest.plus_one?' · +1':''}</span>
    {guest.dietary&&<span className="ud-depth-note" title={guest.dietary}>{guest.dietary}</span>}
    {time&&<button type="button" className="ud-pill ud-dark ud-mini" disabled={!ready()} onClick={onToggleArrival}>{arrived?'Annuler arrivée':'Confirmer arrivée'} · local</button>}
    {!time&&<button type="button" className="ud-pill ud-dark ud-mini" disabled={!ready()} onClick={()=>{setRsvp(guest.attendance);setEdit('rsvp');setError('');}}>Modifier RSVP</button>}
    <div className="ud-depth-guest-links"><button type="button" className="ud-central-link" disabled={!ready()} onClick={()=>{setTable(String(tableOf(guest)||1));setEdit('table');setError('');}}>Changer de table</button>
    {time&&<button type="button" className="ud-central-link" disabled={!ready()} onClick={()=>{setRsvp(guest.attendance);setEdit('rsvp');setError('');}}>RSVP</button>}</div>
    {arrived&&time&&<span className="ud-action-feedback" role="status">Arrivé · session locale</span>}
    {feedback&&<span className="ud-action-feedback" role="status">{feedback}</span>}
    {blocked&&<span className="ud-depth-note">Brouillon de simulation en attente</span>}
    <div className="ud-depth-guest-links">{onDetails && <button type="button" className="ud-central-link" onClick={onDetails} disabled={!ready()}>Fiche</button>}<button type="button" className="ud-central-link" onClick={onBack}>← Retour</button></div>
  </div>;
}
