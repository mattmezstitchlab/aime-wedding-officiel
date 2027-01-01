// Module pur partagé entre le navigateur et les fonctions serveur (aucun import Node/DOM).
export const PARIS_TZ = 'Europe/Paris';

export const FEATURE_KEYS = ['demo', 'signups', 'weddings', 'invitations', 'contributions', 'releases'];

export const FEATURE_LABELS = {
  demo: 'Démonstration interactive',
  signups: 'Inscriptions et connexion',
  weddings: 'Création de mariages (espaces réels)',
  invitations: 'Invitations et RSVP publics',
  contributions: 'Contributions et signalements',
  releases: 'Publication des nouveautés',
};

export const FEATURE_DESCRIPTIONS = {
  demo: 'Bureau de démonstration isolé (Mariés, Prestataires, Invités et Universel) et cadran.',
  signups: 'Comptes utilisateurs : activé uniquement après vérification réelle déclarée et contrôlée côté serveur.',
  weddings: 'Création d’espaces personnels réels, réservée aux comptes authentifiés quand activée.',
  invitations: 'Liens d’invitation et réponses RSVP en dehors du bac à sable de démonstration.',
  contributions: 'Formulaire public de contribution, suggestion et signalement avec modération.',
  releases: 'Publication d’avancées et de nouveautés dans le journal public.',
};

export const DEFAULT_DATES = {
  openLocal: '2027-01-01T00:00',
  phase2EndLocal: '2027-01-17T23:59',
  chapterLocal: '2027-01-18T13:13',
  timezone: PARIS_TZ,
};

export const DEFAULT_LAUNCH_FEATURES = {
  demo: true,
  signups: false,
  weddings: false,
  invitations: false,
  contributions: true,
  releases: true,
};

// Mode dégradé si la configuration serveur est injoignable : tout ce qui écrit ou authentifie est fermé.
export const SAFE_FALLBACK_FEATURES = {
  demo: true,
  signups: false,
  weddings: false,
  invitations: false,
  contributions: false,
  releases: false,
};

export const CATEGORIES = [
  { value: 'bureau', label: 'Bureau et dossiers' },
  { value: 'cadran', label: 'Cadran et instruments' },
  { value: 'budget', label: 'Budget et simulations' },
  { value: 'accessibilite', label: 'Accessibilité et inclusion' },
  { value: 'idee', label: 'Idée nouvelle' },
  { value: 'anomalie', label: 'Anomalie constatée' },
  { value: 'autre', label: 'Autre sujet' },
];

export const KIND_LABELS = {
  contribution: 'Contribution',
  suggestion: 'Suggestion',
  signalement: 'Signalement',
};

export const MODERATION_LABELS = {
  pending: 'En attente de lecture',
  reviewed: 'Examiné',
  approved: 'Validé (non publié)',
  published: 'Publié après modération',
  rejected: 'Refusé (conservé)',
  archived: 'Archivé (conservé)',
};

export const RELEASE_KIND_LABELS = {
  feature: 'Fonctionnalité disponible',
  improvement: 'Amélioration réalisée',
  'in-development': 'En développement (non disponible)',
  journal: 'Journal public des évolutions',
};

export const RELEASE_STATUS_LABELS = {
  available: 'Disponible',
  shipped: 'Amélioration livrée',
  'in-development': 'En développement',
};

function parisParts(ms) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: PARIS_TZ,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  });
  const out = {};
  for (const p of dtf.formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return out;
}

// Convertit une heure locale « YYYY-MM-DDTHH:mm » de Paris en timestamp UTC (gère CET/CEST).
export function parisLocalToMs(localStr) {
  const m = String(localStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return NaN;
  const targetWallUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0);
  let guess = targetWallUtc;
  for (let i = 0; i < 4; i++) {
    const p = parisParts(guess);
    const represented = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const diff = targetWallUtc - represented;
    guess += diff;
    if (diff === 0) break;
  }
  return guess;
}

export function nextLocalMidnight(localStr) {
  const m = String(localStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '2027-01-18T00:00';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1, 12));
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const da = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${da}T00:00`;
}

export function formatParisDate(value, opts = {}) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS_TZ,
    day: 'numeric', month: 'long', year: 'numeric',
    ...(opts.withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}

export function normalizeLaunchSettings(raw) {
  const row = raw && typeof raw === 'object' ? raw : {};
  return {
    features: { ...DEFAULT_LAUNCH_FEATURES, ...(row.features && typeof row.features === 'object' ? row.features : {}) },
    dates: { ...DEFAULT_DATES, ...(row.dates && typeof row.dates === 'object' ? row.dates : {}) },
    signups_verified: row.signups_verified === true,
    signups_note: typeof row.signups_note === 'string' ? row.signups_note : '',
    phase_override: ['auto', '1', '2', '3'].includes(row.phase_override) ? row.phase_override : 'auto',
    configurationReady: row.configurationReady !== false,
  };
}

export function computeEffectiveFeatures(settings) {
  const s = normalizeLaunchSettings(settings);
  const ready = s.configurationReady;
  return {
    demo: Boolean(s.features.demo),
    signups: Boolean(s.features.signups && s.signups_verified && ready),
    weddings: Boolean(s.features.weddings && ready),
    invitations: Boolean(s.features.invitations && ready),
    contributions: Boolean(s.features.contributions && ready),
    releases: Boolean(s.features.releases),
  };
}

export function computeFeatureStatuses(effective, settingsInput) {
  const s = normalizeLaunchSettings(settingsInput);
  return {
    demo: {
      enabled: effective.demo,
      label: FEATURE_LABELS.demo,
      note: effective.demo ? 'Démonstration isolée ouverte (espaces de démonstration distincts des données réelles).' : 'Démonstration désactivée par la configuration serveur.',
    },
    signups: {
      enabled: effective.signups,
      label: FEATURE_LABELS.signups,
      note: effective.signups
        ? 'Activé avec vérification déclarée en configuration.'
        : (s.signups_note || 'Indisponible : l’inscription et la connexion restent fermées tant que leur fonctionnement réel n’a pas été vérifié en production.'),
    },
    weddings: {
      enabled: effective.weddings,
      label: FEATURE_LABELS.weddings,
      note: effective.weddings ? 'Création activée côté serveur (compte authentifié vérifié exigé à l’écriture).' : 'Indisponible : la création de nouveaux mariages / espaces réels est fermée côté serveur.',
    },
    invitations: {
      enabled: effective.invitations,
      label: FEATURE_LABELS.invitations,
      note: effective.invitations ? 'Invitations publiques activées côté serveur.' : 'Désactivé : les réponses RSVP hors démonstration sont bloquées côté serveur.',
    },
    contributions: {
      enabled: effective.contributions,
      label: FEATURE_LABELS.contributions,
      note: effective.contributions ? 'Ouvert : modération obligatoire avant toute publication ; signalements toujours privés.' : 'Fermé temporairement par la configuration serveur.',
    },
    releases: {
      enabled: effective.releases,
      label: FEATURE_LABELS.releases,
      note: effective.releases ? 'Publication de nouveautés autorisée après action administrateur.' : 'Publication de nouveautés désactivée (les entrées déjà publiées restent visibles).',
    },
  };
}

export function computeLaunchState(settingsInput, nowMs = Date.now()) {
  const s = normalizeLaunchSettings(settingsInput);
  const effective = computeEffectiveFeatures(s);

  const openMs = parisLocalToMs(s.dates.openLocal);
  const phase2DayEndLocal = nextLocalMidnight(s.dates.phase2EndLocal); // 18 janvier 00:00 : fin du 17 janvier 23:59 inclus
  const phase2DayEndMs = parisLocalToMs(phase2DayEndLocal);
  const chapterMs = parisLocalToMs(s.dates.chapterLocal);

  const timePeriod = nowMs < openMs
    ? 'prelaunch'
    : nowMs < phase2DayEndMs
    ? 'experiment'
    : nowMs < chapterMs
    ? 'phase3'
    : 'chapter';

  const override = s.phase_override;
  const previewMode = override !== 'auto';

  // Phase 2 ajoute « Construisons la suite ensemble » du 1er au 17 janvier 23h59 (heure de Paris).
  const phase2WindowOpen = override === '2'
    ? true
    : override === '1' || override === '3'
    ? false
    : nowMs >= openMs && nowMs < phase2DayEndMs;

  // Après la fenêtre Phase 2, les contenus publiés restent consultables (archives), jamais supprimés.
  const phase2ArchiveMode = !phase2WindowOpen && timePeriod !== 'prelaunch' && !previewMode;
  const phase3CountdownHighlight = override === '3' || (!previewMode && timePeriod === 'phase3');
  const chapterReached = !previewMode && nowMs >= chapterMs;

  const phaseLabel = previewMode
    ? `Aperçu administrateur · ${override === '1' ? 'Phase 1' : override === '2' ? 'Phase 2' : 'Phase 3'}`
    : {
        prelaunch: 'Avant ouverture · ouverture le 1er janvier 2027 à 00h00 (heure de Paris)',
        experiment: phase2WindowOpen
          ? 'Expérimentation publique · 1er au 17 janvier 2027 (heure de Paris)'
          : 'Expérimentation publique',
        phase3: 'Phase 3 · compte à rebours vers le 18 janvier 2027 à 13h13 (heure de Paris)',
        chapter: 'Le chapitre du 18 janvier 2027 à 13h13 est ouvert',
      }[timePeriod];

  const milestonesIso = {
    open: new Date(openMs).toISOString(),
    phase2Start: new Date(openMs).toISOString(),
    phase2EndExclusive: new Date(phase2DayEndMs).toISOString(),
    chapter: new Date(chapterMs).toISOString(),
  };

  return {
    serverTime: new Date(nowMs).toISOString(),
    timezone: PARIS_TZ,
    configurationReady: s.configurationReady,
    rawFeatures: { ...s.features },
    features: effective,
    signupsVerified: s.signups_verified,
    signupsNote: s.signups_note,
    phaseOverride: override,
    previewMode,
    timePeriod,
    phaseLabel,
    phase1Active: true,
    phase2WindowOpen,
    phase2ArchiveMode,
    phase3CountdownHighlight,
    chapterReached,
    dates: { ...s.dates, phase2DayEndLocal },
    milestonesIso,
    milestoneMs: { open: openMs, phase2EndExclusive: phase2DayEndMs, chapter: chapterMs },
    featureStatuses: computeFeatureStatuses(effective, s),
  };
}
