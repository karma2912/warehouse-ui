import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import type { Role } from "../api/types";
import ForbiddenPage from "../pages/ForbiddenPage";
import { useAuth, type LoginPageState } from "./AuthContext";
import { hasRole } from "./roles";

/**
 * Only logged-in users get past this. Everyone else goes to /login - the one place
 * in the app that redirects there. After an expired session (or a deep link) the
 * user returns to this page after logging in; after a deliberate logout they start
 * on the map, so the next person doesn't land on the previous user's page.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, sessionEnd } = useAuth();
  const location = useLocation();
  if (!user) {
    const state: LoginPageState | undefined = sessionEnd?.manual ? undefined : { from: location.pathname };
    return <Navigate to="/login" replace state={state} />;
  }
  return children;
}

/** Shows a friendly 403 page when the user's role may not see this route. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  return hasRole(user, roles) ? children : <ForbiddenPage />;
}
