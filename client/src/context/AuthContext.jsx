import { useEffect, useState } from "react";
import { apaarApi } from "../api/client";
import { AuthContext } from "./useAuth";

const readSessionUser = () => {
  try {
    const token = sessionStorage.getItem("token");
    const rawUser = sessionStorage.getItem("user");
    if (!token || !rawUser) return null;
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
};

const clearLegacyPersistentAuth = () => {
  try {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  } catch {
    // Ignore storage access errors
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSessionUser);

  useEffect(() => {
    clearLegacyPersistentAuth();

    const syncSession = () => {
      setUser(readSessionUser());
    };
    window.addEventListener("pageshow", syncSession);

    let active = true;
    const token = sessionStorage.getItem("token");
    if (token && import.meta.env.VITE_USE_API === "true") {
      apaarApi
        .getMe()
        .then((res) => {
          if (!active || !res?.user) return;
          sessionStorage.setItem("user", JSON.stringify(res.user));
          setUser(res.user);
        })
        .catch((err) => {
          const status = err?.response?.status;
          if (!active || (status !== 401 && status !== 403)) return;
          sessionStorage.removeItem("token");
          sessionStorage.removeItem("user");
          setUser(null);
        });
    }

    return () => {
      active = false;
      window.removeEventListener("pageshow", syncSession);
    };
  }, []);

  const persistSession = (data) => {
    clearLegacyPersistentAuth();
    sessionStorage.setItem("token", data.token);
    sessionStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const login = async (email, password) => {
    const data = await apaarApi.login(email, password);
    return persistSession(data);
  };

  const register = async (payload) => {
    const data = await apaarApi.register(payload);
    return persistSession(data);
  };

  const logout = () => {
    clearLegacyPersistentAuth();
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    setUser(null);
  };

  const refreshUser = async () => {
    if (import.meta.env.VITE_USE_API !== "true") return null;
    if (!sessionStorage.getItem("token")) return null;
    try {
      const res = await apaarApi.getMe();
      if (res?.user) {
        sessionStorage.setItem("user", JSON.stringify(res.user));
        setUser(res.user);
        return res.user;
      }
    } catch {
      // Preserve current session on transient network errors
    }
    return null;
  };

  const isAuthenticated = Boolean(user && sessionStorage.getItem("token"));

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}
