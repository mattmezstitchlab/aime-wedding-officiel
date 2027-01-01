export interface CockpitConfig {
  hero: { title: string; subtitle: string; countdown: boolean; target: string; cta: string; href: string; ended: string };
  finance: { annualRate: number; duration: number; insurance: number; guestCost: number; reserve: number };
  website: { welcome_message: string; program_note: string; access_notes: string };
  accessibility: { fontScale: number; highContrast: boolean; reduceMotion: boolean; voiceGuide: boolean; simplified: boolean; largeTargets: boolean };
  design: { accent: string; radius: number };
  sections: { ensemble: boolean; causality: boolean; budget: boolean; inclusion: boolean; participation: boolean };
}
export const DEFAULT_COCKPIT: CockpitConfig;
export const ACCENTS: string[];
export function normalizeCockpit(value: unknown): CockpitConfig;
export function eventFunding(input: {base:number; baselineGuests:number; guests:number; guestCost:number; reserve:number; paid:number; funds:number}): {estimate:number;contingency:number;remaining:number;loan:number};
