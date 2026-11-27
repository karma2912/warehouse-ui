// Direct API access for the tests: preparing data, discovering the current warehouse
// state (never assuming which cells are free) and checking the backend after UI actions.
import type {
  AdminUser,
  Dashboard,
  LoadRequest,
  LoginResponse,
  OperationResult,
  Pallet,
  PalletDetail,
  Shuttle,
  User,
  WarehouseLocation,
} from "../../src/api/types";
import { API_BASE_URL, account, type Account } from "./env";
import type { Role } from "../../src/api/types";

export interface ApiResponse<T = unknown> {
  status: number;
  body: T;
}

type Method = "GET" | "POST" | "PATCH";

/** One HTTP call; returns status + parsed JSON body (null when empty). Never throws on 4xx/5xx. */
export async function rawRequest<T = unknown>(
  method: Method,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers.Authorization = `Token ${options.token}`;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
}

/** Log in with username + password; returns the raw response (for tests of refused logins). */
export const loginRequest = (username: string, password: string) =>
  rawRequest<LoginResponse | { code: string; detail: string }>("POST", "/api/auth/login/", {
    body: { username, password },
  });

/** An authenticated API session for one user. */
export class ApiClient {
  private constructor(
    readonly token: string,
    readonly user: User,
  ) {}

  static async login(who: Role | Account): Promise<ApiClient> {
    const { username, password } = typeof who === "string" ? account(who) : who;
    const response = await loginRequest(username, password);
    if (response.status !== 200) {
      // Username only - never the password.
      throw new Error(`API login as "${username}" failed: HTTP ${response.status} ${JSON.stringify(response.body)}`);
    }
    const { token, user } = response.body as LoginResponse;
    return new ApiClient(token, user);
  }

  /** Any call as this user, without status checks (for permission tests). */
  call<T = unknown>(method: Method, path: string, body?: unknown): Promise<ApiResponse<T>> {
    return rawRequest<T>(method, path, { token: this.token, body });
  }

  /** A call that must succeed with `expected`; otherwise throws with the API's error. */
  private async ok<T>(method: Method, path: string, body: unknown, expected: number): Promise<T> {
    const response = await this.call<T>(method, path, body);
    if (response.status !== expected) {
      throw new Error(
        `${method} ${path} as ${this.user.username}: expected HTTP ${expected}, got ${response.status} ` +
          JSON.stringify(response.body),
      );
    }
    return response.body;
  }

  logout = () => this.call("POST", "/api/auth/logout/");

  locations = () => this.ok<WarehouseLocation[]>("GET", "/api/locations/", undefined, 200);

  async location(code: string): Promise<WarehouseLocation> {
    const found = (await this.locations()).find((location) => location.code === code);
    if (!found) throw new Error(`Location ${code} not found`);
    return found;
  }

  /**
   * `count` storage locations that are free right now (excluding `exclude`). Fails
   * clearly if the warehouse is too full for the test instead of picking a used cell.
   */
  async freeCells(count: number, exclude: string[] = []): Promise<string[]> {
    const free = (await this.locations())
      .filter((location) => location.state === "free" && !exclude.includes(location.code))
      .map((location) => location.code);
    if (free.length < count) {
      throw new Error(`Test needs ${count} free storage location(s) but only ${free.length} are free: ${free.join(", ")}`);
    }
    // Start from the end of the floor: the seed fills cells in no particular order,
    // and this keeps the cells a test uses away from A1 where people look first.
    return free.slice(-count).reverse();
  }

  async freeCell(exclude: string[] = []): Promise<string> {
    return (await this.freeCells(1, exclude))[0];
  }

  loadPallet = (body: LoadRequest) => this.ok<OperationResult>("POST", "/api/operations/load/", body, 201);

  unloadPallet = (location: string, palletId: number) =>
    this.ok<OperationResult>("POST", "/api/operations/unload/", { location, pallet_id: palletId }, 200);

  /** Every pallet (in stock or unloaded) whose number is exactly `palletNumber`, newest first. */
  async palletsByNumber(palletNumber: string): Promise<Pallet[]> {
    const query = new URLSearchParams({ search: palletNumber, limit: "500" });
    const pallets = await this.ok<Pallet[]>("GET", `/api/pallets/?${query}`, undefined, 200);
    return pallets.filter((pallet) => pallet.pallet_number === palletNumber);
  }

  async inStockPallet(palletNumber: string): Promise<Pallet | undefined> {
    return (await this.palletsByNumber(palletNumber)).find((pallet) => pallet.status === "in_stock");
  }

  pallet = (id: number) => this.ok<PalletDetail>("GET", `/api/pallets/${id}/`, undefined, 200);

  dashboard = () => this.ok<Dashboard>("GET", "/api/dashboard/", undefined, 200);

  shuttle = () => this.ok<Shuttle>("GET", "/api/shuttle/", undefined, 200);

  users = () => this.ok<AdminUser[]>("GET", "/api/users/", undefined, 200);

  async userByName(username: string): Promise<AdminUser | undefined> {
    return (await this.users()).find((user) => user.username === username);
  }

  updateUser = (id: number, changes: { role?: Role; is_active?: boolean }) =>
    this.ok<AdminUser>("PATCH", `/api/users/${id}/`, changes, 200);
}

/**
 * Unload pallets the suite created (by exact pallet number), if still in stock.
 * Uses the pallet id so a pallet someone else put in the same cell is never touched.
 */
export async function unloadIfInStock(admin: ApiClient, palletNumbers: string[]): Promise<string[]> {
  const unloaded: string[] = [];
  for (const number of palletNumbers) {
    const pallet = await admin.inStockPallet(number);
    if (pallet?.location) {
      await admin.unloadPallet(pallet.location, pallet.id);
      unloaded.push(number);
    }
  }
  return unloaded;
}

/** Remove access for users the suite created (users can't be deleted by design). */
export async function deactivateIfActive(admin: ApiClient, usernames: string[]): Promise<string[]> {
  const users = await admin.users();
  const deactivated: string[] = [];
  for (const username of usernames) {
    const user = users.find((item) => item.username === username);
    if (user?.is_active) {
      await admin.updateUser(user.id, { is_active: false });
      deactivated.push(username);
    }
  }
  return deactivated;
}
