// Role restrictions: hidden in the UI AND refused by the API (the real guard).
import { rawRequest } from "./support/api";
import { loginViaUi } from "./support/auth";
import { newPallet } from "./support/data";
import { account } from "./support/env";
import { expect, test } from "./support/fixtures";
import { cell } from "./support/map";

test("auditor: read-only map and details, no user admin; the API refuses stock changes", async ({ page, api, cleanup }) => {
  const [occupiedCode, freeCode] = await api.technician.freeCells(2);
  const pallet = { ...newPallet(), location: occupiedCode };
  cleanup.pallet(pallet.pallet_number);
  const loaded = await api.technician.loadPallet(pallet);

  await loginViaUi(page, account("auditor"));

  await test.step("UI: no stock controls", async () => {
    await expect(cell(page, occupiedCode)).toHaveAttribute("data-state", "occupied");
    await expect(page.getByTestId("load-button")).toHaveCount(0);

    await cell(page, occupiedCode).click(); // details are visible to every role
    await expect(page.getByTestId("detail-pallet-number")).toHaveText(pallet.pallet_number);
    await expect(page.getByTestId("details-movements")).toBeVisible();
    await expect(page.getByTestId("details-unload")).toHaveCount(0);
    await page.getByTestId("details-close").click();

    await cell(page, freeCode).click();
    await expect(page.getByTestId("details-free")).toBeVisible();
    await expect(page.getByTestId("details-load-here")).toHaveCount(0);
    await page.getByTestId("details-close").click();
  });

  await test.step("UI: user administration is forbidden", async () => {
    await expect(page.getByTestId("nav-users")).toHaveCount(0);
    await page.goto("/users");
    await expect(page.getByTestId("forbidden-page")).toBeVisible();
    await expect(page.getByTestId("users-page")).toHaveCount(0);
  });

  await test.step("API: auditor load / unload / user admin are 403 and change nothing", async () => {
    const load = await api.auditor.call("POST", "/api/operations/load/", { ...newPallet(), location: freeCode });
    expect(load.status).toBe(403);
    expect((await api.admin.location(freeCode)).state).toBe("free");

    const unload = await api.auditor.call("POST", "/api/operations/unload/", {
      location: occupiedCode,
      pallet_id: loaded.pallet.id,
    });
    expect(unload.status).toBe(403);
    expect((await api.admin.location(occupiedCode)).pallet?.id).toBe(loaded.pallet.id);

    expect((await api.auditor.call("GET", "/api/users/")).status).toBe(403);
    // ...but the dashboard is the auditor's job.
    expect((await api.auditor.call("GET", "/api/dashboard/")).status).toBe(200);
  });
});

test("technician: dashboard and user admin are forbidden in the UI and the API", async ({ page, api }) => {
  await loginViaUi(page, account("technician"));
  for (const path of ["/dashboard", "/users"]) {
    await page.goto(path);
    await expect(page.getByTestId("forbidden-page")).toBeVisible();
  }
  await expect(page.getByTestId("dashboard-page")).toHaveCount(0);
  await expect(page.getByTestId("users-page")).toHaveCount(0);

  expect((await api.technician.call("GET", "/api/dashboard/")).status).toBe(403);
  expect((await api.technician.call("GET", "/api/users/")).status).toBe(403);
  const create = await api.technician.call("POST", "/api/users/", {
    username: "e2e_should_not_exist",
    password: "Irrelevant-Password-123",
    role: "admin",
  });
  expect(create.status).toBe(403);
  expect(await api.admin.userByName("e2e_should_not_exist")).toBeUndefined();
});

test("without a token the API answers 401 for every protected endpoint", async () => {
  for (const path of ["/api/locations/", "/api/pallets/", "/api/shuttle/", "/api/dashboard/", "/api/users/"]) {
    expect((await rawRequest("GET", path)).status, path).toBe(401);
  }
  expect((await rawRequest("POST", "/api/operations/load/", { body: { ...newPallet(), location: "B2" } })).status).toBe(401);
  expect((await rawRequest("GET", "/health/")).status).toBe(200); // readiness check stays public
});
