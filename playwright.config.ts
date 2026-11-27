import { defineConfig, devices } from "@playwright/test";
import { UI_BASE_URL } from "./e2e/support/env";

/**
 * End-to-end tests against an ALREADY RUNNING UI and API (the evaluator starts both),
 * so there is deliberately no `webServer` here. See README "E2E tests".
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",

  // The tests share one API and the demo accounts: run them one at a time.
  fullyParallel: false,
  workers: 1,
  retries: 0, // honest results: a flaky test shows up as a failure
  forbidOnly: !!process.env.CI,

  timeout: 60_000, // per test; a cold API or first Vite compile can be slow
  expect: { timeout: 10_000 },

  reporter: [
    ["list"],
    // Full JSON report (all tests, not only failures).
    ["json", { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "test-results/results.json" }],
    ["html", { open: "never", outputFolder: "playwright-report" }],
  ],

  use: {
    baseURL: UI_BASE_URL,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  // Chromium only. The phone-size test sets its own viewport inside this project.
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
