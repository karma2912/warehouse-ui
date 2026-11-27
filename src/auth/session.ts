import type { User } from "../api/types";

/** The logged-in session, kept in localStorage so a page reload stays logged in. */
export interface Session {
  token: string;
  user: User;
}

export const SESSION_KEY = "warehouse.session";

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null; // storage blocked or corrupted: treat as logged out
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function getToken(): string | null {
  return loadSession()?.token ?? null;
}
