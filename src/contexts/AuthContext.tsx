import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getBrowserSupabase } from '../lib/supabaseClient';
import { setPersonalTokenGetter } from '../lib/localDemoStore';

interface AuthResult {
  ok: boolean;
  message: string;
  retryAfterSeconds?: number;
  accessToken?: string;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  requestMagicOtp: (email: string, mode?: 'auto' | 'login' | 'signup') => Promise<AuthResult>;
  verifyEmailOtp: (email: string, token: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function humanizeAuthError(raw: string, status?: number): string {
  const msg = String(raw || '');
  if (status === 429 || /rate limit|too many requests|email rate limit exceeded/i.test(msg)) {
    return 'Trop de demandes rapprochées : le service d’e-mails limite l’envoi. Patientez quelques minutes avant de réessayer.';
  }
  if (/expired|has expired|invalid.*token|token.*invalid|otp_expired|Email link is invalid/i.test(msg)) {
    return 'Ce code ou lien magique est invalide, expiré ou déjà utilisé. Demandez un nouvel envoi.';
  }
  return msg || 'Une erreur d’authentification est survenue.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Session persistante gérée par @supabase/supabase-js (localStorage + rafraîchissement automatique).
  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb) {
      setPersonalTokenGetter(() => null);
      setLoading(false);
      return;
    }
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setPersonalTokenGetter(() => data.session?.access_token ?? null);
      setLoading(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setPersonalTokenGetter(() => nextSession?.access_token ?? null);
      if (event === 'SIGNED_OUT') setPersonalTokenGetter(() => null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const requestMagicOtp = useCallback(async (email: string, mode: 'auto' | 'login' | 'signup' = 'auto'): Promise<AuthResult> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25_000);
    try {
      // Le serveur appelle supabase.auth.signInWithOtp (rate limit, anti-abus SQL, verrou création serveur et allowlist de redirection).
      const res = await fetch('/api/auth-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: ctrl.signal,
        body: JSON.stringify({ email: email.trim(), mode, website: '' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, message: data.error || 'Envoi impossible du lien magique.', retryAfterSeconds: data.retryAfterSeconds || (res.status === 429 ? 45 : undefined) };
      }
      return { ok: true, message: data.message, retryAfterSeconds: data.cooldownSeconds || 45 };
    } catch {
      return { ok: false, message: 'Serveur de connexion injoignable : le lien magique n’a pas pu être demandé. Aucun e-mail n’est confirmé comme envoyé.' };
    } finally {
      clearTimeout(timer);
    }
  }, []);

  const verifyEmailOtp = useCallback(async (email: string, token: string): Promise<AuthResult> => {
    const sb = getBrowserSupabase();
    if (!sb) return { ok: false, message: 'Client Supabase Auth non configuré.' };
    const clean = token.replace(/\s+/g, '');
    if (clean.length < 4) return { ok: false, message: 'Saisissez le code de vérification reçu par e-mail.' };
    try {
      const { data, error } = await sb.auth.verifyOtp({ email: email.trim(), token: clean, type: 'email' });
      if (error) return { ok: false, message: humanizeAuthError(error.message, error.status) };
      const tokenOut = data.session?.access_token;
      if (tokenOut) setPersonalTokenGetter(() => tokenOut);
      return { ok: true, message: 'Adresse e-mail vérifiée : vous êtes connecté.', accessToken: tokenOut };
    } catch {
      return { ok: false, message: 'Vérification impossible : service d’authentification injoignable.' };
    }
  }, []);

  const signOut = useCallback(async () => {
    const sb = getBrowserSupabase();
    try { if (sb) await sb.auth.signOut(); } catch { /* session déjà expirée */ }
    setSession(null);
    setUser(null);
    setPersonalTokenGetter(() => null);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user, session, loading, requestMagicOtp, verifyEmailOtp, signOut,
  }), [user, session, loading, requestMagicOtp, verifyEmailOtp, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
