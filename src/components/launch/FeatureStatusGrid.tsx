import React from 'react';
import { FEATURE_KEYS } from '../../lib/launchShared.js';
import { useLaunch } from '../../contexts/LaunchContext';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export function FeatureStatusGrid() {
  const { launch, error } = useLaunch();
  return (
    <div>
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900" role="status">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>Configuration réseau non rechargée ({error}). Par précaution, les écritures publiques et les comptes restent fermés.</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="feature-status-grid">
        {FEATURE_KEYS.map((key) => {
          const st = launch.featureStatuses[key];
          return (
            <div key={key} className="rounded-[22px] border border-black/[0.06] bg-white p-4 text-left shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13.5px] font-semibold text-[#1d1d1f]">{st.label}</p>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    st.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-[#f5f5f7] text-[#6e6e73]'
                  }`}
                >
                  {st.enabled ? <CheckCircle2 size={12} /> : null}
                  {st.enabled ? 'Activé' : 'Désactivé'}
                </span>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#6e6e73]">{st.note}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
