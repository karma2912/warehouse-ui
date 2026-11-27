// Unique, recognisable test data. Every run creates its own records, so the suite
// works on a fresh database and on one that already has data (including earlier runs).
import { randomBytes } from "node:crypto";
import type { LoadRequest } from "../../src/api/types";

/** Prefix of every pallet number the suite creates (never the reserved PLT-DEMO-). */
export const E2E_PALLET_PREFIX = "E2E-";
/** Prefix of every user the suite creates. */
export const E2E_USER_PREFIX = "e2e_";

/** e.g. "MI5Q2K7A-3F9C": time-based (sortable, readable) plus random (no collisions). */
export function uniqueId(): string {
  return `${Date.now().toString(36)}-${randomBytes(2).toString("hex")}`.toUpperCase();
}

/** Load input with a fresh pallet number and barcode; `location` is filled in by the caller. */
export function newPallet(overrides: Partial<LoadRequest> = {}): Omit<LoadRequest, "location"> & Partial<LoadRequest> {
  const id = uniqueId();
  return {
    pallet_number: `${E2E_PALLET_PREFIX}${id}`,
    barcode: `E2EBC${id.replace("-", "")}`,
    product_name: `E2E test product ${id}`,
    quantity: 1 + Math.floor(Math.random() * 500),
    ...overrides,
  };
}

export function newUsername(): string {
  return `${E2E_USER_PREFIX}${uniqueId().toLowerCase().replace("-", "_")}`;
}

/**
 * A throwaway password that passes Django's validators (long, not common, not
 * numeric, unrelated to the username). Generated per run, never stored or printed.
 */
export function newPassword(): string {
  return `Pw-${randomBytes(12).toString("base64url")}-9z`;
}
