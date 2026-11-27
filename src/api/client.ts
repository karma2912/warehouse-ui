import { clearSession, getToken } from "../auth/session";
import { API_BASE_URL } from "../config";

/** Field name -> messages, as in the API's `errors` object. */
export type FieldErrors = Record<string, string[]>;

/**
 * Every failed request becomes an ApiError with the API's {detail, code, errors}.
 * Network problems and timeouts use status 0 and code "network_error".
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors: FieldErrors;

  constructor(message: string, status: number, code: string, errors: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export const NETWORK_ERROR_MESSAGE =
  "Can't reach the server — the hosted API may be waking up (free tier), retrying…";
const NETWORK_ERROR_ON_CHANGE =
  "No response from the server, so the change could not be confirmed. Check the map before trying again.";

// Called when the API answers 401 to a request that carried a token (expired, logged
// out elsewhere, account deactivated). The AuthProvider registers it.
type UnauthorizedHandler = (error: ApiError) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  timeoutMs?: number;
  /** Send the stored token (default true). */
  auth?: boolean;
  /** Treat a 401 as "session ended" (default true). Logout turns this off. */
  handleUnauthorized?: boolean;
}

interface ErrorBody {
  detail?: string;
  code?: string;
  errors?: FieldErrors;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, timeoutMs = 20_000, auth = true, handleUnauthorized = true } = options;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Token ${token}`;

  // Abort requests that hang (e.g. a sleeping free-tier server) instead of waiting forever.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    // A GET can simply be retried; a POST/PATCH may or may not have happened.
    const message = method === "GET" ? NETWORK_ERROR_MESSAGE : NETWORK_ERROR_ON_CHANGE;
    throw new ApiError(message, 0, "network_error");
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (response.ok) return data as T;

  const errorBody = (data ?? {}) as ErrorBody;
  const error = new ApiError(
    errorBody.detail ?? `Unexpected server error (HTTP ${response.status}).`,
    response.status,
    errorBody.code ?? "server_error",
    errorBody.errors ?? {},
  );
  if (response.status === 401 && token && handleUnauthorized) {
    clearSession();
    unauthorizedHandler?.(error);
  }
  throw error;
}

/** First message for a field, if the API reported one. */
export function fieldError(error: unknown, field: string): string | undefined {
  return error instanceof ApiError ? error.errors[field]?.[0] : undefined;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}
