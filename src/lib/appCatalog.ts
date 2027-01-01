import type { AppId, WorkspaceMode } from '../types';
import { activeAppLabel, activeFolders } from './universes';

export interface AppMeta {
  id: AppId;
  label: string;
  shortLabel: string;
  description: string;
  gradient: string;
  icon: string;
  badge?: string;
}

export const APP_META: Record<AppId, AppMeta> = {
  overview: {
    id: 'overview',
    label: 'Vue d’ensemble',
    shortLabel: 'Accueil',
    description: 'Tout votre espace en un regard.',
    gradient: '#0071e3',
    icon: 'LayoutGrid',
  },
  budget: {
    id: 'budget',
    label: 'Budget & financement',
    shortLabel: 'Budget',
    description: 'Enveloppes, dépenses et simulation financière indicative.',
    gradient: '#10b981',
    icon: 'Wallet',
  },
  seating: {
    id: 'seating',
    label: 'Plan de table & places',
    shortLabel: 'Tables',
    description: 'Chaque place trouve sa table, sans ressaisie.',
    gradient: '#6366f1',
    icon: 'Armchair',
  },
  planning: {
    id: 'planning',
    label: 'Rétroplanning',
    shortLabel: 'Planning',
    description: 'Les bonnes tâches, au bon moment.',
    gradient: '#f97316',
    icon: 'CalendarCheck2',
  },
  vendors: {
    id: 'vendors',
    label: 'Carnet prestataires',
    shortLabel: 'Prestataires',
    description: 'Devis, réservations et comparatifs.',
    gradient: '#3b82f6',
    icon: 'BriefcaseBusiness',
  },
  briefs: {
    id: 'briefs',
    label: 'Briefs synchronisés',
    shortLabel: 'Briefs',
    description: 'Un brief toujours à jour, prêt à envoyer.',
    gradient: '#9333ea',
    icon: 'Send',
  },
  contracts: {
    id: 'contracts',
    label: 'Contrats & engagements',
    shortLabel: 'Contrats',
    description: 'Les engagements confirmés, réunis.',
    gradient: '#14b8a6',
    icon: 'FileSignature',
  },
  logistics: {
    id: 'logistics',
    label: 'Production & logistique',
    shortLabel: 'Logistique',
    description: 'Accès, flux et déroulé sur site.',
    gradient: '#f59e0b',
    icon: 'Truck',
  },
  contacts: {
    id: 'contacts',
    label: 'Invitations & RSVP',
    shortLabel: 'Invitations',
    description: 'Qui vient ? Les réponses arrivent ici.',
    gradient: '#f43f5e',
    icon: 'Mail',
  },
  website: {
    id: 'website',
    label: 'Site public & RSVP',
    shortLabel: 'Site public',
    description: 'Votre page d’information, toujours juste.',
    gradient: '#0ea5e9',
    icon: 'Globe2',
  },
  album: {
    id: 'album',
    label: 'Album partagé',
    shortLabel: 'Album',
    description: 'Les souvenirs de tous, au même endroit.',
    gradient: '#ec4899',
    icon: 'Images',
  },
  accessibility: {
    id: 'accessibility',
    label: 'Accessibilité & inclusion',
    shortLabel: 'Accessibilité',
    description: 'L’interface s’adapte à chaque personne.',
    gradient: '#2563eb',
    icon: 'Accessibility',
  },
  causality: {
    id: 'causality',
    label: 'Causalité intelligente',
    shortLabel: 'Causalité',
    description: 'Une information saisie une fois, propagée partout.',
    gradient: '#5856d6',
    icon: 'Zap',
  },
  aime: {
    id: 'aime',
    label: 'AIME — Guide intelligent',
    shortLabel: 'AIME',
    description: 'Il voit où vous cliquez. Il vous guide.',
    gradient: '#12283c',
    icon: 'AudioLines',
  },
};

export interface FolderDef {
  id: string;
  label: string;
  color: string;
  apps: AppId[];
}

export const getFolders = (mode: WorkspaceMode): FolderDef[] =>
  activeFolders() ??
  (mode === 'wedding'
    ? [
        {
          id: 'couple',
          label: 'Mariés',
          color: '#ff5a5f',
          apps: ['overview', 'budget', 'planning', 'seating'],
        },
        {
          id: 'vendors',
          label: 'Prestataires',
          color: '#0071e3',
          apps: ['vendors', 'briefs', 'contracts', 'logistics'],
        },
        {
          id: 'guests',
          label: 'Invités',
          color: '#af52de',
          apps: ['contacts', 'website', 'album', 'accessibility'],
        },
      ]
    : [
        {
          id: 'team',
          label: 'Équipe',
          color: '#ff5a5f',
          apps: ['overview', 'budget', 'planning', 'seating'],
        },
        {
          id: 'partners',
          label: 'Partenaires',
          color: '#0071e3',
          apps: ['vendors', 'briefs', 'contracts', 'logistics'],
        },
        {
          id: 'community',
          label: 'Communauté',
          color: '#af52de',
          apps: ['contacts', 'website', 'album', 'accessibility'],
        },
      ]);

export const DESKTOP_TOP_APPS: AppId[] = ['overview', 'budget', 'causality'];

export const DOCK_APPS: AppId[] = ['overview', 'budget', 'contacts', 'vendors', 'planning', 'causality'];

export const ALL_APP_IDS = Object.keys(APP_META) as AppId[];

export function getAppLabel(appId: AppId, mode: WorkspaceMode) {
  const named = activeAppLabel(appId);
  if (named) return named;
  if (mode === 'universal') {
    if (appId === 'seating') return 'Plan d’accueil & places';
    if (appId === 'vendors') return 'Carnet partenaires';
    if (appId === 'contacts') return 'Inscriptions & RSVP';
  }
  return APP_META[appId].label;
}
