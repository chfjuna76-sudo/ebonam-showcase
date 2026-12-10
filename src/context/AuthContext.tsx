import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Account } from '../types';
import { login as apiLogin, type ActorCredentials } from '../lib/api';

const SESSION_KEY = 'ebonam.session.v1';

interface StoredSession {
  account: Account;
  credentials: ActorCredentials;
}

interface AuthContextValue {
  user: Account | null;
  credentials: ActorCredentials | null;
  loading: boolean;
  isAdmin: boolean;
  isGuru: boolean;
  isStaff: boolean;
  signIn: (username: string, password: string, remember: boolean) => Promise<Account>;
  signOut: () => void;
  refresh: () => Promise<void>;
  applyAccount: (account: Account) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readSession(): StoredSession | null {
  const raw = sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function writeSession(session: StoredSession, remember: boolean) {
  const target = remember ? localStorage : sessionStorage;
  const other = remember ? sessionStorage : localStorage;
  other.removeItem(SESSION_KEY);
  target.setItem(SESSION_KEY, JSON.stringify(session));
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(() => readSession());
  const [loading, setLoading] = useState(false);

  const signIn = useCallback(
    async (username: string, password: string, remember: boolean) => {
      setLoading(true);
      try {
        const account = await apiLogin(username, password);
        const next: StoredSession = {
          account,
          credentials: { username: account.username, password },
        };
        writeSession(next, remember);
        setSession(next);
        return account;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  const refresh = useCallback(async () => {
    const current = readSession();
    if (!current) return;
    try {
      const fresh = await apiLogin(
        current.credentials.username,
        current.credentials.password,
      );
      const next: StoredSession = { ...current, account: fresh };
      setSession(next);
      writeSession(next, Boolean(localStorage.getItem(SESSION_KEY)));
    } catch {
      /* keep existing session on failure */
    }
  }, []);

  const applyAccount = useCallback((account: Account) => {
    setSession((current) => {
      if (!current) return current;
      const next: StoredSession = { ...current, account };
      writeSession(next, Boolean(localStorage.getItem(SESSION_KEY)));
      return next;
    });
  }, []);

  useEffect(() => {
    // Refresh profil saat aplikasi pertama kali dimuat.
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.account ?? null,
      credentials: session?.credentials ?? null,
      loading,
      isAdmin: session?.account.role === 'admin',
      isGuru: session?.account.role === 'guru',
      isStaff:
        session?.account.role === 'admin' || session?.account.role === 'guru',
      signIn,
      signOut,
      refresh,
      applyAccount,
    }),
    [session, loading, signIn, signOut, refresh, applyAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  return ctx;
}
