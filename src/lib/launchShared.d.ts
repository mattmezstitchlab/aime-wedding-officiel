export const PARIS_TZ: string;
export type FeatureKey = 'demo' | 'signups' | 'weddings' | 'invitations' | 'contributions' | 'releases';
export type LaunchFeatures = Record<FeatureKey, boolean>;
export type PhaseOverride = 'auto' | '1' | '2' | '3';
export type TimePeriod = 'prelaunch' | 'experiment' | 'phase3' | 'chapter';

export interface LaunchDates {
  openLocal: string;
  phase2EndLocal: string;
  chapterLocal: string;
  timezone: string;
}

export interface LaunchSettings {
  features: Partial<LaunchFeatures>;
  dates: Partial<LaunchDates>;
  signups_verified?: boolean;
  signups_note?: string;
  phase_override?: PhaseOverride;
  configurationReady?: boolean;
}

export interface FeatureStatusItem {
  enabled: boolean;
  label: string;
  note: string;
}

export interface LaunchState {
  serverTime: string;
  timezone: string;
  configurationReady: boolean;
  rawFeatures: LaunchFeatures;
  features: LaunchFeatures;
  signupsVerified: boolean;
  signupsNote: string;
  phaseOverride: PhaseOverride;
  previewMode: boolean;
  timePeriod: TimePeriod;
  phaseLabel: string;
  phase1Active: boolean;
  phase2WindowOpen: boolean;
  phase2ArchiveMode: boolean;
  phase3CountdownHighlight: boolean;
  chapterReached: boolean;
  dates: LaunchDates & { phase2DayEndLocal: string };
  milestonesIso: { open: string; phase2Start: string; phase2EndExclusive: string; chapter: string };
  milestoneMs: { open: number; phase2EndExclusive: number; chapter: number };
  featureStatuses: Record<FeatureKey, FeatureStatusItem>;
}

export interface PublicSuggestion {
  id: number;
  kind: string;
  category: string;
  title: string;
  public_summary: string;
  author_label: string;
  created_at: string;
  moderated_at?: string | null;
}

export interface PublicRelease {
  id: number;
  version: string;
  title: string;
  summary: string;
  kind: string;
  status: string;
  published_at?: string | null;
  sort_order?: number;
}

export interface PublicLaunchSnapshot extends LaunchState {
  ok: boolean;
  community: {
    totalContributions: number;
    suggestions: PublicSuggestion[];
  };
  releases: PublicRelease[];
}

export const FEATURE_KEYS: FeatureKey[];
export const FEATURE_LABELS: Record<FeatureKey, string>;
export const FEATURE_DESCRIPTIONS: Record<FeatureKey, string>;
export const DEFAULT_DATES: LaunchDates;
export const DEFAULT_LAUNCH_FEATURES: LaunchFeatures;
export const SAFE_FALLBACK_FEATURES: LaunchFeatures;
export const CATEGORIES: { value: string; label: string }[];
export const KIND_LABELS: Record<string, string>;
export const MODERATION_LABELS: Record<string, string>;
export const RELEASE_KIND_LABELS: Record<string, string>;
export const RELEASE_STATUS_LABELS: Record<string, string>;

export function parisLocalToMs(localStr: string): number;
export function nextLocalMidnight(localStr: string): string;
export function formatParisDate(value: string | number | Date, opts?: { withTime?: boolean }): string;
export function normalizeLaunchSettings(raw: unknown): Required<LaunchSettings>;
export function computeEffectiveFeatures(settings: LaunchSettings): LaunchFeatures;
export function computeFeatureStatuses(effective: LaunchFeatures, settings: LaunchSettings): Record<FeatureKey, FeatureStatusItem>;
export function computeLaunchState(settings: LaunchSettings | unknown, nowMs?: number): LaunchState;
