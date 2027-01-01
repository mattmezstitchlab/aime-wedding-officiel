// Bac à sable 100 % local en mémoire pour la DÉMONSTRATION publique AIME® Wedding.
// Mariage fictif Camille & Gabriel : aucune requête réseau vers les espaces de données, aucune écriture réelle.
import { computeLoan } from './financeMath.js';
import { calculateProjectFunding, getVariableBudgetImpact } from './projectFinance.js';
import type {
  AimeMessage, BudgetItem, Contact, LoanScenario, MediaItem, PropagationEvent, TaskItem, Vendor, Workspace, WorkspaceProfile,
} from '../types';

export const LOCAL_DEMO_WEDDING_SLUG = 'demo-camille-gabriel';
export const LOCAL_DEMO_UNIVERSAL_SLUG = 'demo-universel-local';
export const DEMO_WEDDING_LABEL = 'Démonstration — Mariage fictif Camille & Gabriel';

interface LocalTables {
  workspaces: Workspace[];
  budget_items: BudgetItem[];
  contacts: Contact[];
  tasks: TaskItem[];
  vendors: Vendor[];
  loan_scenarios: LoanScenario[];
  propagation_events: PropagationEvent[];
  media: MediaItem[];
  aime_messages: (AimeMessage & { id: number })[];
}

const TABLE_ROUTE_TO_KEY: Record<string, keyof LocalTables | undefined> = {
  'budget-items': 'budget_items',
  'contacts': 'contacts',
  'tasks': 'tasks',
  'vendors': 'vendors',
  'loan-scenarios': 'loan_scenarios',
  'media': 'media',
};

const FIELD_DESTINATIONS: Record<string, string[]> = {
  name: ['Site public', 'Invitations', 'Briefs prestataires', 'Budget', 'AIME'],
  event_date: ['Site public', 'Invitations', 'Rétroplanning', 'Briefs prestataires', 'Budget', 'AIME'],
  location: ['Site public', 'Invitations', 'Briefs prestataires', 'AIME'],
  headcount: ['Budget traiteur', 'Plan de table', 'Briefs prestataires', 'Budget', 'Simulateur financier', 'Mensualités', 'AIME'],
  budget_total: ['Budget', 'Dépenses prévisionnelles', 'Réserve pour imprévus', 'Montant restant à financer', 'Fonds disponibles', 'Simulateur financier', 'Mensualités', 'Coût total du financement', 'AIME'],
  profile: ['Site public', 'Vue invité', 'AIME'],
};

function seedTables(): LocalTables {
  const now = new Date().toISOString();
  const wsW: Workspace = {
    slug: LOCAL_DEMO_WEDDING_SLUG,
    mode: 'wedding',
    name: 'Camille & Gabriel',
    subtitle: 'Mariage fictif de démonstration · samedi 12 juin 2027',
    event_date: '2027-06-12',
    location: 'Domaine des Oliviers (lieu fictif), Provence',
    headcount: 120,
    budget_total: 28000,
    owner_name: 'Camille & Gabriel (personnages fictifs)',
    currency: 'EUR',
    profile: {
      welcome_message: 'Bienvenue dans cette démonstration de mariage fictif imaginée pour tester AIME® Wedding.',
      story: 'Camille et Gabriel sont deux personnages fictifs créés pour expérimenter le bureau sans toucher à des données réelles.',
      dress_code: 'Élégance estivale (exemple fictif)',
      access_notes: 'Domaine fictif de plain-pied, chemin accessible aux fauteuils roulants, navettes adaptées sur réservation (données de démonstration).',
      program_note: '14h30 Cérémonie laïque · 16h00 Cocktail sous les oliviers · 19h30 Dîner · 22h30 Ouverture du bal',
      music_playlist: [
        { id:'demo-1', title:'Premier regard', artist:'Exemple fictif', seconds:208, phase:'Cérémonie laïque', cover:0 },
        { id:'demo-2', title:'Au fil de nous', artist:'Exemple fictif', seconds:195, phase:'Cérémonie laïque', cover:1 },
        { id:'demo-3', title:'Les oliviers', artist:'Exemple fictif', seconds:244, phase:'Cocktail sous les oliviers', cover:2 },
        { id:'demo-4', title:'Lumière du soir', artist:'Exemple fictif', seconds:231, phase:'Dîner', cover:3 },
        { id:'demo-5', title:'Notre constellation', artist:'Exemple fictif', seconds:217, phase:'Ouverture du bal', cover:4 },
        { id:'demo-6', title:'Jusqu’au matin', artist:'Exemple fictif', seconds:260, phase:'Ouverture du bal', cover:5 },
      ],
      hashtag: '#DemoCamilleGabriel',
      contact_email: 'demo-camille-gabriel@aime-demo.invalid',
    } as WorkspaceProfile,
    created_at: now,
    updated_at: now,
  };

  const budgetRows: [string, string, number, number, number, number, number][] = [
    ['Lieu & réception', 'Location du domaine fictif', 9200, 9000, 3000, 1, 0],
    ['Traiteur & boissons', 'Dîner & cocktail (tarif/pers.)', 7560, 6900, 2000, 120, 63],
    ['Papeterie & faire-part', 'Faire-part imprimés', 650, 500, 150, 1, 0],
    ['Transport & hébergement', 'Navettes invités (tarif/pers. fictif)', 1200, 960, 0, 120, 10],
    ['Musique & animation', 'DJ de soirée (exemple)', 1600, 1200, 400, 1, 0],
  ];
  const budget_items: BudgetItem[] = budgetRows.map(([category, label, planned, committed, paid, quantity, unit_cost], i) => ({
    id: i + 1, workspace_slug: LOCAL_DEMO_WEDDING_SLUG, category, label, planned, committed, paid, quantity, unit_cost, notes: 'Ligne fictive de démonstration',
  }));

  const guestNames = [
    'Rose Exemple', 'Henri Exemple', 'Louise Fictif', 'Marc Fictif', 'Anna Démo', 'Paul Démo', 'Inès Essai', 'Karim Essai',
    'Julie Test', 'Hugo Test', 'Emma Test', 'Noé Test', 'Alice Essai', 'Tom Essai', 'Léa Essai', 'Sami Essai',
  ];
  const contacts: Contact[] = guestNames.map((name, i) => ({
    id: i + 1,
    workspace_slug: LOCAL_DEMO_WEDDING_SLUG,
    name,
    role: i === 0 ? 'Grand-mère fictive' : 'Invité fictif',
    group_name: i < 8 ? 'Famille fictive' : 'Amis fictifs',
    email: `invite${i + 1}@aime-demo.invalid`,
    phone: '',
    attendance: i < 11 ? 'confirmed' : 'pending',
    dietary: i === 0 ? 'Végétarien (exemple)' : '',
    accessibility_needs: i === 0 ? 'Accès plain-pied (exemple)' : '',
    plus_one: i % 4 === 0,
    table_number: (i % 4) + 1,
    notes: 'Contact fictif généré localement',
  }));

  const tasks: TaskItem[] = [
    { id: 1, workspace_slug: LOCAL_DEMO_WEDDING_SLUG, title: 'Valider devis traiteur fictif', due_date: '2027-02-10', category: 'Budget', owner: 'Gabriel', status: 'done', priority: 'high', linked_app: 'budget' },
    { id: 2, workspace_slug: LOCAL_DEMO_WEDDING_SLUG, title: 'Préparer liste invitations fictives', due_date: '2027-03-01', category: 'Invitations', owner: 'Camille', status: 'doing', priority: 'medium', linked_app: 'contacts' },
    { id: 3, workspace_slug: LOCAL_DEMO_WEDDING_SLUG, title: 'Vérifier itinéraire navettes PMR', due_date: '2027-04-15', category: 'Accessibilité', owner: 'Les deux', status: 'todo', priority: 'high', linked_app: 'logistics' },
  ];

  const vendors: Vendor[] = [
    { id: 1, workspace_slug: LOCAL_DEMO_WEDDING_SLUG, name: 'Domaine Fictif des Oliviers', category: 'Lieu & réception', budget_category: 'Lieu & réception', contact_name: 'Contact fictif', email: 'lieu@aime-demo.invalid', phone: '', quoted_amount: 9000, status: 'booked', notes: 'Prestataire fictif', next_action: 'Aucune — réservé en démo' },
    { id: 2, workspace_slug: LOCAL_DEMO_WEDDING_SLUG, name: 'Traiteur Fictif des Collines', category: 'Traiteur & boissons', budget_category: 'Traiteur & boissons', contact_name: 'Contact fictif', email: 'traiteur@aime-demo.invalid', phone: '', quoted_amount: 6900, status: 'contacted', notes: '63 € / personne (simulation)', next_action: 'Ajuster devis à l’effectif' },
  ];

  const wsU: Workspace = {
    slug: LOCAL_DEMO_UNIVERSAL_SLUG,
    mode: 'universal',
    name: 'Projet Universel (bac à sable local)',
    subtitle: 'Bac à sable local de démonstration · aucune donnée réelle',
    event_date: '2027-05-20',
    location: 'Lieu fictif de démonstration',
    headcount: 180,
    budget_total: 32000,
    owner_name: 'Équipe fictive de démonstration',
    currency: 'EUR',
    profile: {
      welcome_message: 'Bac à sable local Universel (aucune donnée réelle).',
      dress_code: 'Libre',
      access_notes: 'Accès PMR simulé.',
      program_note: '09h30 Accueil · 11h00 Session · 12h30 Déjeuner',
      hashtag: '#DemoUniversel',
    },
    created_at: now,
    updated_at: now,
  };

  return {
    workspaces: [wsW, wsU],
    budget_items: [
      ...budget_items,
      { id: 101, workspace_slug: LOCAL_DEMO_UNIVERSAL_SLUG, category: 'Restauration', label: 'Déjeuner participants', planned: 10800, committed: 9000, paid: 3000, quantity: 180, unit_cost: 60, notes: 'Ligne fictive locale' },
      { id: 102, workspace_slug: LOCAL_DEMO_UNIVERSAL_SLUG, category: 'Lieu', label: 'Salle', planned: 9000, committed: 8000, paid: 2000, quantity: 1, unit_cost: 0, notes: 'Ligne fictive locale' },
    ],
    contacts: [
      ...contacts,
      { id: 101, workspace_slug: LOCAL_DEMO_UNIVERSAL_SLUG, name: 'Participant Exemple', role: 'Participant', group_name: 'Groupe A', email: 'p@aime-demo.invalid', phone: '', attendance: 'confirmed', plus_one: false, table_number: 1, notes: 'Fictif' },
    ],
    tasks: [
      ...tasks,
      { id: 101, workspace_slug: LOCAL_DEMO_UNIVERSAL_SLUG, title: 'Tâche locale fictive', due_date: '2027-03-10', category: 'Organisation', owner: 'Équipe', status: 'todo', priority: 'medium', linked_app: 'planning' },
    ],
    vendors: [
      ...vendors,
      { id: 101, workspace_slug: LOCAL_DEMO_UNIVERSAL_SLUG, name: 'Lieu Fictif Forum', category: 'Lieu', budget_category: 'Lieu', contact_name: 'Contact', email: 'f@aime-demo.invalid', quoted_amount: 8000, status: 'booked' },
    ],
    loan_scenarios: [],
    propagation_events: [{
      id: 1, workspace_slug: LOCAL_DEMO_WEDDING_SLUG, source_app: 'Initialisation', field_label: 'Espace de démonstration',
      old_value: '', new_value: 'Camille & Gabriel', affected_apps: ['Tous les outils locaux'],
      summary: 'Mariage fictif Camille & Gabriel chargé en mémoire locale — aucune donnée réelle.', created_at: now,
    }],
    media: [
      { id: 1, workspace_slug: LOCAL_DEMO_WEDDING_SLUG, url: '/images/hero-wedding.webp', caption: 'Illustration de mariage (démonstration)', uploader_name: 'Démonstration', created_at: now },
    ],
    aime_messages: [],
  };
}

let tables = seedTables();
let idSeq = 1000;

export function resetLocalDemoStore() {
  tables = seedTables();
  idSeq = 1000;
}

let localDemoActive = true;
export function isLocalDemoMode() { return localDemoActive; }
export function setLocalDemoMode(active: boolean) { localDemoActive = active; }

let tokenGetter: () => string | null = () => null;
export function setPersonalTokenGetter(fn: () => string | null) { tokenGetter = fn; }
export function getPersonalToken() {
  const fromGetter = tokenGetter();
  if (fromGetter) return fromGetter;
  // Au rechargement complet de la page, le bureau peut émettre son premier chargement avant que l’effet AuthContext
  // ne réinstalle le getter : lire la session persistée par Supabase Auth en localStorage pour ne pas faire de requête anonyme.
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && /^sb-.+-auth-token$/.test(k)) {
        const raw = window.localStorage.getItem(k);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const tok = parsed?.access_token || parsed?.currentSession?.access_token;
        if (typeof tok === 'string' && tok) return tok;
      }
    }
  } catch { /* session absente ou illisible */ }
  return null;
}

const WORKSPACE_ENDPOINTS = new Set([
  '/api/workspace', '/api/workspaces', '/api/budget-items', '/api/contacts', '/api/tasks', '/api/vendors',
  '/api/loan-scenarios', '/api/media', '/api/aime', '/api/upload',
]);

export function isWorkspaceApiPath(pathOrUrl: string): boolean {
  try {
    const u = new URL(pathOrUrl, (typeof window !== 'undefined' ? window.location.origin : 'http://local.test'));
    return WORKSPACE_ENDPOINTS.has(u.pathname);
  } catch {
    return false;
  }
}

function recordEvent(wsSlug: string, sourceApp: string, fieldLabel: string, oldValue: string, newValue: string, destinations: string[], summary?: string) {
  const ev: PropagationEvent = {
    id: ++idSeq,
    workspace_slug: wsSlug,
    source_app: sourceApp,
    field_label: fieldLabel,
    old_value: oldValue,
    new_value: newValue,
    affected_apps: destinations,
    summary: summary || `${fieldLabel} propagé localement : ${oldValue} → ${newValue}.`,
    created_at: new Date().toISOString(),
  };
  tables.propagation_events.unshift(ev);
  tables.propagation_events = tables.propagation_events.slice(0, 60);
}

function buildLocalBundle(slug: string) {
  const workspace = tables.workspaces.find((w) => w.slug === slug) || null;
  return {
    workspace,
    budgetItems: workspace ? tables.budget_items.filter((b) => b.workspace_slug === slug).map((r) => ({ ...r })) : [],
    contacts: workspace ? tables.contacts.filter((c) => c.workspace_slug === slug).map((r) => ({ ...r })) : [],
    tasks: workspace ? tables.tasks.filter((t) => t.workspace_slug === slug).map((r) => ({ ...r })) : [],
    vendors: workspace ? tables.vendors.filter((v) => v.workspace_slug === slug).map((r) => ({ ...r })) : [],
    loanScenarios: workspace ? tables.loan_scenarios.filter((l) => l.workspace_slug === slug).map((r) => ({ ...r })) : [],
    events: workspace ? tables.propagation_events.filter((e) => e.workspace_slug === slug).map((r) => ({ ...r })) : [],
    media: workspace ? tables.media.filter((m) => m.workspace_slug === slug).map((r) => ({ ...r })) : [],
    messages: workspace ? tables.aime_messages.filter((m) => m.workspace_slug === slug).map((r) => ({ ...r })) : [],
  };
}

function computeLocalAimeReply(slug: string, message: string): { content: string; actions: AimeMessage['actions'] } {
  const b = buildLocalBundle(slug);
  const ws = b.workspace;
  const committed = b.budgetItems.reduce((s, x) => s + Number(x.committed), 0);
  const confirmed = b.contacts.filter((c) => c.attendance === 'confirmed').length;
  const openTasks = b.tasks.filter((t) => t.status !== 'done').length;
  const low = message.toLowerCase();
  const actions: AimeMessage['actions'] = [{ label: 'Voir le budget', kind: 'open_app', target: 'budget' }, { label: 'Voir les invitations', kind: 'open_app', target: 'contacts' }];

  if (low.includes('crédit') || low.includes('prêt') || low.includes('mensualit')) {
    const paid = b.budgetItems.reduce((sum, item) => sum + Number(item.paid || 0), 0);
    const funding = calculateProjectFunding({
      budgetTotal: ws?.budget_total || 0,
      headcount: ws?.headcount || 1,
      targetHeadcount: ws?.headcount || 1,
      budgetItems: b.budgetItems,
      paid,
      funds: 0,
      reserveRate: 0,
    });
    const calc = computeLoan({ principal: funding.loan, annualRate: 5.4, durationMonths: 24, insuranceMonthly: 18 });
    return {
      content: `Simulation locale instantanée (sans serveur, sans paiement réel et sans souscription) : pour ${funding.loan.toLocaleString('fr-FR')} € à financer sur 24 mois à 5,4 %, assurance 18 €/mois, la mensualité arrondie est de ${calc.monthlyPayment.toFixed(2).replace('.', ',')} €, soit un coût total indicatif de ${calc.totalCost.toFixed(2).replace('.', ',')} €. Dans votre bac à sable local (${ws?.name}), l’engagé est de ${committed.toLocaleString('fr-FR')} € sur un budget de ${ws?.budget_total ?? 0} €. Ouvrez Budget pour ajuster les hypothèses.`,
      actions,
    };
  }
  return {
    content: `Démonstration locale de « ${ws?.name} » (mariage fictif, aucune écriture dans les données réelles) : effectif prévu ${ws?.headcount ?? 0} personnes, ${confirmed} confirmations RSVP locales, budget engagé ${committed.toLocaleString('fr-FR')} € sur ${ws?.budget_total ?? 0} € et ${openTasks} tâche(s) à faire. Essayez la couronne en mode Simuler : tout fonctionne hors serveur dans votre navigateur.`,
    actions,
  };
}

export async function localDemoApiFetch(url: string, init?: RequestInit): Promise<unknown> {
  const u = new URL(url, (typeof window !== 'undefined' ? window.location.origin : 'http://local.test'));
  const method = (init?.method || 'GET').toUpperCase();
  let body: Record<string, unknown> = {};
  if (init?.body && typeof init.body === 'string') {
    try { body = JSON.parse(init.body); } catch { body = {}; }
  }

  const respond = (data: unknown) => {
    // Simuler une micro-latence quasi nulle mais non bloquante (Promise résolue immédiatement)
    return data;
  };

  // 1. Bundle complet
  if (u.pathname === '/api/workspace' && method === 'GET') {
    const slug = u.searchParams.get('slug') || LOCAL_DEMO_WEDDING_SLUG;
    return respond(buildLocalBundle(slug));
  }

  // 2. Liste des espaces locaux
  if (u.pathname === '/api/workspaces') {
    if (method === 'GET') return respond(tables.workspaces.map((w) => ({ ...w })));
    if (method === 'POST') {
      throw new Error('Création d’un espace persistant réservée au mode Espace personnel (compte vérifié). La démonstration reste locale.');
    }
    if (method === 'PUT') {
      const slug = String(body.slug || '');
      const ws = tables.workspaces.find((w) => w.slug === slug);
      if (!ws) throw new Error('Espace local introuvable.');
      const previousHeadcount = ws.headcount;
      const previousBudgetTotal = ws.budget_total;
      const destinationsSet = new Set<string>();
      const summaries: string[] = [];
      const sourceApp = String(body.source_app || 'Bureau local');
      for (const key of ['name', 'event_date', 'location', 'headcount', 'budget_total'] as const) {
        if (body[key] !== undefined && String(body[key]) !== String(ws[key])) {
          const oldVal = String(ws[key]);
          const newVal = String(body[key]);
          for (const d of FIELD_DESTINATIONS[key] || []) destinationsSet.add(d);
          summaries.push(`${key} : ${oldVal} → ${newVal}`);
          recordEvent(slug, sourceApp, key, oldVal, newVal, FIELD_DESTINATIONS[key] || []);
          (ws as unknown as Record<string, unknown>)[key] = key === 'headcount' || key === 'budget_total' ? Number(body[key]) : body[key];
        }
      }
      if (body.profile && typeof body.profile === 'object') {
        ws.profile = { ...ws.profile, ...(body.profile as object) };
        if(Object.keys(body.profile).some(k=>k!=='music_playlist'))(FIELD_DESTINATIONS.profile || []).forEach((d) => destinationsSet.add(d));
      }
      ws.updated_at = new Date().toISOString();
      if (body.headcount !== undefined) {
        const hc = Math.max(1, Math.round(Number(ws.headcount) || 1));
        const workspaceItems = tables.budget_items.filter((item) => item.workspace_slug === slug);
        const impact = getVariableBudgetImpact(workspaceItems, previousHeadcount, hc);
        ws.headcount = hc;
        // Si seul l’effectif a été transmis, le budget global suit le même
        // delta. Si causalité a transmis les deux, sa valeur est prioritaire.
        if (hc !== previousHeadcount && body.budget_total === undefined) {
          const nextBudget = Math.max(0, Math.round(previousBudgetTotal + impact.delta));
          if (nextBudget !== previousBudgetTotal) {
            ws.budget_total = nextBudget;
            for (const d of FIELD_DESTINATIONS.budget_total) destinationsSet.add(d);
            recordEvent(slug, sourceApp, 'budget_total', String(previousBudgetTotal), String(nextBudget), FIELD_DESTINATIONS.budget_total);
            summaries.push(`Budget global recalculé : ${previousBudgetTotal} → ${nextBudget}`);
          }
        }
        for (const row of impact.rows) {
          const item = workspaceItems.find((candidate) => candidate.id === row.id);
          if (item) {
            item.quantity = hc;
            item.planned = row.after;
          }
        }
        summaries.push('Budget lié à l’effectif recalculé localement avec le moteur partagé');
      }
      const destinations = Array.from(destinationsSet);
      return respond({
        workspace: { ...ws },
        propagation: { count: destinations.length, destinations, summaries, at: ws.updated_at },
      });
    }
  }

  // 3. AIME local
  if (u.pathname === '/api/aime') {
    const slug = String(body.workspace_slug || u.searchParams.get('workspace_slug') || LOCAL_DEMO_WEDDING_SLUG);
    if (method === 'GET') return respond(tables.aime_messages.filter((m) => m.workspace_slug === slug));
    if (method === 'DELETE') {
      tables.aime_messages = tables.aime_messages.filter((m) => m.workspace_slug !== slug);
      return respond({ ok: true });
    }
    if (method === 'POST') {
      const text = String(body.message || '').trim();
      const options = (body.options && typeof body.options === 'object' ? body.options : {}) as Record<string, unknown>;
      const uMsg: AimeMessage & { id: number } = { id: ++idSeq, workspace_slug: slug, role: 'user', content: text, context_label: 'Démonstration locale', actions: [], created_at: new Date().toISOString() };
      tables.aime_messages.push(uMsg);
      if (options.createTask) {
        const ct = options.createTask as { title?: string; due_date?: string };
        tables.tasks.push({ id: ++idSeq, workspace_slug: slug, title: String(ct.title || text).slice(0, 120), due_date: String(ct.due_date || new Date().toISOString().slice(0, 10)), category: 'Organisation', owner: 'Démo locale', status: 'todo', priority: 'medium' });
      }
      const ans = computeLocalAimeReply(slug, text);
      const aMsg: AimeMessage & { id: number } = { id: ++idSeq, workspace_slug: slug, role: 'aime', content: ans.content, context_label: 'Démonstration locale', actions: ans.actions || [], meta: null, created_at: new Date().toISOString() };
      tables.aime_messages.push(aMsg);
      return respond({ messages: [uMsg, aMsg], reply: aMsg });
    }
  }

  // 4. Upload photo 100 % local (Data URL conservée en mémoire de session)
  if (u.pathname === '/api/upload' && method === 'POST') {
    const b64 = String(body.fileBase64 || '');
    const ct = String(body.contentType || 'image/jpeg');
    return respond({ url: b64 ? `data:${ct};base64,${b64}` : '/images/hero-wedding.webp' });
  }

  // 5. CRUD générique des tables locales
  const seg = u.pathname.replace('/api/', '');
  const key = TABLE_ROUTE_TO_KEY[seg];
  if (key) {
    const rows = tables[key] as unknown as Record<string, unknown>[];
    if (method === 'GET') {
      const wsSlug = u.searchParams.get('workspace_slug');
      return respond(rows.filter((r) => !wsSlug || String(r.workspace_slug) === wsSlug));
    }
    if (method === 'POST') {
      const slug = String(body.workspace_slug || LOCAL_DEMO_WEDDING_SLUG);
      const buildRow = (input: Record<string, unknown>) => {
        const clean = { ...input };
        if (seg === 'tasks') clean.title = String(input.title || '').trim() || 'Nouvelle tâche locale';
        if (seg === 'contacts') clean.name = String(input.name || '').trim() || 'Invité fictif';
        if (seg === 'vendors') clean.name = String(input.name || '').trim() || 'Prestataire fictif';
        if (seg === 'budget-items') clean.label = String(input.label || '').trim() || 'Poste local';
        if (seg === 'loan-scenarios') {
          const principal = Math.max(0, Number(input.principal) || 0);
          const durationMonths = Math.min(120, Math.max(3, Math.round(Number(input.duration_months) || 24)));
          const annualRate = Math.max(0, Math.min(30, Number(input.annual_rate) || 0));
          const insuranceMonthly = Math.max(0, Number(input.insurance_monthly) || 0);
          const deferralMonths = Math.min(24, Math.max(0, Math.round(Number(input.deferral_months) || 0)));
          const calc = computeLoan({ principal, annualRate, durationMonths, insuranceMonthly, deferralMonths });
          clean.annual_rate = annualRate;
          clean.duration_months = durationMonths;
          clean.deferral_months = deferralMonths;
          clean.insurance_monthly = insuranceMonthly;
          clean.monthly_payment = calc.monthlyPayment;
          clean.total_interest = calc.totalInterest;
          clean.total_cost = calc.totalCost;
          clean.name = input.name || `Scénario local ${durationMonths} mois`;
        }
        return { ...clean, id: ++idSeq, workspace_slug: slug, created_at: new Date().toISOString() };
      };
      if (Array.isArray(body.items)) {
        const created = (body.items as Record<string, unknown>[]).map((it) => buildRow(it));
        for (const r of created) rows.push(r);
        return respond(created);
      }
      const row = buildRow(body);
      rows.push(row);
      return respond(row);
    }
    if (method === 'PUT') {
      const id = Number(body.id);
      const row = rows.find((r) => Number(r.id) === id);
      if (!row) throw new Error('Élément local introuvable.');
      const prevStatus = row.status;
      for (const [k, v] of Object.entries(body)) {
        if (k !== 'id' && k !== 'workspace_slug') row[k] = v;
      }
      // Même logique que le serveur : réservation prestataire ajuste l’engagé
      if (seg === 'vendors' && prevStatus !== 'booked' && row.status === 'booked') {
        const cat = String(row.budget_category || row.category);
        for (const b of tables.budget_items) {
          if (b.workspace_slug === row.workspace_slug && b.category === cat) b.committed += Number(row.quoted_amount || 0);
        }
      }
      return respond(row);
    }
    if (method === 'DELETE') {
      const id = Number(body.id);
      tables[key] = (tables[key] as unknown as Record<string, unknown>[]).filter((r) => Number(r.id) !== id) as never;
      return respond({ ok: true });
    }
  }

  throw new Error(`Endpoint local inconnu : ${method} ${u.pathname}`);
}
