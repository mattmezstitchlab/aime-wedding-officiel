import React from 'react';

interface CountdownCardProps {
  targetMs: number;
  title: string;
  subtitle?: string;
  reachedText?: string;
  highlight?: boolean;
  now: number;
  compact?: boolean;
}

export function CountdownCard({ targetMs, title, subtitle, reachedText, highlight = false, now, compact = false }: CountdownCardProps) {
  const diff = Math.max(0, targetMs - now);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const reached = diff <= 0;

  const units = [
    { value: days, label: 'jours' },
    { value: hours, label: 'heures' },
    { value: minutes, label: 'minutes' },
    { value: seconds, label: 'secondes' },
  ];

  return (
    <div
      className={`mx-auto rounded-[28px] border text-center transition-colors ${compact ? 'max-w-3xl p-4 sm:p-5' : 'max-w-4xl p-6 sm:p-8'} ${
        highlight
          ? 'border-[#0071e3]/35 bg-white shadow-[0_16px_40px_rgba(0,113,227,0.08)] ring-1 ring-[#0071e3]/15'
          : 'border-black/[0.06] bg-white shadow-[0_10px_30px_rgba(0,0,0,0.04)]'
      }`}
      data-testid="countdown-card"
      role="timer"
      aria-label={title}
    >
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#0071e3]">{title}</p>
      {subtitle && <p className="mt-1 text-[13px] text-[#6e6e73]">{subtitle}</p>}

      {reached ? (
        <p className="sf-title mt-4 text-[24px] text-[#1d1d1f] sm:text-[30px]">{reachedText || 'Le moment est arrivé.'}</p>
      ) : (
        <div className={`mt-4 grid grid-cols-4 ${compact ? 'gap-2' : 'gap-3 sm:gap-4'}`}>
          {units.map((u) => (
            <div key={u.label} className="rounded-2xl bg-[#f5f5f7] px-2 py-3">
              <p className={`sf-headline tabular-nums text-[#1d1d1f] ${compact ? 'text-[24px] sm:text-[32px]' : 'text-[30px] sm:text-[46px]'}`}>
                {String(u.value).padStart(2, '0')}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#6e6e73] sm:text-[12px]">{u.label}</p>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-[11px] text-[#6e6e73]">Fuseau horaire : heure de Paris (Europe/Paris) · mise à jour en direct</p>
    </div>
  );
}
