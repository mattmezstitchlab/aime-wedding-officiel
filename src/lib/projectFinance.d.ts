import type { BudgetItem } from '../types';

export interface VariableBudgetRow {
  id: number;
  label: string;
  category: string;
  unitCost: number;
  before: number;
  after: number;
  baseline: number;
  delta: number;
}

export interface VariableBudgetImpact {
  fromHeadcount: number;
  toHeadcount: number;
  rows: VariableBudgetRow[];
  plannedBefore: number;
  plannedAfter: number;
  delta: number;
  variableCostPerGuest: number | null;
}

export interface FundingTotals {
  estimate: number;
  contingency: number;
  remaining: number;
  loan: number;
}

export interface ProjectFundingInput {
  budgetTotal: number;
  headcount: number;
  targetHeadcount: number;
  budgetItems?: BudgetItem[];
  paid?: number;
  funds?: number;
  reserveRate?: number;
}

export interface ProjectFundingResult extends VariableBudgetImpact, FundingTotals {
  paid: number;
  funds: number;
  reserveRate: number;
}

export function getVariableBudgetImpact(budgetItems: BudgetItem[], fromHeadcount: number, toHeadcount: number): VariableBudgetImpact;
export function fundingTotals(input: { estimate: number; reserveRate?: number; paid?: number; funds?: number }): FundingTotals;
export function calculateProjectFunding(input: ProjectFundingInput): ProjectFundingResult;
export function eventFunding(input: { base: number; baselineGuests: number; guests: number; guestCost: number; reserve: number; paid: number; funds: number }): FundingTotals;
