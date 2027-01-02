// Parcours guidé de la rosace : dès le premier passage, l’assistant demande
// qui est la personne, puis la suit d’une page à l’autre — chaque étape est
// détectée automatiquement (visite du cadran, panneau ouvert, simulation,
// Jour J, question posée) et la suivante est toujours proposée. La personne
// ne peut donc jamais se perdre sans voir où elle en est ni quoi faire ensuite.

export type GuideProfile = 'couple' | 'invite' | 'prestataire' | 'decouverte';

export const GUIDE_PROFILES: { id: GuideProfile; label: string; hint: string }[] = [
  { id: 'couple', label: 'Je prépare un mariage', hint: 'Mon mariage, mes invités, mon budget.' },
  { id: 'invite', label: 'Je suis invité(e)', hint: 'Répondre, retrouver les infos du jour J.' },
  { id: 'prestataire', label: 'Je suis prestataire', hint: 'Mes prestations, mes horaires, mes contrats.' },
  { id: 'decouverte', label: 'Je découvre AIME', hint: 'Juste visiter, comprendre la rosace.' },
];

export function isGuideProfile(value: string | null): value is GuideProfile {
  return value === 'couple' || value === 'invite' || value === 'prestataire' || value === 'decouverte';
}

export interface GuideProgress {
  visitedCadran: boolean;
  toolOpened: boolean;
  guideRan: boolean;
  simulated: boolean;
  dayOpened: boolean;
  questionAsked: boolean;
  finalOpened: boolean;
}

export const EMPTY_GUIDE_PROGRESS: GuideProgress = {
  visitedCadran: false,
  toolOpened: false,
  guideRan: false,
  simulated: false,
  dayOpened: false,
  questionAsked: false,
  finalOpened: false,
};

export type JourneyStepKind = 'profil' | 'cadran' | 'outil' | 'geste' | 'simuler' | 'jour' | 'final' | 'question';

export interface JourneyStep {
  id: string;
  kind: JourneyStepKind;
  title: string;
  text: string;
  href?: string;
  cta?: string;
  appId?: string;
  guideTopic?: string;
  /** Question prête à poser à AIME pour cette étape (envoyée telle quelle, jamais d’envoi automatique ailleurs). */
  prompt?: string;
  /** Fait réel de l’espace qui peut cocher l’étape sans clic : la rosace vérifie les données, pas seulement les gestes. */
  dataKey?: string;
}

const PROFILE_STEP: JourneyStep = {
  id: 'profil',
  kind: 'profil',
  title: 'Dites-moi qui vous êtes',
  text: 'Un tap sur votre situation : je règle le parcours sur vous, pour la suite comme pour les surprises.',
};

const CADRAN_STEP: JourneyStep = {
  id: 'cadran',
  kind: 'cadran',
  title: 'Entrez dans le cadran',
  text: 'Tout se passe ici, autour de la rosace. La petite rosace en bas à droite me ramène à vous à chaque étape : vous ne pouvez pas vous perdre.',
  href: '/cadran',
  cta: 'Ouvrir le cadran',
  prompt: 'Explique-moi le cadran en une phrase',
};

const GESTE_STEP: JourneyStep = {
  id: 'geste',
  kind: 'geste',
  title: 'Suivez le geste guidé',
  text: 'Je montre le geste pas à pas, la rosace se déplace avec vous. C’est votre toucher qui agit — le guide ne modifie rien tout seul.',
  guideTopic: 'explore',
  prompt: 'Comment placer un invité ?',
};

const SIMULER_STEP: JourneyStep = {
  id: 'simuler',
  kind: 'simuler',
  title: 'Essayez Simuler',
  text: 'Un brouillon local et réversible, conservé dans cet onglet : tournez la couronne, voyez les impacts, puis appliquez ou annulez.',
  href: '/cadran?mode=simuler&tool=3',
  cta: 'Essayer Simuler',
  prompt: 'Simule un financement indicatif sur la base du projet',
};

const JOUR_STEP: JourneyStep = {
  id: 'jour',
  kind: 'jour',
  title: 'Voyez le jour J',
  text: 'Les horaires du programme réel remplacent les outils : une phase, un instrument, une table, un invité — toujours le chemin sous les yeux.',
  href: '/cadran?mode=jour',
  cta: 'Ouvrir le jour J',
  prompt: 'Que se passe-t-il pendant le jour J ?',
};

const QUESTION_STEP: JourneyStep = {
  id: 'question',
  kind: 'question',
  title: 'Posez-moi une question',
  text: 'Écrivez-moi ci-dessous, ou dictez avec le micro : je réponds avec vos vraies données, et je vous remets sur le parcours si besoin.',
};

export function finalAppForProfile(profile: GuideProfile): string | null {
  switch (profile) {
    case 'couple': return 'budget';
    case 'invite': return 'website';
    case 'prestataire': return 'contracts';
    case 'decouverte': return null;
  }
}

export function journeyForProfile(profile: GuideProfile): JourneyStep[] {
  const toolStep = (id: string, title: string, text: string, href: string, appId: string, prompt?: string, dataKey?: string): JourneyStep =>
    ({ id, kind: 'outil', title, text, href, cta: 'Y aller', appId, prompt, dataKey });

  switch (profile) {
    case 'couple':
      return [
        PROFILE_STEP,
        CADRAN_STEP,
        toolStep('outil-invites', 'Ouvrez vos invités', 'Un pictogramme ouvre son panneau dans le cadran : groupes, confirmations, relances — sans quitter la rosace.', '/cadran?mode=bureau&tool=1&app=contacts', 'contacts', 'Qui n’a pas répondu ?', 'contacts'),
        GESTE_STEP,
        SIMULER_STEP,
        { id: 'final-budget', kind: 'final', title: 'Ouvrez le budget pour de vrai', text: 'Vos postes, vos engagements, votre marge — toujours dans le même panneau, jamais ailleurs.', href: '/cadran?mode=bureau&tool=3&app=budget', cta: 'Ouvrir le budget', appId: 'budget', prompt: 'Où en est le budget ?', dataKey: 'budgetItems' },
        QUESTION_STEP,
      ];
    case 'invite':
      return [
        PROFILE_STEP,
        CADRAN_STEP,
        toolStep('outil-invitation', 'Retrouvez l’accueil des invités', 'Ici vivent les groupes et la réponse RSVP : sans compte, depuis le lien que vous avez reçu sur votre téléphone.', '/cadran?mode=bureau&tool=1&app=contacts', 'contacts', 'Comment répondre sans compte ?', 'contacts'),
        GESTE_STEP,
        JOUR_STEP,
        { id: 'final-pratique', kind: 'final', title: 'Relisez les informations pratiques', text: 'Message d’accueil, lieu, horaires : la page des invités, dans le cadran, sans chercher ailleurs.', href: '/cadran?mode=bureau&app=website', cta: 'Voir les infos pratiques', appId: 'website', prompt: 'Quelles sont les informations pratiques du mariage ?', dataKey: 'websiteInfo' },
        QUESTION_STEP,
      ];
    case 'prestataire':
      return [
        PROFILE_STEP,
        CADRAN_STEP,
        toolStep('outil-prestations', 'Ouvrez vos prestations', 'Vos fiches et vos réservations, dans le panneau du cadran, avec le brief toujours à jour.', '/cadran?mode=bureau&tool=5&app=vendors', 'vendors', 'Quels prestataires sont réservés ?', 'vendors'),
        GESTE_STEP,
        JOUR_STEP,
        { id: 'final-contrats', kind: 'final', title: 'Relisez vos contrats', text: 'Devis, engagements et documents — dans le même panneau, au même endroit que le reste.', href: '/cadran?mode=bureau&tool=6&app=contracts', cta: 'Ouvrir les contrats', appId: 'contracts', prompt: 'Comment envoyer un brief à jour ?', dataKey: 'vendorsQuoted' },
        QUESTION_STEP,
      ];
    case 'decouverte':
      return [
        PROFILE_STEP,
        CADRAN_STEP,
        toolStep('outil-calendrier', 'Ouvrez le calendrier', 'Les étapes du projet, une par une : touchez un statut pour la faire avancer, le cadran suit.', '/cadran?mode=bureau&tool=0&app=planning', 'planning', 'Quelles sont les prochaines priorités ?', 'tasks'),
        GESTE_STEP,
        SIMULER_STEP,
        JOUR_STEP,
        QUESTION_STEP,
      ];
  }
}

export function isStepDone(step: JourneyStep, progress: GuideProgress, profileSet: boolean, facts?: Record<string, boolean>): boolean {
  if (step.dataKey && facts?.[step.dataKey]) return true;
  switch (step.kind) {
    case 'profil': return profileSet;
    case 'cadran': return progress.visitedCadran;
    case 'outil': return progress.toolOpened;
    case 'geste': return progress.guideRan;
    case 'simuler': return progress.simulated;
    case 'jour': return progress.dayOpened;
    case 'final': return progress.finalOpened;
    case 'question': return progress.questionAsked;
  }
}

/** Index de la prochaine étape à faire, ou -1 quand le parcours est terminé. */
export function currentStepIndex(steps: JourneyStep[], progress: GuideProgress, profileSet: boolean, facts?: Record<string, boolean>): number {
  return steps.findIndex((step) => !isStepDone(step, progress, profileSet, facts));
}

/** Instantané synchronisable du parcours (local + compte connecté, dans les préférences du profil). */
export interface JourneySnapshot {
  profile: GuideProfile | null;
  progress: GuideProgress;
  updatedAt: number;
}

export function parseJourneySnapshot(raw: unknown): JourneySnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!(o.profile === null || isGuideProfile(o.profile as string))) return null;
  const p = (o.progress && typeof o.progress === 'object' ? o.progress : {}) as Record<string, unknown>;
  return {
    profile: o.profile as GuideProfile | null,
    progress: {
      visitedCadran: p.visitedCadran === true,
      toolOpened: p.toolOpened === true,
      guideRan: p.guideRan === true,
      simulated: p.simulated === true,
      dayOpened: p.dayOpened === true,
      questionAsked: p.questionAsked === true,
      finalOpened: p.finalOpened === true,
    },
    updatedAt: typeof o.updatedAt === 'number' && Number.isFinite(o.updatedAt) ? o.updatedAt : 0,
  };
}

/** Le plus récent gagne ; à égalité, le compte connecté fait foi. */
export function mergeJourneySnapshots(local: JourneySnapshot, remote: JourneySnapshot): JourneySnapshot {
  return remote.updatedAt >= local.updatedAt ? remote : local;
}
