import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import type { Role } from "../api/types";
import ForbiddenPage from "../pages/ForbiddenPage";
import { useAuth, type LoginPageState } from "./AuthContext";
import { hasRole } from "./roles";

/** Only logged-in users get past this; others go to /login and come back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname } satisfies LoginPageState} />;
  }
  return children;
}

/** Shows a friendly 403 page when the user's role may not see this route. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  return hasRole(user, roles) ? children : <ForbiddenPage />;
}
