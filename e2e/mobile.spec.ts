// Phone-size layout (375 × 812, touch) in the same Chromium project.
import { loginViaUi } from "./support/auth";
import { newPallet } from "./support/data";
import { account } from "./support/env";
import { expect, test } from "./support/fixtures";
import { cell } from "./support/map";

const WIDTH = 375;
const HEIGHT = 812;

test.use({ viewport: { width: WIDTH, height: HEIGHT }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

test("phone: map fits without horizontal scroll, cells are tappable, details open as a bottom sheet", async ({ page, api, cleanup }) => {
  const location = await api.technician.freeCell();
  const pallet = { ...newPallet(), location };
  cleanup.pallet(pallet.pallet_number);
  await api.technician.loadPallet(pallet);

  await loginViaUi(page, account("technician"));
  await expect(page.getByTestId("warehouse-map")).toBeVisible();

  // No horizontal scrolling.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);

  // All 25 cells are fully inside the screen width and big enough to tap (≥ 44 px).
  for (const column of "ABCDE") {
    for (const row of [1, 2, 3, 4, 5]) {
      const box = await cell(page, `${column}${row}`).boundingBox();
      expect(box, `${column}${row}`).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(WIDTH);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
  }

  await cell(page, location).tap();
  const sheet = page.getByTestId("details-panel");
  await expect(sheet).toBeVisible();
  await expect(page.getByTestId("detail-pallet-number")).toHaveText(pallet.pallet_number);
  await expect(page.getByTestId("details-unload")).toBeVisible();
  // Bottom sheet: full width, attached to the bottom edge.
  await expect
    .poll(async () => {
      const box = await sheet.boundingBox();
      return box && { left: Math.round(box.x), width: Math.round(box.width), bottom: Math.round(box.y + box.height) };
    })
    .toEqual({ left: 0, width: WIDTH, bottom: HEIGHT });
  await page.getByTestId("details-close").tap();
  await expect(sheet).toBeHidden();
});

test("phone: navigation through the menu drawer", async ({ page }) => {
  await loginViaUi(page, account("auditor"));
  // Desktop buttons are replaced by a menu.
  await expect(page.getByTestId("nav-shuttle")).toHaveCount(0);

  await page.getByRole("button", { name: "Open navigation" }).tap();
  await page.getByTestId("nav-shuttle").tap();
  await expect(page).toHaveURL(/\/shuttle$/);
  await expect(page.getByTestId("shuttle-card")).toBeVisible();
  await expect(page.getByTestId("nav-shuttle")).toHaveCount(0); // drawer closed after choosing

  await page.getByRole("button", { name: "Open navigation" }).tap();
  await page.getByTestId("nav-dashboard").tap();
  await expect(page.getByTestId("dashboard-page")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
});
