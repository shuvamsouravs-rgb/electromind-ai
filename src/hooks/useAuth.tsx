import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import {
  loginUser,
  logoutUser,
  registerUser,
  setApiToken,
} from '../services/api';
import type { UserProfile } from '../types/electronics';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: UserProfile | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await loginUser({ email, password });
    setApiToken(res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const signUp = useCallback(async (fullName: string, email: string, password: string) => {
    const res = await registerUser({ fullName, email, password });
    setApiToken(res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Ignore network errors on sign-out
    }
    setApiToken(null);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: user !== null && token !== null,
        signIn,
        signUp,
        signOut,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
