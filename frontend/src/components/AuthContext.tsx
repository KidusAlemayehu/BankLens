'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  fetchMeApi,
  getStoredAuthToken,
  loginApi,
  logoutApi,
  setStoredAuthToken,
  setStoredChatToken,
} from '@/lib/api';
import type { AuthUser } from '@/lib/types';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  loginModalOpen: boolean;
  setLoginModalOpen: (open: boolean) => void;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  loading: false,
  loginModalOpen: false,
  setLoginModalOpen: () => {},
  login: async () => {
    throw new Error('AuthProvider not mounted');
  },
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  useEffect(() => {
    const saved = getStoredAuthToken();
    if (!saved) {
      return;
    }

    let cancelled = false;
    fetchMeApi(saved)
      .then((res) => {
        if (!cancelled) {
          setToken(saved);
          setUser(res.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStoredAuthToken(null);
          setToken(null);
          setUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      const res = await loginApi(email, password);
      setStoredAuthToken(res.token);
      setToken(res.token);
      setUser(res.user);
      setLoginModalOpen(false);
      return res.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    const activeToken = token || getStoredAuthToken();
    setStoredAuthToken(null);
    // Signed-in answers may quote private reports, so the next user of this browser must not inherit them.
    setStoredChatToken(null);
    setToken(null);
    setUser(null);
    if (activeToken) {
      try {
        await logoutApi(activeToken);
      } catch {
        // ignore network errors on sign out
      }
    }
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        loginModalOpen,
        setLoginModalOpen,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
