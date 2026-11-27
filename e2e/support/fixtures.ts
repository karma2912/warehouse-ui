// Shared fixtures: API sessions for the three demo roles, and a per-test cleanup list.
//
// Cleanup runs in the fixture's teardown, i.e. also when the test fails or times
// out, so one broken test can't leave pallets that make the next test fail.
import { test as base } from "@playwright/test";
import { ApiClient, deactivateIfActive, unloadIfInStock } from "./api";

export interface Cleanup {
  /** Unload this pallet after the test if it is still in stock (register BEFORE creating it). */
  pallet(palletNumber: string): void;
  /** Remove access for this user after the test if still active. */
  user(username: string): void;
}

interface WorkerFixtures {
  api: { admin: ApiClient; auditor: ApiClient; technician: ApiClient };
}

export const test = base.extend<{ cleanup: Cleanup }, WorkerFixtures>({
  // One API login per role per worker (each login creates a token; no need for more).
  api: [
    async ({}, use) => {
      const sessions = {
        admin: await ApiClient.login("admin"),
        auditor: await ApiClient.login("auditor"),
        technician: await ApiClient.login("technician"),
      };
      await use(sessions);
      await Promise.all(Object.values(sessions).map((session) => session.logout()));
    },
    { scope: "worker" },
  ],

  cleanup: async ({ api }, use) => {
    const pallets: string[] = [];
    const users: string[] = [];
    await use({ pallet: (number) => pallets.push(number), user: (name) => users.push(name) });
    // A failure here fails the test: leftovers must be visible, not silently ignored.
    await unloadIfInStock(api.admin, pallets);
    await deactivateIfActive(api.admin, users);
  },
});

export { expect } from "@playwright/test";
