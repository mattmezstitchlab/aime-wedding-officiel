import { eventFunding } from './projectFinance.js';

export const examples = {
  wedding: {
    name: 'Mariage', verb: 'Célébrer', title: 'Un dîner sous les arbres',
    people: 120, budget: 28000, fixed: 13600, unit: 100, group: 8,
    roles: ['Mariés', 'Organisation', 'Traiteur', 'Témoins'],
    plan: 'Choisir le menu et arrêter la liste des invités.',
    groupName: 'table', supplies: 'repas', memory: 'Transmettre le plan de table et les horaires du dîner.',
  },
  family: {
    name: 'Famille', verb: 'Transmettre', title: 'Un dimanche pour raconter nos histoires',
    people: 16, budget: 600, fixed: 160, unit: 20, group: 4,
    roles: ['Coordination', 'Cagnotte', 'Accueil', 'Mémoire'],
    plan: 'Réunir les générations et choisir les photos à raconter.',
    groupName: 'groupe', supplies: 'carnets', memory: 'Demander à chacun quels récits et photos il souhaite partager.',
  },
  association: {
    name: 'Association', verb: 'Agir', title: 'Un atelier de musique entre générations',
    people: 40, budget: 1500, fixed: 600, unit: 15, group: 10,
    roles: ['Présidence', 'Trésorerie', 'Bénévoles', 'Secrétariat'],
    plan: 'Réunir les membres pour décider du nombre de places à ouvrir.',
    groupName: 'groupe', supplies: 'kits de percussion', memory: 'Consigner la décision et transmettre la fiche d’accueil aux bénévoles.',
  },
  business: {
    name: 'Entreprise', verb: 'Collaborer', title: 'Une journée pour croiser nos métiers',
    people: 60, budget: 5000, fixed: 1600, unit: 50, group: 6,
    roles: ['Direction', 'Finances', 'Logistique', 'Équipe'],
    plan: 'Rapprocher les métiers et convenir du format de la journée.',
    groupName: 'équipe', supplies: 'déjeuners', memory: 'Rassembler les propositions et fixer une date de suivi.',
  },
} as const;

export type Universe = keyof typeof examples;
export const euros = (n: number) => n.toLocaleString('fr-FR') + ' €';

export function projectImpact(key: Universe, people: number, unit: number) {
  const p = examples[key];
  const { estimate } = eventFunding({
    base: p.fixed + p.people * unit, baselineGuests: p.people, guests: people,
    guestCost: unit, reserve: 0, paid: 0, funds: p.budget,
  });
  const balance = p.budget - estimate;
  const capacity = Math.floor((p.budget - p.fixed) / unit);
  const groups = Math.ceil(people / p.group);
  const status = balance < 0 ? 'À financer' : balance === 0 ? 'À l’équilibre' : 'Disponible';
  const actions = [
    p.plan + (balance < 0 ? ' Réexaminer le budget avant de confirmer.' : ' Vérifier la capacité du lieu.'),
    balance < 0
      ? `Il manque ${euros(-balance)}. À ce tarif, l’enveloppe couvre ${capacity} personnes. Revoir le devis ou l’effectif.`
      : `Prévoir ${euros(p.fixed)} de frais fixes et ${euros(people * unit)} de frais variables. Il reste ${euros(balance)}.`,
    `Préparer ${people} ${p.supplies}. Prévoir ${groups} ${p.groupName}${groups > 1 ? 's' : ''} de ${p.group} personnes maximum.`,
    p.memory + (balance < 0 ? ' Mentionner que le financement reste à confirmer.' : ''),
  ];
  return { estimate, balance, status, actions };
}
