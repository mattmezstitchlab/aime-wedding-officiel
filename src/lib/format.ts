export const eur = (value: number, decimals = 0) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0);

export const compactEur = (value: number) =>
  new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value) + ' €';

export const frDate = (iso?: string, opts?: Intl.DateTimeFormatOptions) => {
  if (!iso) return 'Date à définir';
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', opts || { day: 'numeric', month: 'long', year: 'numeric' });
};

export const shortDate = (iso?: string) =>
  frDate(iso, { day: '2-digit', month: 'short' }).replace('.', '');

export const timeAgo = (iso?: string) => {
  if (!iso) return 'à l’instant';
  const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 45) return 'à l’instant';
  if (sec < 3600) return `il y a ${Math.floor(sec / 60)} min`;
  if (sec < 86400) return `il y a ${Math.floor(sec / 3600)} h`;
  return `il y a ${Math.floor(sec / 86400)} j`;
};

export const daysUntil = (iso?: string) => {
  if (!iso) return null;
  const event = new Date(`${iso.slice(0,10)}T12:00:00`);
  const today = new Date(); today.setHours(12,0,0,0);
  return Number.isNaN(event.getTime()) ? null : Math.round((event.getTime() - today.getTime()) / 86400000);
};

export const dateOffset = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

import { computeLoan as sharedComputeLoan, buildAmortization as sharedBuildAmortization } from './financeMath.js';

export interface LoanInput {
  principal: number;
  annualRate: number;
  durationMonths: number;
  insuranceMonthly?: number;
  deferralMonths?: number;
}


export interface AmortizationRow {
  month: number;
  payment: number;
  interest: number;
  principalPaid: number;
  remaining: number;
  insurance: number;
}

export function computeLoan(input: LoanInput) {
  return sharedComputeLoan(input);
}

export function buildAmortization(input: LoanInput): AmortizationRow[] {
  return sharedBuildAmortization(input);
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '\uFEFF' + [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadIcs(opts: { title: string; date: string; location: string; description: string }) {
  const clean = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const day = opts.date.replace(/-/g, '');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AIME//Bureau Intelligent//FR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${Date.now()}@aime.local`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
    `DTSTART;VALUE=DATE:${day}`,
    `SUMMARY:${clean(opts.title)}`,
    `LOCATION:${clean(opts.location)}`,
    `DESCRIPTION:${clean(opts.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'rendez-vous.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const attendanceLabel = (status: string) =>
  status === 'confirmed' ? 'Présent' : status === 'declined' ? 'Absent' : 'En attente';

export const vendorStatusLabel = (status: string) =>
  status === 'booked' ? 'Réservé' : status === 'contacted' ? 'Contacté' : 'Sélectionné';
