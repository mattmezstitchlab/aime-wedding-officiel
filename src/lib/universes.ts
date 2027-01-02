import type { AppId, WorkspaceMode } from '../types';
import type { Universe as CollectiveKey } from './collective';

/** Quatre contextes, un moteur. Les rôles décrivent une place, jamais un droit. */
export const UNIVERSE_IDS = ['mariage', 'famille', 'association', 'entreprise'] as const;
export type UniverseId = (typeof UNIVERSE_IDS)[number];

export interface UniverseFunction {
  name: string;
  detail: string;
  /** operationnel = existe dans le bureau authentifié. demonstration = essai local, sans écriture. */
  status: 'operationnel' | 'demonstration';
}

export interface UniverseDef {
  id: UniverseId;
  href: string;
  label: string;
  verb: string;
  promise: string;
  title: string;
  intro: string;
  image: string;
  focus: string;
  imageAlt: string;
  collective: CollectiveKey;
  mode: WorkspaceMode;
  roles: string[];
  functions: UniverseFunction[];
  /** Indicateurs montrés dans la démonstration. Ce qui n’est pas calculé est dit comme tel. */
  indicators: string[];
  budgetNote: string;
  defaults: { headcount: string; budget: string; name: string; location: string; subtitle: string };
  folders: { id: string; label: string; color: string; apps: AppId[] }[];
  /** Libellés des 12 instruments du cadran, dans l’ordre horaire existant. */
  instruments: string[];
  apps: Partial<Record<AppId, string>>;
}

const SHARED_DEMO: UniverseFunction[] = [
  { name: 'Exemple interactif de cette page', detail: 'Curseurs et relais de rôles, uniquement dans le navigateur.', status: 'demonstration' },
  { name: 'Simulation de financement', detail: 'Mensualité indicative, sans offre de crédit ni transmission à un prêteur.', status: 'demonstration' },
];

export const UNIVERS: UniverseDef[] = [
  {
    id: 'mariage',
    href: '/mariage',
    label: 'Mariage',
    verb: 'Célébrer',
    promise: 'Mariés, témoins, invités et prestataires autour d’un même jour.',
    title: 'Célébrer, sans rien ressaisir.',
    intro: 'Un mariage réunit des personnes, un budget, des invitations et un jour J. AIME® relie ces informations dans un seul espace.',
    image: '/images/hero-wedding.webp',
    focus: '52% 28%',
    imageAlt: 'Mariés réunis avec leurs proches lors d’une réception en extérieur',
    collective: 'wedding',
    mode: 'wedding',
    roles: ['Mariés', 'Témoins', 'Invités', 'Prestataires', 'Coordination'],
    functions: [
      { name: 'Invitations et RSVP', detail: 'Liste des invités, réponses, régime alimentaire et accessibilité.', status: 'operationnel' },
      { name: 'Budget du mariage', detail: 'Postes, quantités liées à l’effectif et solde de l’enveloppe.', status: 'operationnel' },
      { name: 'Placement', detail: 'Tables et places dans le bureau, à partir des invités saisis.', status: 'operationnel' },
      { name: 'Jour J et rétroplanning', detail: 'Tâches, prestataires et programme du cadran.', status: 'operationnel' },
      { name: 'Souvenirs', detail: 'Album partagé de l’espace, distinct des photos d’illustration du site.', status: 'operationnel' },
      ...SHARED_DEMO,
    ],
    indicators: ['Coût par invité', 'Frais fixes', 'Solde de l’enveloppe', 'Tables à prévoir'],
    budgetNote: 'Le budget d’un mariage suit l’effectif, le repas et les prestataires.',
    defaults: { headcount: '120', budget: '28000', name: 'Alice & Sami', location: 'Ville ou domaine', subtitle: 'Notre mariage' },
    folders: [
      { id: 'couple', label: 'Mariés', color: '#ff5a5f', apps: ['overview', 'budget', 'planning', 'seating'] },
      { id: 'vendors', label: 'Prestataires', color: '#0071e3', apps: ['vendors', 'briefs', 'contracts', 'logistics'] },
      { id: 'guests', label: 'Invités', color: '#af52de', apps: ['contacts', 'website', 'album', 'accessibility'] },
    ],
    instruments: ['Calendrier', 'Invités', 'Tables', 'Budget', 'Cagnotte', 'Prestataires', 'Contrats', 'Logistique', 'Musique', 'Messages', 'Souvenirs', 'Sécurité'],
    apps: {},
  },
  {
    id: 'famille',
    href: '/famille',
    label: 'Famille',
    verb: 'Transmettre',
    promise: 'Générations, liens, archives et entraide dans une même mémoire.',
    title: 'Transmettre, d’une génération à l’autre.',
    intro: 'Une famille n’a pas besoin d’un statut pour se retrouver, garder des photos et répartir l’entraide. L’espace porte les membres, les réunions et les archives.',
    image: '/images/intergenerational.webp',
    focus: '58% 30%',
    imageAlt: 'Une grand-mère et sa petite-fille regardent ensemble un téléphone',
    collective: 'family',
    mode: 'universal',
    roles: ['Membres', 'Aînés', 'Parents', 'Enfants', 'Coordination'],
    functions: [
      { name: 'Membres et présences', detail: 'Le carnet de participants du moteur commun, nommé pour la famille.', status: 'operationnel' },
      { name: 'Réunions', detail: 'Rétroplanning des rendez-vous et des fêtes.', status: 'operationnel' },
      { name: 'Archives photographiques', detail: 'Album de l’espace. Ce n’est pas encore un arbre généalogique.', status: 'operationnel' },
      { name: 'Budget familial', detail: 'Dépenses partagées. L’entraide en temps n’est pas convertie en argent.', status: 'operationnel' },
      { name: 'Liens et générations', detail: 'Les groupes du bureau servent de premier rangement. La parenté détaillée reste à venir.', status: 'demonstration' },
      ...SHARED_DEMO,
    ],
    indicators: ['Coût par personne', 'Frais fixes de la réunion', 'Reste de la cagnotte', 'Groupes à constituer'],
    budgetNote: 'Le budget familial compte les dépenses d’une réunion, pas un patrimoine ni des droits de succession.',
    defaults: { headcount: '16', budget: '600', name: 'Maison des Martin', location: 'Ville', subtitle: 'Notre famille' },
    folders: [
      { id: 'family', label: 'Famille', color: '#ff5a5f', apps: ['overview', 'budget', 'planning', 'seating'] },
      { id: 'kin', label: 'Proches', color: '#0071e3', apps: ['vendors', 'briefs', 'contracts', 'logistics'] },
      { id: 'memory', label: 'Mémoire', color: '#af52de', apps: ['contacts', 'website', 'album', 'accessibility'] },
    ],
    instruments: ['Réunions', 'Membres', 'Générations', 'Budget familial', 'Entraide', 'Proches', 'Engagements', 'Organisation', 'Récits', 'Messages', 'Archives', 'Repères'],
    apps: {
      seating: 'Générations et groupes',
      contacts: 'Membres et présences',
      vendors: 'Proches et intervenants',
      album: 'Archives et photographies',
      budget: 'Budget familial',
      planning: 'Réunions',
    },
  },
  {
    id: 'association',
    href: '/association',
    label: 'Association',
    verb: 'Agir',
    promise: 'Bureau, bénévoles, adhésions et projets, sans faux statut juridique.',
    title: 'Agir ensemble, avec des rôles clairs.',
    intro: 'Président, trésorier, secrétaire, membres et bénévoles peuvent partager un espace. Remplir ces rôles dans AIME® ne crée pas une association loi 1901.',
    image: '/images/universal-team.webp',
    focus: '50% 22%',
    imageAlt: 'Un groupe de personnes échange autour d’une tablette pendant un atelier',
    collective: 'association',
    mode: 'universal',
    roles: ['Président', 'Trésorier', 'Secrétaire', 'Membres', 'Bénévoles'],
    functions: [
      { name: 'Membres et bénévoles', detail: 'Participants de l’espace, avec une place choisie. Cette place n’est pas un mandat électif.', status: 'operationnel' },
      { name: 'Trésorerie', detail: 'Dépenses du projet. Les adhésions ne sont pas encore un journal de recettes séparé.', status: 'operationnel' },
      { name: 'Projets et événements', detail: 'Tâches, date clé et partenaires.', status: 'operationnel' },
      { name: 'Gouvernance', detail: 'Le récit et l’exemple de cette page. Aucun procès-verbal n’est généré.', status: 'demonstration' },
      ...SHARED_DEMO,
    ],
    indicators: ['Coût par participant', 'Frais fixes', 'Marge ou écart', 'Groupes de bénévoles'],
    budgetNote: 'La trésorerie associative affichée ici suit les dépenses. Elle ne calcule ni une subvention, ni un reçu fiscal.',
    defaults: { headcount: '40', budget: '1500', name: 'Atelier des générations', location: 'Salle ou ville', subtitle: 'Notre association' },
    folders: [
      { id: 'board', label: 'Bureau', color: '#ff5a5f', apps: ['overview', 'budget', 'planning', 'seating'] },
      { id: 'partners', label: 'Partenaires', color: '#0071e3', apps: ['vendors', 'briefs', 'contracts', 'logistics'] },
      { id: 'members', label: 'Membres', color: '#af52de', apps: ['contacts', 'website', 'album', 'accessibility'] },
    ],
    instruments: ['Événements', 'Membres', 'Groupes', 'Trésorerie', 'Adhésions', 'Partenaires', 'Mandats', 'Logistique', 'Ateliers', 'Messages', 'Mémoire', 'Gouvernance'],
    apps: {
      seating: 'Groupes et ateliers',
      contacts: 'Membres et présences',
      vendors: 'Partenaires',
      album: 'Mémoire associative',
      budget: 'Trésorerie',
      planning: 'Projets et événements',
    },
  },
  {
    id: 'entreprise',
    href: '/entreprise',
    label: 'Entreprise',
    verb: 'Collaborer',
    promise: 'Équipes, responsabilités, budgets et décisions au même endroit.',
    title: 'Collaborer, sans disperser les décisions.',
    intro: 'Direction, collaborateurs et équipes partagent projets, ressources et indicateurs. AIME® ne remplace ni un logiciel de paie, ni un registre légal.',
    image: '/images/os-wallpaper.jpg',
    focus: '50% 40%',
    imageAlt: 'Bureau lumineux, image du cadran partagé AIME®',
    collective: 'business',
    mode: 'universal',
    roles: ['Direction', 'Collaborateurs', 'Responsable d’équipe', 'Invités', 'Coordination'],
    functions: [
      { name: 'Équipes', detail: 'Groupes du moteur commun, nommés comme des équipes.', status: 'operationnel' },
      { name: 'Budgets', detail: 'Enveloppes de dépenses du projet. Pas un compte de résultat.', status: 'operationnel' },
      { name: 'Réunions et responsabilités', detail: 'Tâches affectées et date de suivi.', status: 'operationnel' },
      { name: 'Indicateurs de pilotage', detail: 'L’exemple de cette page recalcule un coût. Il n’affiche pas de chiffre d’affaires réel.', status: 'demonstration' },
      ...SHARED_DEMO,
    ],
    indicators: ['Coût par personne', 'Frais fixes', 'Reste à engager', 'Équipes à constituer'],
    budgetNote: 'Le budget d’entreprise suit une enveloppe de projet. Il n’est pas un bilan, ni une paie.',
    defaults: { headcount: '60', budget: '5000', name: 'Équipe Orion', location: 'Site ou ville', subtitle: 'Notre projet' },
    folders: [
      { id: 'lead', label: 'Direction', color: '#ff5a5f', apps: ['overview', 'budget', 'planning', 'seating'] },
      { id: 'partners', label: 'Partenaires', color: '#0071e3', apps: ['vendors', 'briefs', 'contracts', 'logistics'] },
      { id: 'teams', label: 'Équipes', color: '#af52de', apps: ['contacts', 'website', 'album', 'accessibility'] },
    ],
    instruments: ['Agenda', 'Collaborateurs', 'Équipes', 'Budgets', 'Ressources', 'Partenaires', 'Engagements', 'Opérations', 'Séquences', 'Messages', 'Décisions', 'Indicateurs'],
    apps: {
      seating: 'Équipes',
      contacts: 'Collaborateurs',
      vendors: 'Partenaires',
      album: 'Décisions et archives',
      budget: 'Budgets',
      planning: 'Réunions et projets',
    },
  },
];

/**
 * Vitrine publique actuelle : le mariage seul (décision propriétaire, 2027-01-02).
 * Les définitions des autres univers restent dans UNIVERS et leurs routes
 * continuent de répondre (liens existants, espaces déjà créés) ; seuls la
 * navigation, les portes, la recherche et la création d’espace suivent cette
 * liste. Rouvrir un univers = l’ajouter ici.
 */
export const VITRINE_UNIVERSES: UniverseId[] = ['mariage'];
export const VITRINE_DEFS: UniverseDef[] = UNIVERS.filter((item) => VITRINE_UNIVERSES.includes(item.id));

export const isUniverseId = (value: unknown): value is UniverseId =>
  typeof value === 'string' && (UNIVERSE_IDS as readonly string[]).includes(value);

export const universeById = (id: UniverseId) => UNIVERS.find((item) => item.id === id)!;

export const universeFromPath = (pathname: string): UniverseId | null => {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  return UNIVERS.find((item) => item.href === path)?.id ?? null;
};

/** Pages transversales : accessibles, hors de la navigation principale. */
export const TRANSVERSAL = [
  { label: 'Architecture', href: '/architecture', desc: 'Une architecture, quatre contextes' },
  { label: 'Intelligence', href: '/causalite', desc: 'La causalité, moteur commun' },
  { label: 'Mémoire', href: '/memoire', desc: 'Archives et transmission' },
  { label: 'Participer', href: '/participer', desc: 'Dire ce qui manque' },
  { label: 'Accessibilité', href: '/accessibilite', desc: 'Confort de lecture' },
  { label: 'Budget', href: '/budget', desc: 'Financement indicatif' },
  { label: 'Ensemble', href: '/ensemble', desc: 'Récit commun, pas une cinquième porte' },
] as const;

let activeUniverse: UniverseId | null = null;

export function setActiveUniverse(id: UniverseId | null) {
  activeUniverse = id && isUniverseId(id) ? id : null;
}

export function getActiveUniverse() {
  return activeUniverse;
}

export function activeInstrumentLabel(index: number): string | null {
  if (!activeUniverse) return null;
  return universeById(activeUniverse).instruments[index] ?? null;
}

export function activeAppLabel(appId: AppId): string | null {
  if (!activeUniverse) return null;
  return universeById(activeUniverse).apps[appId] ?? null;
}

export function activeFolders() {
  if (!activeUniverse) return null;
  return universeById(activeUniverse).folders;
}

export const PUBLIC_UNIVERSE_ROUTES = [
  ...UNIVERS.map((item) => item.href),
  '/architecture',
  '/memoire',
  '/intelligence',
];
