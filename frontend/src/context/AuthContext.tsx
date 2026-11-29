import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setAccessToken, setSessionExpiredHandler } from '../api/client';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn(email: string, password: string): Promise<void>;
  startSignUp(email: string, username: string, password: string): Promise<void>;
  verifySignUp(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setSessionExpiredHandler(() => {
      if (active) {
        setAccessToken(null);
        setUser(null);
      }
    });
    const restore = async () => {
      try {
        const result = await api.refreshSession();
        if (active) {
          setAccessToken(result.accessToken);
          setUser(result.user);
        }
      } catch {
        if (active) setAccessToken(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void restore();
    return () => {
      active = false;
      setSessionExpiredHandler(null);
    };
  }, []);

  const establishSession = useCallback(async (action: Promise<{ user: User; accessToken: string }>) => {
    const result = await action;
    setAccessToken(result.accessToken);
    setUser(result.user);
  }, []);

  const signIn = useCallback((email: string, password: string) => (
    establishSession(api.login(email, password))
  ), [establishSession]);

  const startSignUp = useCallback(async (email: string, username: string, password: string) => {
    await api.register(email, username, password);
  }, []);

  const verifySignUp = useCallback((email: string, code: string) => (
    establishSession(api.verifyRegistration(email, code))
  ), [establishSession]);

  const signOut = useCallback(async () => {
    await api.logout();
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, startSignUp, verifySignUp, signOut }),
    [user, loading, signIn, startSignUp, verifySignUp, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
