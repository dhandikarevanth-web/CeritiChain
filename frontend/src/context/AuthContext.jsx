import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setToken } from "../services/api.js";

const AuthContext = createContext(null);
const USER_KEY = "certichain_user";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
      return null;
    }
  });
  const [ready, setReady] = useState(false);

  const persist = useCallback((nextUser, token) => {
    setToken(token || null);
    if (nextUser) localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    else localStorage.removeItem(USER_KEY);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    persist(null, null);
  }, [persist]);

  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem("certichain_token");
    if (!token) {
      setReady(true);
      return;
    }
    api
      .me()
      .then((me) => {
        if (!cancelled) persist(me, token);
      })
      .catch(() => {
        if (!cancelled) logout();
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [persist, logout]);

  const login = useCallback(
    async (email, password) => {
      const { token, user: loggedIn } = await api.login(email, password);
      persist(loggedIn, token);
      return loggedIn;
    },
    [persist]
  );

  const register = useCallback(
    async (payload) => {
      const { token, user: created } = await api.register(payload);
      persist(created, token);
      return created;
    },
    [persist]
  );

  const value = useMemo(
    () => ({ user, ready, isAuthenticated: Boolean(user), login, register, logout, setUser }),
    [user, ready, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
