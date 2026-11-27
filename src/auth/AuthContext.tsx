import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { setUnauthorizedHandler } from "../api/client";
import * as api from "../api/endpoints";
import type { User } from "../api/types";
import { SESSION_KEY, clearSession, getToken, loadSession, saveSession } from "./session";

interface AuthValue {
  user: User | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Message shown on the login page, passed through router state. */
export interface LoginPageState {
  message?: string;
  from?: string;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(() => loadSession()?.user ?? null);

  // Any 401 from the API (token expired, revoked, account deactivated) ends the session.
  useEffect(() => {
    setUnauthorizedHandler((error) => {
      setUser(null);
      const message =
        error.code === "account_disabled" ? error.message : "Your session has expired. Please log in again.";
      navigate("/login", { replace: true, state: { message } satisfies LoginPageState });
    });
    return () => setUnauthorizedHandler(null);
  }, [navigate]);

  // On app load, re-read the user so a role change made by an admin takes effect.
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    api
      .getMe()
      .then((fresh) => {
        saveSession({ token, user: fresh });
        setUser(fresh);
      })
      .catch(() => {
        // 401 is handled above; if the server is unreachable keep the cached user.
      });
  }, []);

  // Logging out in another tab of this browser removes the shared session: follow it.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_KEY && event.newValue === null) {
        setUser(null);
        navigate("/login", { replace: true });
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [navigate]);

  const login = useCallback(async (username: string, password: string) => {
    const { token, user: loggedIn } = await api.login(username, password);
    saveSession({ token, user: loggedIn });
    setUser(loggedIn);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Even if the server can't be reached, forget the session locally.
    }
    clearSession();
    setUser(null);
    navigate("/login", { replace: true });
  }, [navigate]);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}

/** For pages behind <RequireAuth>, where a user is guaranteed. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error("useCurrentUser used outside <RequireAuth>");
  return user;
}
