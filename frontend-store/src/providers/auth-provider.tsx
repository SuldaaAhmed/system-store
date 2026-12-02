"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";
import {
  clearTokens,
  getAccessToken,
  getStoredUser,
  setStoredUser,
  setTokens,
} from "@/lib/auth";
import type {
  AuthUser,
  LoginCredentials,
} from "@/features/auth/types/auth.types";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  setUser: (user: AuthUser | null) => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUserState] = React.useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const setUser = React.useCallback((nextUser: AuthUser | null) => {
    setUserState(nextUser);
    if (nextUser) setStoredUser(nextUser);
  }, []);

  const refreshUser = React.useCallback(async () => {
    if (!getAccessToken()) {
      setUserState(null);
      return null;
    }
    try {
      const currentUser = await authService.me();
      setUser(currentUser);
      return currentUser;
    } catch {
      clearTokens();
      setUserState(null);
      return null;
    }
  }, [setUser]);

  React.useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const cached = getStoredUser();
      if (cached && active) setUserState(cached);
      if (getAccessToken()) {
        await refreshUser();
      } else {
        setUserState(null);
      }
      if (active) setIsLoading(false);
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const login = React.useCallback(
    async (credentials: LoginCredentials) => {
      const result = await authService.login(credentials);
      setTokens(result.accessToken, result.refreshToken);
      setUser(result.user);
      return result.user;
    },
    [setUser],
  );

  const logout = React.useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore network errors on logout; local state is cleared regardless.
    } finally {
      clearTokens();
      setUserState(null);
      router.push("/login");
      router.refresh();
    }
  }, [router]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      logout,
      refreshUser,
      setUser,
    }),
    [user, isLoading, login, logout, refreshUser, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}