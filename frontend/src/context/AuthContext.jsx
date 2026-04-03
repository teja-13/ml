import { createContext, useContext, useMemo, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

function parseJwtPayload(token) {
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = `${base64}${"=".repeat((4 - (base64.length % 4)) % 4)}`;
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenExpired(token) {
  const payload = parseJwtPayload(token);
  if (!payload || typeof payload.exp !== "number") {
    return true;
  }

  const now = Math.floor(Date.now() / 1000);
  return payload.exp <= now;
}

function normalizeStoredToken(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return null;

  let token = rawToken.trim();

  if (token.startsWith('"') && token.endsWith('"')) {
    token = token.slice(1, -1).trim();
  }

  if (token.toLowerCase().startsWith("bearer ")) {
    token = token.slice(7).trim();
  }

  if (!token || token === "undefined" || token === "null") {
    return null;
  }

  if (token.split(".").length !== 3) {
    return null;
  }

  if (isTokenExpired(token)) {
    return null;
  }

  return token;
}

function parseStoredUser(rawUser) {
  if (!rawUser) return null;
  try {
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const normalizedToken = normalizeStoredToken(localStorage.getItem("token"));
    if (!normalizedToken) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      return null;
    }

    return parseStoredUser(localStorage.getItem("user"));
  });

  const [token, setToken] = useState(() => normalizeStoredToken(localStorage.getItem("token")));

  const saveSession = (payload) => {
    const normalizedToken = normalizeStoredToken(payload?.token);
    if (!normalizedToken) {
      throw new Error("Invalid authentication response");
    }

    setToken(normalizedToken);
    setUser(payload.user);
    localStorage.setItem("token", normalizedToken);
    localStorage.setItem("user", JSON.stringify(payload.user));
  };

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    saveSession(data);
  };

  const signup = async (name, email, password) => {
    const { data } = await api.post("/auth/signup", { name, email, password });
    saveSession(data);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  };

  const value = useMemo(
    () => ({ user, token, login, signup, logout, isAuthenticated: Boolean(token) }),
    [user, token]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
