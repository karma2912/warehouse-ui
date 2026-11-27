// Runs once before the suite: checks the configuration and that both servers are up,
// so a misconfigured run fails with one clear message instead of 25 confusing ones.
// It does NOT start any server (the evaluator starts the UI and the API).
import { ApiClient, deactivateIfActive, unloadIfInStock } from "./support/api";
import { E2E_PALLET_PREFIX, E2E_USER_PREFIX } from "./support/data";
import { API_BASE_URL, UI_BASE_URL, account, missingCredentialVariables } from "./support/env";
import type { Pallet } from "../src/api/types";

async function reachable(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    return response.ok ? null : `HTTP ${response.status}`;
  } catch (error) {
    return (error as Error).message;
  }
}

export default async function globalSetup(): Promise<void> {
  const missing = missingCredentialVariables();
  if (missing.length > 0) {
    throw new Error(
      `Missing environment variable(s): ${missing.join(", ")}.\n` +
        "The E2E tests log in as the three demo accounts. Set EVAL_ADMIN_USERNAME/PASSWORD, " +
        "EVAL_AUDITOR_USERNAME/PASSWORD and EVAL_TECHNICIAN_USERNAME/PASSWORD to the values used " +
        "when running `python manage.py seed_demo` in the API.",
    );
  }

  const apiProblem = await reachable(`${API_BASE_URL}/health/`);
  if (apiProblem) throw new Error(`API not ready at ${API_BASE_URL}/health/ (${apiProblem}). Set API_BASE_URL.`);
  const uiProblem = await reachable(UI_BASE_URL);
  if (uiProblem) throw new Error(`UI not reachable at ${UI_BASE_URL} (${uiProblem}). Set UI_BASE_URL / BASE_URL.`);

  // Each demo account must work (wrong EVAL_* values vs the seeded ones is a setup error).
  const sessions: Partial<Record<string, ApiClient>> = {};
  for (const role of ["admin", "auditor", "technician"] as const) {
    try {
      sessions[role] = await ApiClient.login(role);
    } catch (error) {
      throw new Error(
        `${(error as Error).message}\nDid seed_demo run with the same EVAL_${role.toUpperCase()}_* values ` +
          `(username "${account(role).username}")?`,
      );
    }
    if (sessions[role]!.user.role !== role) {
      throw new Error(`Account "${sessions[role]!.user.username}" has role ${sessions[role]!.user.role}, expected ${role}.`);
    }
  }

  // Safety net for an earlier run that was killed before its cleanup ran. Normally
  // this finds nothing (each test cleans up after itself); it reports what it did.
  const admin = sessions.admin!;
  const leftovers = await admin.call<Pallet[]>("GET", `/api/pallets/?status=in_stock&search=${E2E_PALLET_PREFIX}&limit=500`);
  const leftoverPallets = (leftovers.body ?? [])
    .filter((pallet) => pallet.pallet_number.startsWith(E2E_PALLET_PREFIX))
    .map((pallet) => pallet.pallet_number);
  const unloaded = await unloadIfInStock(admin, leftoverPallets);
  const leftoverUsers = (await admin.users())
    .filter((user) => user.username.startsWith(E2E_USER_PREFIX) && user.is_active)
    .map((user) => user.username);
  const deactivated = await deactivateIfActive(admin, leftoverUsers);
  console.log(
    `[e2e] UI ${UI_BASE_URL} · API ${API_BASE_URL} · leftovers from earlier runs: ` +
      `${unloaded.length} pallet(s) unloaded, ${deactivated.length} user(s) deactivated`,
  );

  await Promise.all(Object.values(sessions).map((session) => session!.logout()));
}
