// Shapes returned by the Django API (see warehouse-api/warehouse/serializers.py).

export type Role = "admin" | "auditor" | "technician";

export interface User {
  id: number;
  username: string;
  role: Role;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  status: "in_stock" | "unloaded";
  location: string | null; // location code, null once unloaded
  loaded_at: string; // ISO date-time
  loaded_by: string; // username
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export interface Movement {
  id: number;
  type: "load" | "unload";
  pallet: number;
  pallet_number: string;
  product_name: string;
  location: string;
  user: string;
  created_at: string;
}

export interface PalletDetail extends Pallet {
  movements: Movement[];
}

export type LocationState = "free" | "occupied" | "transfer";

export interface WarehouseLocation {
  code: string; // e.g. "B2"
  row: number; // 1..5
  column: string; // "A".."E"
  is_transfer_point: boolean;
  state: LocationState;
  pallet: Pallet | null;
}

/** Response of load and unload: the pallet and the updated map cell. */
export interface OperationResult {
  pallet: Pallet;
  location: WarehouseLocation;
}

export interface Shuttle {
  identifier: string;
  status: "idle" | "busy" | "charging" | "offline";
  battery_percent: number;
  updated_at: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface LoadRequest {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
}

// --- Dashboard (GET /api/dashboard/) ---

export interface DashboardPallet extends Pallet {
  days_in_stock: number; // calendar days in the API's time zone; loaded today = 0
}

export interface HistoryPoint {
  date: string; // "YYYY-MM-DD", oldest first; the last one is today
  occupied: number;
  free: number;
}

export interface Dashboard {
  totals: { storage_locations: number; occupied: number; free: number };
  history: HistoryPoint[];
  pallets_in_stock: DashboardPallet[];
  recent_movements: Movement[];
  definition: string;
  generated_at: string;
}

// --- User administration (/api/users/) ---

export interface AdminUser extends User {
  is_active: boolean; // false = access removed (users are never deleted)
  date_joined: string;
  last_login: string | null;
}

export interface CreateUserRequest {
  username: string;
  password: string;
  role: Role;
}
