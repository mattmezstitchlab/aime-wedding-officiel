import type { BudgetItem, Contact, MediaItem, PlaylistTrack, TaskItem, Vendor, WorkspaceMode } from '../../types';
import { DIAL_TOOLS, hm, toolLabel, type DialEvent } from '../../lib/dialModel';

export type DepthStep =
  | { kind: 'phase'; id: number }
  | { kind: 'tool'; index: number }
  | { kind: 'table'; number: number }
  | { kind: 'guest'; id: number }
  | { kind: 'group'; name: string }
  | { kind: 'budgetCategory'; name: string }
  | { kind: 'budgetItem'; id: number }
  | { kind: 'vendorCategory'; name: string }
  | { kind: 'vendor'; id: number }
  | { kind: 'taskCategory'; name: string }
  | { kind: 'task'; id: number }
  | { kind: 'media'; id: number }
  | { kind: 'track'; id: string };

export interface RadialNode {
  key: string;
  step: DepthStep;
  name: string;
  label: string;
  icon: string;
  number?: string;
  selected?: boolean;
  arrived?: boolean;
  cover?: number;
}
interface DepthData {
  mode: WorkspaceMode;
  phases: DialEvent[];
  contacts: Contact[];
  budget: BudgetItem[];
  vendors: Vendor[];
  tasks: TaskItem[];
  media: MediaItem[];
  arrivals: ReadonlySet<number>;
  music?: PlaylistTrack[];
}
export const tableOf = (c: Contact) => Number.isSafeInteger(Number(c.table_number)) && Number(c.table_number) > 0 ? Number(c.table_number) : 0;
export const groupOf = (c: Contact) => c.group_name?.trim() || 'Sans groupe';
export const categoryOf = (item: { category: string }) => item.category?.trim() || 'Autres';
export const tableLabel = (n: number, mode: WorkspaceMode) => n === 0 ? 'Sans placement' : `${mode === 'wedding' ? 'Table' : 'Groupe'} ${n}`;
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase()).join('') || '—';
const short = (s: string, n = 20) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const unique = (values: string[]) => [...new Set(values)].sort((a,b) => a.localeCompare(b, 'fr'));
export const phaseKind = (title: string) => {
  const t = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/diner|dejeuner|repas|banquet|traiteur/.test(t)) return 'meal';
  if (/ceremonie|mairie|eglise|vœux|voeux/.test(t)) return 'ceremony';
  if (/cocktail|vin d.honneur|aperitif/.test(t)) return 'cocktail';
  if (/bal|soiree|danse|dj/.test(t)) return 'party';
  if (/photo|portrait|souvenir/.test(t)) return 'photo';
  if (/accueil|arrivee/.test(t)) return 'welcome';
  if (/preparatif|installation/.test(t)) return 'prep';
  return 'other';
};
// Suggestions contextuelles, pas une association fictive entre un prestataire et une phase.
export function phaseTools(title: string): number[] {
  switch (phaseKind(title)) {
    case 'meal': return [2, 1, 5, 7, 0, 3, 8, 9];
    case 'ceremony': return [0, 1, 5, 8, 7, 10, 9];
    case 'cocktail': return [1, 5, 7, 8, 0, 10, 2, 9];
    case 'party': return [8, 5, 1, 7, 0, 10, 9];
    case 'photo': return [10, 5, 1, 0, 7];
    case 'welcome': return [1, 2, 7, 5, 0, 9];
    case 'prep': return [0, 5, 7, 6, 9];
    default: return [0, 1, 2, 5, 7, 9];
  }
}
function phaseIcon(title: string): string {
  return ({ meal:'tables', ceremony:'heart', cocktail:'users-round', party:'music-2', photo:'camera', welcome:'users-round', prep:'route', other:'calendar-days' })[phaseKind(title)];
}
export function stepLabel(step: DepthStep, data: DepthData): string {
  switch(step.kind) {
    case 'phase': return data.phases.find(p=>p.id===step.id)?.title || 'Phase';
    case 'tool': return toolLabel(step.index, data.mode);
    case 'table': return tableLabel(step.number, data.mode);
    case 'group': case 'budgetCategory': case 'vendorCategory': case 'taskCategory': return step.name;
    case 'guest': return data.contacts.find(c=>c.id===step.id)?.name || 'Invité';
    case 'budgetItem': return data.budget.find(c=>c.id===step.id)?.label || 'Poste';
    case 'vendor': return data.vendors.find(c=>c.id===step.id)?.name || 'Prestataire';
    case 'task': return data.tasks.find(c=>c.id===step.id)?.title || 'Tâche';
    case 'track': return data.music?.find(t=>t.id===step.id)?.title || 'Titre';
    case 'media': return data.media.find(c=>c.id===step.id)?.caption || 'Souvenir';
  }
}
export function buildDepthNodes(kind: 'bureau'|'jour', path: DepthStep[], data: DepthData): RadialNode[] {
  const leaf = path.at(-1), parent = path.at(-2);
  const items = (indices: number[]): RadialNode[] => indices.map(index=>({
    key:'tool-'+index, step:{kind:'tool',index}, name:toolLabel(index,data.mode), label:toolLabel(index,data.mode), icon:DIAL_TOOLS[index].iconKey
  }));
  const phase = path.find(step=>step.kind==='phase');
  const phaseTitle = phase?.kind==='phase' ? data.phases.find(p=>p.id===phase.id)?.title : undefined;
  const tracks = (selected?:string):RadialNode[] => (data.music||[]).filter(t=>!phase||t.phase===phaseTitle).map(t=>({
    key:'track-'+t.id,step:{kind:'track',id:t.id},name:t.title,label:short(t.title,18),icon:'music-2',cover:t.cover,selected:t.id===selected
  }));
  const phases = () => data.phases.map(p=>({ key:'phase-'+p.id, step:{kind:'phase' as const,id:p.id}, name:hm(p.t)+' · '+p.title, label:hm(p.t), icon:phaseIcon(p.title), number:hm(p.t) }));
  const guests = (contacts:Contact[], selected?:number) => [...contacts].sort((a,b)=>a.name.localeCompare(b.name,'fr')||a.id-b.id).map(c=>({
    key:'guest-'+c.id, step:{kind:'guest' as const,id:c.id}, name:c.name, label:short(c.name,19), icon:'users-round',number:initials(c.name),selected:c.id===selected, arrived:data.arrivals.has(c.id)
  }));
  const tables = () => [...new Set(data.contacts.map(tableOf))].sort((a,b)=>a-b).map(n=>({
    key:'table-'+n, step:{kind:'table' as const,number:n}, name:tableLabel(n,data.mode),label:tableLabel(n,data.mode),icon:'tables',number:n?String(n):'—'
  }));
  const categories = (names:string[], category:'group'|'budgetCategory'|'vendorCategory'|'taskCategory', icon:string):RadialNode[] => unique(names).map(name=>({
    key:category+'-'+name,step:{kind:category,name},name,label:short(name),icon
  }));
  if(!leaf) return kind==='jour' ? phases() : items(DIAL_TOOLS.map(t=>t.index));
  if(leaf.kind==='phase') return items(phaseTools(stepLabel(leaf,data)));
  if(leaf.kind==='tool'){
    switch(leaf.index){
      case 0: return kind==='bureau' ? phases() : [];
      case 1: return categories(data.contacts.map(groupOf),'group','users-round');
      case 2: return tables();
      case 3: return categories(data.budget.map(categoryOf),'budgetCategory','wallet');
      case 5: return categories(data.vendors.map(categoryOf),'vendorCategory','handshake');
      case 8: return tracks();
      case 7: return categories(data.tasks.map(categoryOf),'taskCategory','route');
      case 10: return data.media.map(m=>({key:'media-'+m.id,step:{kind:'media',id:m.id},name:m.caption||'Souvenir',label:short(m.caption||'Souvenir'),icon:'camera'}));
      default: return [];
    }
  }
  if(leaf.kind==='track') return tracks(leaf.id);
  if(leaf.kind==='table') return guests(data.contacts.filter(c=>tableOf(c)===leaf.number));
  if(leaf.kind==='group') return guests(data.contacts.filter(c=>groupOf(c)===leaf.name));
  if(leaf.kind==='guest'){
    const guest=data.contacts.find(c=>c.id===leaf.id);
    if(!guest) return [];
    // Au niveau fiche, la couronne conserve les voisins du groupe ou de la table réelle.
    return guests(data.contacts.filter(c=>parent?.kind==='group' ? groupOf(c)===parent.name : tableOf(c)===tableOf(guest)), guest.id);
  }
  if(leaf.kind==='budgetCategory') return data.budget.filter(b=>categoryOf(b)===leaf.name).map(b=>({key:'budget-'+b.id,step:{kind:'budgetItem',id:b.id},name:b.label,label:short(b.label),icon:'wallet'}));
  if(leaf.kind==='vendorCategory') return data.vendors.filter(b=>categoryOf(b)===leaf.name).map(b=>({key:'vendor-'+b.id,step:{kind:'vendor',id:b.id},name:b.name,label:short(b.name),icon:'handshake'}));
  if(leaf.kind==='taskCategory') return data.tasks.filter(b=>categoryOf(b)===leaf.name).map(b=>({key:'task-'+b.id,step:{kind:'task',id:b.id},name:b.title,label:short(b.title),icon:'file-check-2'}));
  return [];
}
