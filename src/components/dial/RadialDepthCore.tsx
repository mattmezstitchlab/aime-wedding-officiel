import React, { useRef, useState } from 'react';
import { Info, Pencil } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Attendance, Contact } from '../../types';
import { actionScopeMatches, type ActionScope } from './RadialActions';
import { tableOf, tableLabel } from './radialDepthModel';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import { DepthBack } from './DepthBack';

const RSVP: Record<Attendance,string>={ confirmed:'Confirmé', pending:'En attente', declined:'Décliné' };

export function GuestDepthCore({ guest, scope, blocked, arrived, onToggleArrival, onMove, onBack, onDetails, time }: {
  guest: Contact; scope: ActionScope; blocked: boolean; arrived: boolean; onToggleArrival: () => void;
  onMove: (table: number) => void; onBack: () => void; onDetails?: () => void; time?: string;
}) {
  const { workspace, workspaceSlug, dataSource, loading, error: workspaceError, mode, updateContact }=useWorkspace();
  const [edit,setEdit]=useState(false);
  const [table,setTable]=useState(String(tableOf(guest)));
  const [rsvp,setRsvp]=useState<Attendance>(guest.attendance);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  const flight=useRef(false);
  const ready=()=>actionScopeMatches(scope,workspaceSlug,workspace,dataSource)&&guest.workspace_slug===workspaceSlug&&!loading&&!workspaceError&&!blocked;
  const start=()=>{setTable(String(tableOf(guest)));setRsvp(guest.attendance);setEdit(true);setError('');setFeedback('');};
  const cancel=()=>{setEdit(false);setError('');};
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(flight.current||!ready()||!edit)return;
    const dest=Number(table);
    const moved=dest!==tableOf(guest);
    if(!table.trim()||!Number.isSafeInteger(dest)||dest<0||dest>999||(moved&&dest<1)){setError('Table : 1 à 999.');return;}
    if(!Object.keys(RSVP).includes(rsvp)) return;
    flight.current=true;setBusy(true);setError('');setFeedback('');
    try {
      const patch:Partial<Contact>={};
      if(moved)patch.table_number=dest;
      if(rsvp!==guest.attendance)patch.attendance=rsvp;
      if(Object.keys(patch).length)await updateContact(guest.id,patch);
      if(moved)onMove(dest);
      setFeedback(Object.keys(patch).length?'Modifications enregistrées':'Aucune modification');setEdit(false);
    }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.');}
    finally{flight.current=false;setBusy(false);}
  };
  if(edit)return <form className="ud-action-form ud-guest-form" onSubmit={submit} onKeyDown={e=>{if(e.key==='Escape'&&!busy){e.stopPropagation();cancel();}}}>
    <div className="ud-key" title={guest.name}>{guest.name}</div>
    <div className="ud-guest-fields">
      <label htmlFor="depth-rsvp">Réponse<select id="depth-rsvp" value={rsvp} onChange={e=>setRsvp(e.target.value as Attendance)} disabled={busy}>{Object.entries(RSVP).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      <label htmlFor="depth-table">{mode==='wedding'?'Table':'Groupe'}<input id="depth-table" type="number" min={tableOf(guest)===0?0:1} max={999} required value={table} onChange={e=>setTable(e.target.value)} disabled={busy}/></label>
    </div>
    <div className="ud-core-actions">
      <button className="ud-pill ud-dark ud-mini" type="submit" disabled={busy||!ready()}>{busy?'En cours…':'Enregistrer'}</button>
      {onDetails&&<button type="button" className="ud-core-secondary" aria-label="Voir le profil complet" title="Voir le profil complet" disabled={busy||!ready()} onClick={()=>{cancel();onDetails();}}><Info size={16}/></button>}
    </div>
    {error&&<span role="alert" className="ud-action-error" title={error}>{error}</span>}
    <DepthBack onClick={cancel} label="Annuler les modifications" disabled={busy}/>
  </form>;
  return <div className="ud-depth-guest" data-testid="depth-guest-card">
    <ProfileAvatar name={guest.name} className="ud-core-avatar"/>
    <div className="ud-depth-name" data-testid="dial-core-big" title={guest.name}>{guest.name}</div>
    <div className="ud-unit">{tableLabel(tableOf(guest),mode)} · {RSVP[guest.attendance]||'Réponse inconnue'}{guest.plus_one?' · +1':''}</div>
    {(feedback || (arrived&&time) || blocked) && <span className="ud-action-feedback" role="status">{blocked?'Brouillon en attente':feedback||'Arrivé · local'}</span>}
    <div className="ud-core-actions">
      {time?<><button type="button" className="ud-pill ud-dark ud-mini" disabled={!ready()} onClick={onToggleArrival} title="Pointage local, non enregistré sur le serveur">{arrived?'Annuler arrivée':'Confirmer arrivée'}</button><button type="button" className="ud-core-secondary" aria-label="Modifier l’invité" title="Modifier l’invité" disabled={!ready()} onClick={start}><Pencil size={15}/></button></>:<button type="button" className="ud-pill ud-dark ud-mini" disabled={!ready()} onClick={start}>Modifier</button>}
    </div>
    {time&&<span className="ud-local-label">Pointage local</span>}
    <DepthBack onClick={onBack}/>
  </div>;
}
