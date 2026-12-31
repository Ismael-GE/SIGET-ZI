import { localApiFetch } from "../services/localApi";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/$/, "");
export const MODO_LOCAL = import.meta.env.VITE_MODO_LOCAL !== "false";

export function apiFetch(url, options = {}) {
  options = options || {};
  if (MODO_LOCAL) return localApiFetch(url, options);
  const token = sessionStorage.getItem("siget_token") || localStorage.getItem("siget_token");
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(url, { ...options, headers });
}

export function apiUrl(path = "") {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
