import type { Role, User } from "../api/types";

// Mirrors the API's permission classes. The API is the real guard; the UI only
// hides what a role cannot use.
export const STOCK_ROLES: Role[] = ["technician", "admin"];
export const DASHBOARD_ROLES: Role[] = ["auditor", "admin"];
export const ADMIN_ROLES: Role[] = ["admin"];
export const ALL_ROLES: Role[] = ["admin", "auditor", "technician"];

export const hasRole = (user: User | null, roles: Role[]) => !!user && roles.includes(user.role);
export const canOperateStock = (user: User | null) => hasRole(user, STOCK_ROLES);

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  auditor: "Auditor",
  technician: "Technician",
};
