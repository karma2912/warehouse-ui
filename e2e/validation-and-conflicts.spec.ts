// Failure scenarios of the Load workflow: invalid input, and conflicts with the
// current warehouse state (another session got there first, duplicate pallet number).
import type { Page, Request } from "@playwright/test";
import { loginViaUi } from "./support/auth";
import { newPallet } from "./support/data";
import { account } from "./support/env";
import { expect, test } from "./support/fixtures";
import { cell, expectOccupied, fillLoadForm, openLoadDialog } from "./support/map";

/** Count POSTs to the load endpoint, to prove the client blocked a submission. */
function countLoadRequests(page: Page) {
  const seen: Request[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/operations/load/")) seen.push(request);
  });
  return seen;
}

/** A field's error: MUI links the helper text to the input as its accessible description. */
async function expectFieldError(page: Page, testId: string, message: string) {
  const input = page.getByTestId(testId);
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAccessibleDescription(message);
}

test("load form blocks invalid input on the client with per-field messages", async ({ page, api }) => {
  await loginViaUi(page, account("technician"));
  const loadPosts = countLoadRequests(page);
  const location = await api.technician.freeCell();

  await openLoadDialog(page);
  await page.getByTestId("load-submit").click();
  await expectFieldError(page, "load-pallet-number", "Enter a pallet number.");
  await expectFieldError(page, "load-barcode", "Enter a barcode.");
  await expectFieldError(page, "load-product", "Enter the product name.");
  await expectFieldError(page, "load-quantity", "Enter a quantity.");
  await expectFieldError(page, "load-location", "Choose a destination.");

  const pallet = newPallet();
  const cases: [string, string][] = [
    ["0", "Must be at least 1."],
    ["2.5", "Whole number only (no decimals, signs or spaces)."],
    ["-3", "Whole number only (no decimals, signs or spaces)."],
    ["100001", "At most 100,000."],
  ];
  for (const [quantity, message] of cases) {
    await fillLoadForm(page, { ...pallet, quantity, location });
    await page.getByTestId("load-submit").click();
    await expectFieldError(page, "load-quantity", message);
  }

  await fillLoadForm(page, { pallet_number: "P 1", quantity: 5 });
  await page.getByTestId("load-submit").click();
  await expectFieldError(page, "load-pallet-number", "Must not contain spaces.");

  await fillLoadForm(page, { pallet_number: "PLT-DEMO-9999" });
  await page.getByTestId("load-submit").click();
  await expectFieldError(page, "load-pallet-number", "Numbers starting with PLT-DEMO- are reserved for demo data.");

  // Nothing reached the API, the dialog is still open, the cell is still free.
  expect(loadPosts).toHaveLength(0);
  await expect(page.getByTestId("load-dialog")).toBeVisible();
  expect((await api.admin.location(location)).state).toBe("free");
});

test("another session takes the cell just before submit: server refuses, no second pallet", async ({ page, api, cleanup }) => {
  const location = await api.technician.freeCell();
  const mine = { ...newPallet(), location };
  const theirs = { ...newPallet(), location };
  cleanup.pallet(mine.pallet_number);
  cleanup.pallet(theirs.pallet_number);

  await loginViaUi(page, account("technician"));
  await openLoadDialog(page);
  await fillLoadForm(page, mine);

  // Hold the map's next poll so this screen still believes the cell is free - the
  // stale-screen window that polling always has. (Without this, the 3 s poll may
  // notice the change first and the client check would catch it instead; that case
  // is covered by the next test.)
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  let markHeld!: () => void;
  const held = new Promise<void>((resolve) => (markHeld = resolve));
  await page.route(
    (url) => url.pathname === "/api/locations/",
    async (route) => {
      markHeld();
      await gate;
      await route.continue();
    },
  );
  await held; // the screen's last completed poll still showed the cell free

  await api.admin.loadPallet(theirs); // the "other session"

  const response = page.waitForResponse((r) => r.url().endsWith("/api/operations/load/"));
  await page.getByTestId("load-submit").click();
  expect((await response).status()).toBe(409);

  await expect(page.getByTestId("load-error")).toContainText(`Location ${location} is already occupied.`);
  await expect(page.getByTestId("load-error")).toContainText("choose another one");
  await expect(page.getByTestId("load-dialog")).toBeVisible(); // input kept for another try

  release();
  await page.unroute((url) => url.pathname === "/api/locations/");
  // The refreshed list marks the cell as taken instead of silently dropping it.
  await expect(page.getByTestId("load-location").locator(`option[value="${location}"]`)).toHaveText(
    `${location} (no longer free)`,
  );

  // Backend: exactly one pallet in the cell - the other session's - and mine was not created.
  const cellNow = await api.admin.location(location);
  expect(cellNow.pallet?.pallet_number).toBe(theirs.pallet_number);
  expect(await api.admin.palletsByNumber(mine.pallet_number)).toHaveLength(0);

  await page.getByTestId("load-cancel").click();
  await expectOccupied(page, location, theirs.pallet_number);
});

test("if the screen already knows the cell was taken, the client blocks the submit", async ({ page, api, cleanup }) => {
  const location = await api.technician.freeCell();
  const mine = { ...newPallet(), location };
  const theirs = { ...newPallet(), location };
  cleanup.pallet(mine.pallet_number);
  cleanup.pallet(theirs.pallet_number);

  await loginViaUi(page, account("technician"));
  const loadPosts = countLoadRequests(page);
  await openLoadDialog(page);
  await fillLoadForm(page, mine);

  await api.admin.loadPallet(theirs);
  // The next poll (≤ 3 s) updates the open dialog's destination list.
  await expect(page.getByTestId("load-location").locator(`option[value="${location}"]`)).toHaveText(
    `${location} (no longer free)`,
  );
  await page.getByTestId("load-submit").click();
  await expectFieldError(page, "load-location", `${location} is no longer free — choose another location.`);
  expect(loadPosts).toHaveLength(0);
  expect(await api.admin.palletsByNumber(mine.pallet_number)).toHaveLength(0);
});

test("another session swaps the pallet while the unload confirm is open: nothing unloaded, map refreshed", async ({
  page,
  api,
  cleanup,
}) => {
  const location = await api.technician.freeCell();
  const original = { ...newPallet(), location };
  const replacement = { ...newPallet(), location };
  cleanup.pallet(original.pallet_number);
  cleanup.pallet(replacement.pallet_number);
  const loaded = await api.technician.loadPallet(original);

  await loginViaUi(page, account("technician"));
  await expectOccupied(page, location, original.pallet_number);
  await cell(page, location).click();
  await expect(page.getByTestId("detail-pallet-number")).toHaveText(original.pallet_number);
  await page.getByTestId("details-unload").click();
  await expect(page.getByTestId("unload-dialog")).toContainText(`Unload pallet ${original.pallet_number}`);

  // The "other session": unloads the pallet and puts a different one in the same cell.
  await api.admin.unloadPallet(location, loaded.pallet.id);
  await api.admin.loadPallet(replacement);

  const response = page.waitForResponse((r) => r.url().endsWith("/api/operations/unload/"));
  await page.getByTestId("unload-confirm").click();
  expect((await response).status()).toBe(409);

  // A clear explanation instead of a raw error, and no way to retry the stale action.
  await expect(page.getByTestId("unload-error")).toHaveText(
    `Location ${location} now holds a different pallet (${replacement.pallet_number}). ` +
      "Refresh and try again. The map has been refreshed.",
  );
  await expect(page.getByTestId("unload-confirm")).toHaveCount(0);
  await page.getByTestId("unload-cancel").click();
  await expect(page.getByTestId("unload-dialog")).toBeHidden();
  await expectOccupied(page, location, replacement.pallet_number);

  // Backend: the replacement pallet was not touched.
  const cellNow = await api.admin.location(location);
  expect(cellNow.pallet?.pallet_number).toBe(replacement.pallet_number);
  expect((await api.admin.inStockPallet(replacement.pallet_number))?.location).toBe(location);
});

test("a pallet number that is already in stock is rejected with a clear message", async ({ page, api, cleanup }) => {
  const [first, second] = await api.technician.freeCells(2);
  const existing = { ...newPallet(), location: first };
  cleanup.pallet(existing.pallet_number);
  await api.technician.loadPallet(existing);

  await loginViaUi(page, account("technician"));
  await openLoadDialog(page);
  // Same pallet number, different barcode and cell.
  await fillLoadForm(page, { ...newPallet(), pallet_number: existing.pallet_number, location: second });
  await page.getByTestId("load-submit").click();

  await expect(page.getByTestId("load-error")).toHaveText(
    `Pallet number '${existing.pallet_number}' is already in stock. A pallet with this number is already in the warehouse.`,
  );
  await expectFieldError(page, "load-pallet-number", `Pallet number '${existing.pallet_number}' is already in stock.`);
  await expect(page.getByTestId("load-dialog")).toBeVisible();

  // Backend: still one in-stock pallet with that number, and the second cell is still free.
  const sameNumber = await api.admin.palletsByNumber(existing.pallet_number);
  expect(sameNumber.filter((p) => p.status === "in_stock").map((p) => p.location)).toEqual([first]);
  expect((await api.admin.location(second)).state).toBe("free");
  await expect(cell(page, second)).toHaveAttribute("data-state", "free");
});
