import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://localhost:5000/api",
});

function clearStoredSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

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

  // Handle accidentally stringified values in localStorage.
  if (token.startsWith('"') && token.endsWith('"')) {
    token = token.slice(1, -1).trim();
  }

  if (token.toLowerCase().startsWith("bearer ")) {
    token = token.slice(7).trim();
  }

  if (!token || token === "undefined" || token === "null") {
    return null;
  }

  // Basic JWT shape guard to avoid sending obviously broken values.
  if (token.split(".").length !== 3) {
    return null;
  }

  if (isTokenExpired(token)) {
    return null;
  }

  return token;
}

api.interceptors.request.use((config) => {
  const rawToken = localStorage.getItem("token");
  const token = normalizeStoredToken(rawToken);

  if (rawToken && !token) {
    clearStoredSession();
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const message = error?.response?.data?.message;

    if (status === 401 && ["Invalid token", "Unauthorized"].includes(message)) {
      clearStoredSession();

      const currentPath = window.location.pathname;
      if (currentPath !== "/login" && currentPath !== "/signup") {
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  }
);

export default api;
