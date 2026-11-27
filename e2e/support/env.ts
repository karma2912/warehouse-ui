// Test configuration, read from environment variables only.
//
// For local runs you may put the values in an UNCOMMITTED `.env.e2e` file at the
// repository root (see `.env.e2e.example`). Real environment variables always win, so
// the evaluator's values are never overridden by a local file.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import type { Role } from "../../src/api/types";

const localEnvFile = fileURLToPath(new URL("../../.env.e2e", import.meta.url));
if (existsSync(localEnvFile)) {
  for (const [name, value] of Object.entries(parseEnv(readFileSync(localEnvFile, "utf8")))) {
    if (process.env[name] === undefined) process.env[name] = value;
  }
}

const stripSlash = (url: string) => url.replace(/\/+$/, "");

/** The UI under test (the evaluator starts it; Playwright never starts a server). */
export const UI_BASE_URL = stripSlash(process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173");

/** The API, for preparing data and checking the backend directly. */
export const API_BASE_URL = stripSlash(
  process.env.API_BASE_URL ||
    process.env.VITE_API_BASE_URL ||
    process.env.REACT_APP_API_BASE_URL ||
    "http://127.0.0.1:8000",
);

export interface Account {
  role: Role;
  username: string;
  password: string;
}

const ROLES: Role[] = ["admin", "auditor", "technician"];

/** The six EVAL_* names, e.g. EVAL_ADMIN_USERNAME / EVAL_ADMIN_PASSWORD. */
const variableNames = (role: Role) => ({
  username: `EVAL_${role.toUpperCase()}_USERNAME`,
  password: `EVAL_${role.toUpperCase()}_PASSWORD`,
});

/** Names of the EVAL_* variables that are not set (empty counts as missing). */
export function missingCredentialVariables(): string[] {
  return ROLES.flatMap((role) => Object.values(variableNames(role))).filter((name) => !process.env[name]);
}

/**
 * The demo account for a role. Throws (listing every missing variable) instead of
 * skipping tests, so a misconfigured run can't look like a passing one.
 */
export function account(role: Role): Account {
  const missing = missingCredentialVariables();
  if (missing.length > 0) {
    throw new Error(
      `Missing environment variable(s): ${missing.join(", ")}. ` +
        "Set all six EVAL_* variables to the demo accounts that seed_demo created (see README, 'E2E tests').",
    );
  }
  const names = variableNames(role);
  return { role, username: process.env[names.username]!, password: process.env[names.password]! };
}

export const ROLE_LABEL: Record<Role, string> = { admin: "Admin", auditor: "Auditor", technician: "Technician" };
