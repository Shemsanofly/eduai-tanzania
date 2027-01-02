import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyLanguage, savedLanguage } from '@/i18n';
import { api, isRefusal, onSignedOut, refreshSession, setAccessToken, type SessionPayload } from '@/services/api';
import { drafts } from '@/services/drafts';
import type { Language, User } from '@/services/types';

interface Auth {
  user: User | null;
  /** True until the first check for an existing session has finished. */
  checking: boolean;
  /** Why that check could not finish, for example because there is no network. */
  problem: unknown;
  retry: () => void;
  /** Who used this tab last. The next person must not land on their page. */
  lastUserId: string | null;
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
  const [problem, setProblem] = useState<unknown>(null);
  const [lastUserId, setLastUserId] = useState<string | null>(null);
  const queries = useQueryClient();

  const setUser = useCallback((next: User) => {
    setUserState(next);
    setLastUserId(next.id);
    applyLanguage(next.language);
  }, []);
  const clear = useCallback(() => {
    setAccessToken(null);
    hint.set(false);
    setUserState(null);
    // Nothing of one person's data may stay in memory for the next person at the same computer.
    queries.clear();
  }, [queries]);

  const check = useCallback(() => {
    refreshSession()
      .then((session) => { setProblem(null); setUser(session.user); })
      .catch((error: unknown) => { if (isRefusal(error)) { setProblem(null); clear(); } else setProblem(error); })
      .finally(() => setChecking(false));
  }, [clear, setUser]);
  useEffect(() => {
    onSignedOut(clear);
    if (hint.get()) check();
  }, [clear, check]);

  const value = useMemo<Auth>(() => ({
    user, checking, problem, lastUserId, setUser,
    retry: () => { setChecking(true); check(); },
    signIn: (session) => {
      queries.clear();
      setProblem(null);
      setAccessToken(session.accessToken);
      hint.set(true);
      setUser(session.user);
    },
    signOut: async () => {
      // People reload or close the page right after this click. So the hint goes first, and `keepalive` lets the request finish without the page.
      hint.set(false);
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include', keepalive: true }).catch(() => undefined);
      drafts.clear();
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
  }), [user, checking, problem, lastUserId, check, setUser, clear, queries]);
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
