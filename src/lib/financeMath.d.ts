export interface LoanCalcInput {
  principal: number;
  annualRate: number;
  durationMonths: number;
  insuranceMonthly?: number;
  deferralMonths?: number;
}
export interface LoanSummary {
  principalInitial: number;
  capitalizedPrincipal: number;
  deferralMonths: number;
  months: number;
  baseMonthly: number;
  monthlyPayment: number;
  firstPaymentPrincipalInterest: number;
  totalInterest: number;
  insuranceTotal: number;
  totalCost: number;
  totalPaid: number;
}
export interface LoanAmortRow {
  month: number;
  payment: number;
  interest: number;
  principalPaid: number;
  remaining: number;
  insurance: number;
}
export function round2(n: number): number;
export function capitalizedPrincipalFor(input: LoanCalcInput): number;
export function computeLoan(input: LoanCalcInput): LoanSummary;
export function buildAmortization(input: LoanCalcInput): LoanAmortRow[];
