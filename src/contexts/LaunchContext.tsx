import { DEFAULT_COCKPIT, normalizeCockpit } from '../lib/cockpitConfig.js';
import type { CockpitConfig } from '../lib/cockpitConfig.js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from './WorkspaceContext';
import { computeLaunchState, SAFE_FALLBACK_FEATURES } from '../lib/launchShared.js';
import type { PublicLaunchSnapshot } from '../lib/launchShared.js';

interface LaunchContextValue {
  cockpit: CockpitConfig;
  launch: PublicLaunchSnapshot;
  loading: boolean;
  error: string | null;
  counterReal: boolean;
  now: number;
  refreshLaunch: () => Promise<void>;
}

function makeFallbackSnapshot(): PublicLaunchSnapshot {
  const st = computeLaunchState({
    features: SAFE_FALLBACK_FEATURES,
    signups_verified: false,
    phase_override: 'auto',
    configurationReady: false,
  }, Date.now());
  return {
    ok: false,
    ...st,
    community: { totalContributions: 0, suggestions: [] },
    releases: [],
  };
}

const LaunchContext = createContext<LaunchContextValue | null>(null);

export function LaunchProvider({ children }: { children: React.ReactNode }) {
  const [launch, setLaunch] = useState<PublicLaunchSnapshot>(() => makeFallbackSnapshot());
  const [cockpit, setCockpit] = useState(DEFAULT_COCKPIT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [counterReal, setCounterReal] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const lastFetchMsRef = useRef(0);
  const fetchingRef = useRef(false);

  const refreshLaunch = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const data = (await apiFetch(`/api/launch?_ts=${Date.now()}`, undefined, { retries: 1 })) as unknown as PublicLaunchSnapshot;
      if (data && typeof data === 'object' && data.features && data.phaseLabel !== undefined && data.community) {
        setLaunch({ ...data, ok: true });
        setCockpit(normalizeCockpit((data as unknown as { cockpit?: unknown }).cockpit));
        setCounterReal(Number.isFinite(Number(data.community.totalContributions)));
        setError(null);
      } else {
        throw new Error('Réponse de configuration invalide.');
      }
      lastFetchMsRef.current = Date.now();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Configuration de lancement non chargée.');
      setCounterReal(false);
      setLaunch((prev) => (prev.ok ? prev : makeFallbackSnapshot()));
      lastFetchMsRef.current = Date.now();
    } finally {
      fetchingRef.current = false;
      setLoading(false);
    }
  }, []);

  const milestonesRef = useRef(launch.milestoneMs);
  milestonesRef.current = launch.milestoneMs;

  useEffect(() => {
    void refreshLaunch();
  }, [refreshLaunch]);

  useEffect(() => {
    let lastSec = Math.floor(Date.now() / 1000);
    const timer = window.setInterval(() => {
      const t = Date.now();
      const sec = Math.floor(t / 1000);
      if (sec !== lastSec) {
        lastSec = sec;
        setNow(t);
      }
      // Évolution automatique du contenu aux instants de bascule (heure de Paris) et suivi des drapeaux admin.
      const m = milestonesRef.current;
      const crossed = m && (
        (lastFetchMsRef.current < m.open && t >= m.open) ||
        (lastFetchMsRef.current < m.phase2EndExclusive && t >= m.phase2EndExclusive) ||
        (lastFetchMsRef.current < m.chapter && t >= m.chapter)
      );
      if (crossed || t - lastFetchMsRef.current >= 30000) {
        void refreshLaunch();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [refreshLaunch]);

  const value = useMemo(() => ({ cockpit, launch, loading, error, counterReal, now, refreshLaunch }), [cockpit, launch, loading, error, counterReal, now, refreshLaunch]);

  return <LaunchContext.Provider value={value}>{children}</LaunchContext.Provider>;
}

export function useLaunch() {
  const ctx = useContext(LaunchContext);
  if (!ctx) throw new Error('useLaunch doit être utilisé dans LaunchProvider');
  return ctx;
}
