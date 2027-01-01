import type { AppId, BudgetItem, Vendor, Workspace, WorkspaceMode } from '../types';
import { computeLoan } from './format';
import { activeInstrumentLabel } from './universes';

export type DialMode = 'bureau' | 'simuler' | 'jour';

export interface DialToolDef {
  index: number;
  iconKey: string;
  labelWedding: string;
  labelUniversal: string;
  appId?: AppId;
  local?: boolean;
}

// Ordre horaire strict à partir de midi (0 = Calendrier à 12 h).
export const DIAL_TOOLS: DialToolDef[] = [
  { index: 0, iconKey: 'calendar-days', labelWedding: 'Calendrier', labelUniversal: 'Calendrier', appId: 'planning' },
  { index: 1, iconKey: 'users-round', labelWedding: 'Invités', labelUniversal: 'Participants', appId: 'contacts' },
  { index: 2, iconKey: 'tables', labelWedding: 'Tables', labelUniversal: 'Groupes', appId: 'seating' },
  { index: 3, iconKey: 'wallet', labelWedding: 'Budget', labelUniversal: 'Budget', appId: 'budget' },
  { index: 4, iconKey: 'gift', labelWedding: 'Cagnotte', labelUniversal: 'Fonds', local: true },
  { index: 5, iconKey: 'handshake', labelWedding: 'Prestataires', labelUniversal: 'Partenaires', appId: 'vendors' },
  { index: 6, iconKey: 'file-check-2', labelWedding: 'Contrats', labelUniversal: 'Contrats', appId: 'contracts' },
  { index: 7, iconKey: 'route', labelWedding: 'Logistique', labelUniversal: 'Logistique', appId: 'logistics' },
  { index: 8, iconKey: 'music-2', labelWedding: 'Musique', labelUniversal: 'Séquences', local: true },
  { index: 9, iconKey: 'message-circle', labelWedding: 'Messages', labelUniversal: 'Messages', local: true },
  { index: 10, iconKey: 'camera', labelWedding: 'Souvenirs', labelUniversal: 'Mémoire', appId: 'album' },
  { index: 11, iconKey: 'shield-check', labelWedding: 'Sécurité', labelUniversal: 'Sécurité', local: true },
];

export const toolLabel = (index: number, mode: WorkspaceMode) =>
  activeInstrumentLabel(index) || (mode === 'wedding' ? DIAL_TOOLS[index]?.labelWedding ?? '' : DIAL_TOOLS[index]?.labelUniversal ?? '');

export const clamp = (x: number, l: number, h: number) => Math.max(l, Math.min(h, x));
export const mod = (x: number, n: number) => ((x % n) + n) % n;
export const pad2 = (n: number) => String(n).padStart(2, '0');
export const hm = (n: number) => `${pad2(Math.floor(mod(n, 1440) / 60))}:${pad2(mod(n, 60))}`;
export const numFr = (x: number) => Number((Number(x) || 0).toFixed(2)).toLocaleString('fr-FR');
export const euro = (x: number) => `${numFr(x)} €`;

export interface DialEvent {
  id: number;
  title: string;
  t: number;
  d: number;
  fixed: boolean;
  share: boolean;
}

export function parseTimeLabel(text: string): number | null {
  const m = text.trim().match(/(\d{1,2})\s*(?:h|H|:)\s*(\d{2})?/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] || 0);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

// Extrait le programme réel du projet (ex. « 14h30 Cérémonie · 16h00 Cocktail »).
export function parseProgramme(note?: string): DialEvent[] {
  if (!note || !note.trim()) return [];
  const parts = note.split(/[·\n;|]+/).map((s) => s.trim()).filter(Boolean);
  const found: { t: number; title: string }[] = [];
  for (const part of parts) {
    const m = part.match(/(\d{1,2})\s*(?:h|H|:)\s*(\d{2})?/);
    if (!m || m.index === undefined) continue;
    const t = parseTimeLabel(m[0]);
    if (t === null) continue;
    const after = part.slice(m.index + m[0].length).replace(/^[\s\-–:]+/, '').trim();
    if (after) found.push({ t, title: after });
  }
  found.sort((a, b) => a.t - b.t);
  return found.map((f, i) => {
    const next = found[i + 1];
    const gap = next ? next.t - f.t : 60;
    const d = next && gap >= 10 ? Math.min(360, gap) : 60;
    return { id: i, title: f.title, t: f.t, d, fixed: false, share: false };
  });
}

export function sampleProgramme(mode: WorkspaceMode): DialEvent[] {
  const raw = mode === 'wedding'
    ? [[870, 60, 'Cérémonie', true], [975, 135, 'Vin d’honneur', false], [1140, 180, 'Dîner', false], [1350, 90, 'Soirée DJ', false]] as const
    : [[540, 30, 'Accueil', false], [600, 120, 'Keynote d’ouverture', false], [780, 120, 'Déjeuner', false], [840, 240, 'Ateliers & démonstrations', false]] as const;
  return raw.map(([t, d, title, fixed], i) => ({ id: i, title, t, d, fixed, share: false }));
}

export function programmeToText(events: DialEvent[]): string {
  return events.map((e) => `${hm(e.t)} ${e.title}`).join(' · ');
}

export interface ProjectedMoment extends DialEvent {
  at: number;
}

// Adapté de la fonction agenda() de la référence : les horaires fixes ne bougent pas.
export function buildAgenda(events: DialEvent[], delay: number): { list: ProjectedMoment[]; clashes: string[] } {
  const list = events
    .map((e) => ({ ...e, at: e.fixed ? e.t : e.t + delay }))
    .sort((a, b) => a.at - b.at);
  const clashes: string[] = [];
  for (let j = 1; j < list.length; j++) {
    const prev = list[j - 1];
    const next = list[j];
    if (prev.at + prev.d > next.at) clashes.push(`« ${prev.title} » et « ${next.title} » se chevauchent dans la projection.`);
  }
  if (list.some((e) => e.at >= 1440 || e.at + e.d > 1440)) clashes.push('Le programme dépasse minuit dans la simulation.');
  return { list, clashes };
}

export function countdownLabel(eventDate?: string): { big: string; sub: string } | null {
  if (!eventDate) return null;
  const target = new Date(`${eventDate.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const j = Math.round((target.getTime() - todayLocal.getTime()) / 86400000);
  if (j === 0) return { big: 'Jour J', sub: 'c’est aujourd’hui' };
  if (j > 0) return { big: `J − ${j}`, sub: '' };
  return { big: `J + ${-j}`, sub: 'depuis le jour J' };
}

export interface CatalogItem {
  id: string;
  name: string;
  amount: number;
  meta?: string;
}

export interface DialDraft {
  planned: number;
  seats: number; // places par table — paramètre de simulation (non stocké comme colonne projet)
  customUnitCost: number; // utilisé uniquement si tarif repas absent/ambigu ou si l’utilisateur demande un essai
  useCustomUnitCost: boolean;
  busCapacity: number; // 0 = non renseigné, on demande la valeur
  busPrice: number; // 0 = non renseigné
  delay: number;
  planB: boolean;
  shelter: string;
  // Financement — hypothèses alignées sur le simulateur de crédit existant
  finMonths: number;
  finRate: number;
  finInsurance: number;
  finDownPayment: number;
  finCustomPrincipal: number; // 0 = coût net du projet / reste à couvrir
  // Cagnotte (local)
  giftContribution: number;
  giftGoal: number;
  giftFunds: CatalogItem[];
  // Musique / séquences (local)
  setLength: number;
  musicOption: number; // réf : option sax 0..3 en mode Mariage ; intensité/formule en mode Universel
  saxStart: number;
  nightStart: number;
  tracks: { id: string; title: string; len: number }[];
  // Messages (local)
  audience: number; // 0..2
  messageText: string;
  savedDrafts: { id: string; title: string; note: string }[];
  // Sécurité / projection (local)
  sharedIds: number[];
  showPlace: boolean;
  // Programme local pour Jour J / Calendrier
  programme: DialEvent[];
  simulatedProgramme: boolean;
}

export interface BuildDraftContext {
  mode: WorkspaceMode;
  workspace: Workspace | null;
  budgetItems: BudgetItem[];
  loanRate?: number;
  loanInsurance?: number;
}

export function createInitialDraft({ mode, workspace, budgetItems, loanRate, loanInsurance }: BuildDraftContext): DialDraft {
  const catering = identifyCateringRate(budgetItems);
  const parsed = parseProgramme(workspace?.profile?.program_note);
  const prog = parsed;
  const dinner = prog.find((e) => /dîner|repas|déjeuner/i.test(e.title));
  const soiree = prog.find((e) => /soirée|bal|dj/i.test(e.title));
  return {
    planned: Math.max(1, Math.round(Number(workspace?.headcount || 80))),
    seats: 8,
    customUnitCost: catering.rate || 0,
    useCustomUnitCost: false,
    busCapacity: 0,
    busPrice: 0,
    delay: 0,
    planB: false,
    shelter: workspace?.location || '',
    finMonths: 24,
    finRate: loanRate ?? 5.4,
    finInsurance: loanInsurance ?? 18,
    finDownPayment: 0,
    finCustomPrincipal: 0,
    giftContribution: 0,
    giftGoal: 0,
    giftFunds: [],
    setLength: soiree ? soiree.d : 60,
    musicOption: 0,
    saxStart: dinner ? dinner.t - 90 : 975,
    nightStart: soiree ? soiree.t : 1350,
    tracks: [],
    audience: 0,
    messageText: '',
    savedDrafts: [],
    sharedIds: [],
    showPlace: false,
    programme: prog.map((e) => ({ ...e })),
    simulatedProgramme: false,
  };
}

export interface CateringRateInfo {
  rate: number | null;
  sourceLabel: string | null;
  ambiguous: boolean;
  matchingLabels: string[];
}

// Ne prend jamais arbitrairement le premier unit_cost positif : cherche les lignes traiteur/repas/restauration.
export function identifyCateringRate(budgetItems: BudgetItem[]): CateringRateInfo {
  const rows = budgetItems.filter((b) => /traiteur|repas|restauration|dîner|diner|cocktail|banquet/i.test(`${b.category} ${b.label}`));
  const withRates = rows.filter((b) => Number(b.unit_cost) > 0);
  const distinctRates = Array.from(new Set(withRates.map((b) => Number(b.unit_cost))));
  if (distinctRates.length === 1) {
    return { rate: distinctRates[0], sourceLabel: withRates[0].label, ambiguous: false, matchingLabels: withRates.map((b) => b.label) };
  }
  if (distinctRates.length > 1) {
    return { rate: null, sourceLabel: null, ambiguous: true, matchingLabels: withRates.map((b) => b.label) };
  }
  return { rate: null, sourceLabel: null, ambiguous: false, matchingLabels: rows.map((b) => b.label) };
}

export interface HeadcountProjectionArgs {
  workspace: Workspace | null;
  budgetItems: BudgetItem[];
  contactsConfirmed: number;
  draft: DialDraft;
}

export function computeHeadcountProjection({ workspace, budgetItems, contactsConfirmed, draft }: HeadcountProjectionArgs) {
  const baseHeadcount = Math.max(1, Math.round(Number(workspace?.headcount || 1)));
  const targetHeadcount = Math.max(1, Math.round(Number(draft.planned || 1)));
  const seats = Math.max(1, Math.round(Number(draft.seats || 1)));
  const baseTables = Math.ceil(baseHeadcount / seats);
  const newTables = Math.ceil(targetHeadcount / seats);

  // Recalcul exact de api/workspaces.js : tous les postes à unit_cost > 0 passent à Math.round(headcount * unit_cost).
  const recalcLines = budgetItems
    .filter((b) => Number(b.unit_cost) > 0)
    .map((b) => ({
      id: b.id,
      label: b.label,
      category: b.category,
      unitCost: Number(b.unit_cost),
      before: Number(b.planned),
      after: Math.round(targetHeadcount * Number(b.unit_cost)),
      baseForFormula: Math.round(baseHeadcount * Number(b.unit_cost)),
      committed: Number(b.committed),
    }));

  const plannedBeforeTotal = budgetItems.reduce((s, b) => s + Number(b.planned), 0);
  const plannedAfterTotal = budgetItems.reduce((s, b) => s + (Number(b.unit_cost) > 0 ? Math.round(targetHeadcount * Number(b.unit_cost)) : Number(b.planned)), 0);
  const plannedDelta = plannedAfterTotal - plannedBeforeTotal;

  const cateringInfo = identifyCateringRate(budgetItems);
  const effectiveCateringRate = draft.useCustomUnitCost && draft.customUnitCost > 0
    ? draft.customUnitCost
    : cateringInfo.rate;
  const cateringMissing = effectiveCateringRate === null;

  const busCapacity = Math.max(0, Math.round(draft.busCapacity || 0));
  const busPrice = Math.max(0, Number(draft.busPrice || 0));
  const baseTrips = busCapacity > 0 ? Math.ceil(baseHeadcount / busCapacity) : null;
  const newTrips = busCapacity > 0 ? Math.ceil(targetHeadcount / busCapacity) : null;
  const transportDelta = baseTrips !== null && newTrips !== null && busPrice > 0 ? (newTrips - baseTrips) * busPrice : null;

  const committedTotal = budgetItems.reduce((s, b) => s + Number(b.committed), 0);
  const budgetTotal = Number(workspace?.budget_total || 0);

  return {
    baseHeadcount,
    targetHeadcount,
    changed: targetHeadcount !== baseHeadcount,
    seats,
    baseTables,
    newTables,
    baseMeals: baseHeadcount,
    newMeals: targetHeadcount,
    confirmedCount: contactsConfirmed,
    recalcLines,
    plannedBeforeTotal,
    plannedAfterTotal,
    plannedDelta,
    effectiveCateringRate,
    cateringInfo,
    cateringMissing,
    cateringCustomUsed: draft.useCustomUnitCost && draft.customUnitCost > 0,
    busCapacity,
    busPrice,
    baseTrips,
    newTrips,
    transportDelta,
    committedTotal,
    budgetTotal,
    remainingEnvelopeBefore: budgetTotal - committedTotal,
    remainingEnvelopeAfter: budgetTotal - committedTotal, // api/workspaces.js ne modifie pas committed
    blockingReason: draft.planned < 1
      ? 'L’effectif prévu doit être d’au moins 1 personne.'
      : !Number.isInteger(draft.planned)
      ? 'L’effectif prévu doit être un nombre entier pour correspondre au recalcul serveur.'
      : draft.planned < contactsConfirmed
      ? `L’effectif prévu (${draft.planned}) est inférieur aux confirmations RSVP (${contactsConfirmed}) : augmentez l’effectif prévu.`
      : null,
  };
}

export const SX_TITLES = ['Sans option', 'Vin d’honneur', 'Soirée', 'Les deux'];
export const SX_COSTS = [0, 650, 850, 1500]; // Tarifs d’exemple de la référence HTML (non contractuels, simulation locale)
export const MUSIC_FORMULA_TITLES = ['Standard', 'Live acoustic', 'DJ + Live', 'Grand format'];
export const MUSIC_FORMULA_COSTS = [0, 400, 900, 1600]; // Simulation locale clairement identifiée

// Réutilise computeLoan (src/lib/format.ts), la fonction exacte du simulateur de crédit existant.
export function computeFinancingMonths(
  principal: number,
  annualRate: number,
  insuranceMonthly: number,
  monthsList: number[] = [12, 24, 36]
) {
  return monthsList.map((months) => ({
    ...computeLoan({ principal, annualRate, durationMonths: months, insuranceMonthly }),
    months,
  }));
}

export function financingPrincipalFromWorkspace(workspace: Workspace | null, budgetItems: BudgetItem[], draft: DialDraft) {
  if (draft.finCustomPrincipal > 0) return draft.finCustomPrincipal;
  const committed = budgetItems.reduce((s, b) => s + Number(b.committed), 0);
  const budgetTotal = Number(workspace?.budget_total || 0);
  return Math.max(0, budgetTotal - committed);
}

export function vendorsQuoteSummary(vendors: Vendor[]) {
  const signed = vendors.filter((v) => v.status === 'booked');
  const quoted = vendors.reduce((s, v) => s + Number(v.quoted_amount || 0), 0);
  const signedTotal = signed.reduce((s, v) => s + Number(v.quoted_amount || 0), 0);
  return { count: vendors.length, signedCount: signed.length, quoted, signedTotal };
}

export function audienceLabels(mode: WorkspaceMode) {
  return mode === 'wedding' ? ['Invités', 'Prestataires', 'Équipe'] : ['Participants', 'Partenaires', 'Équipe'];
}

export function buildDraftMessage(args: {
  mode: WorkspaceMode;
  workspaceName: string;
  dateText: string;
  location: string;
  draft: DialDraft;
  confirmedCount: number;
}) {
  const { mode, workspaceName, dateText, location, draft, confirmedCount } = args;
  const seats = Math.max(1, draft.seats || 8);
  const tables = Math.ceil(Math.max(0, draft.planned) / seats);
  const aud = audienceLabels(mode)[draft.audience] || audienceLabels(mode)[0];
  const firstEvent = [...draft.programme].sort((a, b) => a.t - b.t)[0];
  if (draft.audience === 0) {
    return `Bonjour,\nNous avons hâte de vous retrouver pour ${workspaceName} le ${dateText}${location ? ` à ${location}` : ''}.\n${firstEvent ? `Rendez-vous dès ${hm(firstEvent.t + (firstEvent.fixed ? 0 : draft.delay))} pour « ${firstEvent.title} ». ` : ''}Merci de nous confirmer votre présence.\n(${numFr(confirmedCount)} confirmations déjà enregistrées — brouillon non envoyé)`;
  }
  if (draft.audience === 1) {
    return `Bonjour,\nPour ${workspaceName} (${dateText}${location ? `, ${location}` : ''}), nous prévoyons ${numFr(draft.planned)} personnes.\nMerci de confirmer votre disponibilité et de nous indiquer vos conditions actualisées.\n— Brouillon local non envoyé (${aud})`;
  }
  return `Bonjour l’équipe,\nBrief de préparation ${workspaceName} : ${numFr(draft.planned)} personnes prévues, ${tables} ${mode === 'wedding' ? 'tables' : 'groupes'} (${seats} places/unité), ${location || 'lieu à préciser'}.\n${draft.delay ? `Décalage simulé des moments flexibles : +${draft.delay} min.\n` : ''}${draft.planB ? 'Plan B simulé activé.\n' : ''}— Brouillon local non envoyé`;
}

// Projection publique locale en lecture seule (adaptée de projectionHTML / exportPublic de la référence).
export function buildSafeProgrammeHtml(args: {
  projectName: string;
  dateText: string;
  location: string;
  events: DialEvent[];
  delay: number;
  showPlace: boolean;
  sharedIds: number[];
}) {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  const selected = args.events
    .filter((e) => args.sharedIds.includes(e.id))
    .sort((a, b) => (a.fixed ? a.t : a.t + args.delay) - (b.fixed ? b.t : b.t + args.delay));
  const rows = selected
    .map((e) => {
      const at = e.fixed ? e.t : e.t + args.delay;
      return `<div class="row"><span>${esc(hm(at))}</span><strong>${esc(e.title)}</strong></div>`;
    })
    .join('');
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Programme · ${esc(args.projectName)}</title><style>body{background:#fbfaf7;color:#12283c;font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:0 auto;padding:8vw 6vw}h1{font-weight:500;letter-spacing:-.03em;font-size:34px;margin:12px 0}.row{display:flex;gap:24px;padding:14px 0;border-top:1px solid #d8d2c5}.row span{min-width:64px;font-variant-numeric:tabular-nums}small{color:#3f5366}</style><small>Programme partagé · AIME®</small><h1>${esc(args.projectName)}</h1><p>${esc(args.dateText)}${args.showPlace && args.location ? ` · ${esc(args.location)}` : ''}</p>${rows || '<p>Aucun moment sélectionné.</p>'}</html>`;
}

// Champs pilotables par la couronne en mode Simuler (adapté de spec() du HTML de référence).
export interface DialFieldSpec {
  key: string;
  name: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  indexed?: boolean;
  stepsPerTurn: number;
}

export function getFieldSpec(fieldKey: string, ctx: { mode: WorkspaceMode; draft: DialDraft; momentsCount: number; vendorCount: number }): DialFieldSpec {
  const { mode, draft, momentsCount, vendorCount } = ctx;
  const personUnit = mode === 'wedding' ? 'invités' : 'personnes';
  const specs: Record<string, DialFieldSpec> = {
    planned: { key: 'planned', name: 'Effectif prévu', min: 1, max: 5000, step: 1, unit: personUnit, stepsPerTurn: 120 },
    seats: { key: 'seats', name: mode === 'wedding' ? 'Places par table' : 'Taille du groupe', min: 1, max: 60, step: 1, unit: 'places', stepsPerTurn: 24 },
    delay: { key: 'delay', name: 'Retard simulé', min: 0, max: 240, step: 10, unit: 'min', stepsPerTurn: 24 },
    unit: { key: 'unit', name: 'Tarif repas simulé', min: 0, max: 2000, step: 1, unit: '€', stepsPerTurn: 100 },
    bus: { key: 'bus', name: 'Places par trajet', min: 0, max: 200, step: 1, unit: 'places/trajet', stepsPerTurn: 40 },
    busPrice: { key: 'busPrice', name: 'Prix par trajet', min: 0, max: 2000, step: 5, unit: '€', stepsPerTurn: 60 },
    cap: { key: 'cap', name: 'Plafond simulé', min: 0, max: 200000, step: 100, unit: '€', stepsPerTurn: 120 },
    months: { key: 'months', name: 'Durée de financement', min: 12, max: 36, step: 12, unit: 'mois', stepsPerTurn: 12 },
    rate: { key: 'rate', name: 'Taux annuel (simulation)', min: 0, max: 15, step: 0.1, unit: '%', stepsPerTurn: 100 },
    initial: { key: 'initial', name: 'Apport simulé', min: 0, max: 100000, step: 100, unit: '€', stepsPerTurn: 100 },
    gift: { key: 'gift', name: 'Contribution simulée', min: 0, max: 50000, step: 25, unit: '€', stepsPerTurn: 60 },
    goal: { key: 'goal', name: 'Objectif cagnotte', min: 0, max: 100000, step: 100, unit: '€', stepsPerTurn: 60 },
    setLength: { key: 'setLength', name: mode === 'wedding' ? 'Durée du set' : 'Durée par séquence', min: 5, max: 360, step: 5, unit: 'min', stepsPerTurn: 72 },
    musicOption: { key: 'musicOption', name: mode === 'wedding' ? 'Option musicale' : 'Formule musicale', min: 0, max: 3, step: 1, unit: '', indexed: true, stepsPerTurn: 4 },
    audience: { key: 'audience', name: 'Destinataire du brouillon', min: 0, max: 2, step: 1, unit: '', indexed: true, stepsPerTurn: 3 },
    vendor: { key: 'vendor', name: 'Parcourir les prestataires', min: 0, max: Math.max(0, vendorCount - 1), step: 1, unit: '', indexed: true, stepsPerTurn: Math.max(1, vendorCount) },
    share: { key: 'share', name: 'Moments autorisés (parcourir)', min: 0, max: Math.max(0, momentsCount - 1), step: 1, unit: '', indexed: true, stepsPerTurn: Math.max(1, momentsCount) },
  };
  return specs[fieldKey] || specs.planned;
}

export function readFieldValue(spec: DialFieldSpec, draft: DialDraft, stepIndex: number): number {
  if (spec.key === 'vendor' || spec.key === 'share') return clamp(stepIndex, spec.min, spec.max);
  switch (spec.key) {
    case 'planned': return draft.planned;
    case 'seats': return draft.seats;
    case 'delay': return draft.delay;
    case 'unit': return draft.customUnitCost;
    case 'bus': return draft.busCapacity;
    case 'busPrice': return draft.busPrice;
    case 'months': return draft.finMonths;
    case 'rate': return draft.finRate;
    case 'initial': return draft.finDownPayment;
    case 'gift': return draft.giftContribution;
    case 'goal': return draft.giftGoal;
    case 'setLength': return draft.setLength;
    case 'musicOption': return draft.musicOption;
    case 'audience': return draft.audience;
    default: return 0;
  }
}

export function writeFieldValue(spec: DialFieldSpec, raw: number, draft: DialDraft): { draft: DialDraft; stepIndex?: number } {
  const val = spec.indexed ? clamp(Math.round(raw), spec.min, spec.max) : clamp(Number(raw), spec.min, spec.max);
  const next = { ...draft };
  let nextStep: number | undefined;
  switch (spec.key) {
    case 'planned': next.planned = Math.round(val); break;
    case 'seats': next.seats = Math.max(1, Math.round(val)); break;
    case 'delay': next.delay = Math.round(val); break;
    case 'unit': next.customUnitCost = Number(val.toFixed(2)); next.useCustomUnitCost = true; break;
    case 'bus': next.busCapacity = Math.round(val); break;
    case 'busPrice': next.busPrice = Number(val); break;
    case 'months': {
      // Couronne par pas : cycle strictement 12 / 24 / 36 mois
      const options = [12, 24, 36];
      const idx = options.indexOf(val);
      next.finMonths = idx >= 0 ? options[idx] : options[clamp(Math.round(val / 12) - 1, 0, 2)];
      break;
    }
    case 'rate': next.finRate = Number(val.toFixed(1)); break;
    case 'initial': next.finDownPayment = val; break;
    case 'gift': next.giftContribution = val; break;
    case 'goal': next.giftGoal = val; break;
    case 'setLength': next.setLength = Math.round(val); break;
    case 'musicOption': next.musicOption = Math.round(val); break;
    case 'audience': next.audience = Math.round(val); break;
    case 'vendor': case 'share': nextStep = Math.round(val); break;
  }
  return { draft: next, stepIndex: nextStep };
}
