import axios from "axios";

export const BASE_API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

let inMemoryCsrfToken = "";

export function setCsrfToken(token) {
  inMemoryCsrfToken = typeof token === "string" ? token.trim() : "";
}

function readCsrfCookie() {
  if (typeof document === "undefined" || !document.cookie) return "";
  for (const part of document.cookie.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === "eduraksh_csrf") {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return "";
}

export function getActiveCsrfToken() {
  return readCsrfCookie() || inMemoryCsrfToken || "";
}

const api = axios.create({
  baseURL: BASE_API_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const method = String(config.method || "get").toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrf = getActiveCsrfToken();
    if (csrf) {
      config.headers["X-CSRF-Token"] = csrf;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const headerCsrf = response?.headers?.["x-csrf-token"];
    const bodyCsrf = response?.data?.csrfToken;
    if (headerCsrf) {
      setCsrfToken(headerCsrf);
    } else if (bodyCsrf) {
      setCsrfToken(bodyCsrf);
    }
    return response;
  },
  (error) => {
    const serverMessage = error?.response?.data?.message;
    if (serverMessage && typeof serverMessage === "string") {
      error.message = serverMessage;
    } else if (!error?.response) {
      error.message = `Network Error: Cannot connect to Eduraksh API (${BASE_API_URL}). Confirm the backend server is running and connected to MongoDB Atlas.`;
    }
    return Promise.reject(error);
  }
);

export default api;
