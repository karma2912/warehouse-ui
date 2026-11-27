// One small function per API endpoint used by the UI.
import { apiRequest } from "./client";
import type {
  AdminUser,
  CreateUserRequest,
  Dashboard,
  LoadRequest,
  LoginResponse,
  OperationResult,
  PalletDetail,
  Role,
  Shuttle,
  User,
  WarehouseLocation,
} from "./types";

export const login = (username: string, password: string) =>
  // Longer timeout: the first request to a sleeping free-tier API can take ~30-60 s.
  apiRequest<LoginResponse>("/api/auth/login/", {
    method: "POST",
    body: { username, password },
    auth: false,
    timeoutMs: 70_000,
  });

export const logout = () =>
  apiRequest<void>("/api/auth/logout/", { method: "POST", handleUnauthorized: false });

export const getMe = () => apiRequest<User>("/api/auth/me/");

export const getLocations = () => apiRequest<WarehouseLocation[]>("/api/locations/");

export const getPallet = (id: number) => apiRequest<PalletDetail>(`/api/pallets/${id}/`);

export const loadPallet = (body: LoadRequest) =>
  apiRequest<OperationResult>("/api/operations/load/", { method: "POST", body });

export const unloadPallet = (location: string, palletId: number) =>
  apiRequest<OperationResult>("/api/operations/unload/", {
    method: "POST",
    // pallet_id lets the API refuse if the cell now holds a different pallet (stale screen).
    body: { location, pallet_id: palletId },
  });

export const getShuttle = () => apiRequest<Shuttle>("/api/shuttle/");

/** Fire-and-forget request that wakes a sleeping free-tier API while the user types. */
export const wakeUpServer = () =>
  apiRequest<unknown>("/health/", { auth: false, timeoutMs: 70_000 }).catch(() => undefined);

export const getDashboard = () => apiRequest<Dashboard>("/api/dashboard/");

export const getUsers = () => apiRequest<AdminUser[]>("/api/users/");

export const createUser = (body: CreateUserRequest) =>
  apiRequest<AdminUser>("/api/users/", { method: "POST", body });

export const updateUser = (id: number, changes: { role?: Role; is_active?: boolean }) =>
  apiRequest<AdminUser>(`/api/users/${id}/`, { method: "PATCH", body: changes });

export const setUserPassword = (id: number, password: string) =>
  apiRequest<void>(`/api/users/${id}/set-password/`, { method: "POST", body: { password } });
