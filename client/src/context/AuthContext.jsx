import { useCallback, useEffect, useState } from "react";
import { setCsrfToken } from "../api/axios";
import { apaarApi } from "../api/client";
import { AuthContext } from "./useAuth";

function clearLegacyWebStorage() {
  try {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
  } catch {
    // Ignore storage access errors
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(
    import.meta.env.VITE_USE_API === "true"
  );

  const refreshUser = useCallback(async () => {
    if (import.meta.env.VITE_USE_API !== "true") {
      setInitializing(false);
      return null;
    }
    try {
      const res = await apaarApi.getMe();
      if (res?.csrfToken) {
        setCsrfToken(res.csrfToken);
      }
      if (res?.user) {
        setUser(res.user);
        return res.user;
      }
      setUser(null);
      return null;
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        setCsrfToken("");
        setUser(null);
      }
      return null;
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    clearLegacyWebStorage();
    if (import.meta.env.VITE_USE_API !== "true") return undefined;

    let active = true;
    const loadSession = () => {
      apaarApi
        .getMe()
        .then((res) => {
          if (!active) return;
          if (res?.csrfToken) setCsrfToken(res.csrfToken);
          setUser(res?.user || null);
          setInitializing(false);
        })
        .catch((err) => {
          if (!active) return;
          const status = err?.response?.status;
          if (status === 401 || status === 403) {
            setCsrfToken("");
            setUser(null);
          }
          setInitializing(false);
        });
    };

    loadSession();
    window.addEventListener("pageshow", loadSession);
    return () => {
      active = false;
      window.removeEventListener("pageshow", loadSession);
    };
  }, []);

  const applyAuthenticatedData = (data) => {
    clearLegacyWebStorage();
    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    if (data?.user) {
      setUser(data.user);
    }
    return data?.user || null;
  };

  const login = async (email, password, expectedRole = null) => {
    const data = await apaarApi.login(email, password, expectedRole);
    return applyAuthenticatedData(data);
  };

  const verifyOtpAuth = async (payload) => {
    const data = await apaarApi.verifyEmailOtp(payload);
    return applyAuthenticatedData(data);
  };

  const register = async (payload) => {
    const data = await apaarApi.register(payload);
    return applyAuthenticatedData(data);
  };

  const linkGoogleAccount = async (linkToken, password) => {
    const data = await apaarApi.linkGoogleAccount(linkToken, password);
    return applyAuthenticatedData(data);
  };

  const logout = async () => {
    clearLegacyWebStorage();
    await apaarApi.logout();
    setCsrfToken("");
    setUser(null);
  };

  const logoutAll = async () => {
    clearLegacyWebStorage();
    const res = await apaarApi.logoutAll();
    setCsrfToken("");
    setUser(null);
    return res;
  };

  const isAuthenticated = Boolean(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        isAuthenticated,
        login,
        verifyOtpAuth,
        register,
        linkGoogleAccount,
        logout,
        logoutAll,
        refreshUser,
        setAuthenticatedUser: applyAuthenticatedData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
