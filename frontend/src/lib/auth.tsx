import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, refreshToken, tokenStore } from './api';
import type { AuthResponse, Role, User } from './types';
import i18n from '@/i18n';

interface AuthState {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { email: string; password: string; firstName: string; lastName: string; phone?: string }) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();

  const applyUser = useCallback((u: User | null) => {
    setUser(u);
    if (u?.locale && u.locale !== i18n.language) {
      void i18n.changeLanguage(u.locale);
      localStorage.setItem('vc-lang', u.locale);
    }
  }, []);

  useEffect(() => {
    tokenStore.onExpired(() => { tokenStore.set(null); setUser(null); });
    refreshToken()
      .then(async (t) => { if (t) applyUser(await api<User>('/users/me')); })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, [applyUser]);

  const finish = useCallback((r: AuthResponse) => {
    tokenStore.set(r.accessToken);
    applyUser(r.user);
    qc.clear();
    return r.user;
  }, [applyUser, qc]);

  const value = useMemo<AuthState>(() => ({
    user,
    ready,
    login: async (email, password) => finish(await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } })),
    register: async (data) => finish(await api<AuthResponse>('/auth/register', { method: 'POST', body: { ...data, locale: i18n.language } })),
    logout: async () => {
      try { await api('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
      tokenStore.set(null);
      setUser(null);
      qc.clear();
    },
    setUser: applyUser,
    hasRole: (...roles) => !!user && roles.some((r) => user.roles.includes(r)),
  }), [user, ready, finish, applyUser, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}

export function homeFor(user: User | null) {
  if (!user) return '/';
  if (user.roles.includes('ADMIN') || user.roles.includes('OPERATOR')) return '/admin';
  if (user.roles.includes('TECHNICIAN')) return '/maintenance';
  return '/dashboard';
}
