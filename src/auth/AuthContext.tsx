import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { setUnauthorizedHandler } from "../api/client";
import * as api from "../api/endpoints";
import type { User } from "../api/types";
import { SESSION_KEY, clearSession, getToken, loadSession, saveSession } from "./session";

/** Why the last session ended; the login page shows `message`. */
export interface SessionEnd {
  manual: boolean; // the user logged out (here or in another tab)
  message: string | null;
}

interface AuthValue {
  user: User | null;
  sessionEnd: SessionEnd | null;
  login: (username: string, password: string) => Promise<void>;
  /** `message` is shown on the login page afterwards. */
  logout: (message?: string) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Router state for /login: the page to return to after logging in. */
export interface LoginPageState {
  from?: string;
}

/*
 * Setting `user` to null is all it takes to end a session: <RequireAuth> then
 * redirects to /login. Nothing here navigates itself, so there is only one redirect
 * and the reason (`sessionEnd`) cannot get lost between two competing navigations.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => loadSession()?.user ?? null);
  const [sessionEnd, setSessionEnd] = useState<SessionEnd | null>(null);

  const endSession = useCallback((end: SessionEnd) => {
    clearSession();
    setSessionEnd(end);
    setUser(null);
  }, []);

  // Any 401 from the API (token expired, revoked, account deactivated) ends the session.
  useEffect(() => {
    setUnauthorizedHandler((error) =>
      endSession({
        manual: false,
        message:
          error.code === "token_expired"
            ? "Your session has expired. Please log in again."
            : error.code === "account_disabled"
              ? error.message
              : // token deleted: logged out elsewhere, access removed or password reset by an admin
                "Your session has ended. Please log in again.",
      }),
    );
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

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

  // Tabs of one browser share the session: logging out in one logs out the others.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_KEY && event.newValue === null) {
        endSession({ manual: true, message: "You were logged out in another tab." });
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [endSession]);

  const login = useCallback(async (username: string, password: string) => {
    const { token, user: loggedIn } = await api.login(username, password);
    saveSession({ token, user: loggedIn });
    setSessionEnd(null);
    setUser(loggedIn);
  }, []);

  const logout = useCallback(async (message?: string) => {
    try {
      await api.logout();
    } catch {
      // Even if the server can't be reached (or the token is already gone), forget it locally.
    }
    endSession({ manual: true, message: message ?? null });
  }, [endSession]);

  const value = useMemo(() => ({ user, sessionEnd, login, logout }), [user, sessionEnd, login, logout]);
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
