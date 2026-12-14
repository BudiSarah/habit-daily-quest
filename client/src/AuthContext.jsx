import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { apiFetch, authFetch } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const initialized = useRef(false);

  const clearSession = useCallback(() => setUser(null), []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await authFetch("/api/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    refreshUser();
  }, [refreshUser]);

  const login = useCallback((userData) => setUser(userData), []);
  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  }, []);

  const value = {
    user,
    loading,
    login,
    logout,
    refreshUser,
    clearSession,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}