import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyLanguage, savedLanguage } from '@/i18n';
import { api, onSignedOut, refreshSession, setAccessToken, type SessionPayload } from '@/services/api';
import type { Language, User } from '@/services/types';

interface Auth {
  user: User | null;
  /** True until the first check for an existing session has finished. */
  checking: boolean;
  signIn: (session: SessionPayload) => void;
  signOut: () => Promise<void>;
  setUser: (user: User) => void;
  changeLanguage: (language: Language) => void;
}
const AuthContext = createContext<Auth | null>(null);

/** Only a hint that a session may exist, so first-time visitors do not trigger a failing request. */
const HINT = 'eduai.session';
const hint = {
  get: () => { try { return localStorage.getItem(HINT) !== null; } catch { return true; } },
  set: (on: boolean) => { try { if (on) localStorage.setItem(HINT, '1'); else localStorage.removeItem(HINT); } catch { /* storage is blocked */ } },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [checking, setChecking] = useState(hint.get);
  const queries = useQueryClient();

  const setUser = useCallback((next: User) => {
    setUserState(next);
    applyLanguage(next.language);
  }, []);
  const clear = useCallback(() => {
    setAccessToken(null);
    hint.set(false);
    setUserState(null);
    // Nothing of one person's data may stay in memory for the next person at the same computer.
    queries.clear();
  }, [queries]);

  useEffect(() => {
    onSignedOut(clear);
    if (!hint.get()) return;
    refreshSession().then((session) => setUser(session.user)).catch(clear).finally(() => setChecking(false));
  }, [clear, setUser]);

  const value = useMemo<Auth>(() => ({
    user, checking, setUser,
    signIn: (session) => {
      queries.clear();
      setAccessToken(session.accessToken);
      hint.set(true);
      setUser(session.user);
    },
    signOut: async () => {
      await api.post('/auth/logout').catch(() => undefined);
      clear();
    },
    changeLanguage: (language) => {
      if (language === savedLanguage() && user?.language === language) return;
      applyLanguage(language);
      if (user) {
        setUserState({ ...user, language });
        void api.patch('/auth/me', { language }).catch(() => undefined);
      }
    },
  }), [user, checking, setUser, clear, queries]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth needs an AuthProvider');
  return context;
}
/** For pages behind the sign-in guard. */
export function useUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useUser is only for signed-in pages');
  return user;
}
