// Auditor dashboard: numbers agree with the API and the map; history is shown as a
// chart + table with its definition; a pallet loaded now shows up after a refresh.
import { loginViaUi } from "./support/auth";
import { newPallet } from "./support/data";
import { account } from "./support/env";
import { expect, test } from "./support/fixtures";
import type { Dashboard } from "../src/api/types";
import type { Page } from "@playwright/test";

async function expectSummary(page: Page, totals: Dashboard["totals"]) {
  await expect(page.getByTestId("summary-storage")).toHaveText(String(totals.storage_locations));
  await expect(page.getByTestId("summary-occupied")).toHaveText(String(totals.occupied));
  await expect(page.getByTestId("summary-free")).toHaveText(String(totals.free));
  const percent = Math.round((totals.occupied / totals.storage_locations) * 100);
  await expect(page.getByTestId("summary-occupancy")).toHaveText(`${percent}%`);
}

test("dashboard numbers, 7-day history and its definition match the API and the map", async ({ page, api }) => {
  await loginViaUi(page, account("auditor"));
  await page.getByTestId("nav-dashboard").click();
  await expect(page.getByTestId("dashboard-page")).toBeVisible();
  const data = await api.auditor.dashboard();

  await expectSummary(page, data.totals);
  expect(data.totals.storage_locations).toBe(24); // 25 cells minus the transfer point

  await test.step("history table: 7 days, oldest first, same values as the API", async () => {
    expect(data.history).toHaveLength(7);
    const rows = page.getByTestId("history-row");
    await expect(rows).toHaveCount(7);
    for (const [index, point] of data.history.entries()) {
      const row = rows.nth(index);
      await expect(row).toHaveAttribute("data-date", point.date);
      await expect(row.locator("td").nth(1)).toHaveText(String(point.occupied));
      await expect(row.locator("td").nth(2)).toHaveText(String(point.free));
      expect(point.occupied + point.free).toBe(24);
    }
    await expect(rows.last().locator("td").first()).toHaveText("Today (live)");
    // Today's value is defined as the live count.
    expect(data.history.at(-1)!.occupied).toBe(data.totals.occupied);
  });

  await test.step("chart and explanation", async () => {
    const chart = page.getByTestId("occupancy-chart");
    await expect(chart).toBeVisible();
    expect(await chart.locator(".recharts-bar-rectangle").count()).toBeGreaterThanOrEqual(7);
    await expect(chart.getByText("Today", { exact: true })).toBeVisible();
    await expect(page.getByTestId("history-definition")).toHaveText(`Exact definition: ${data.definition}`);
    await expect(page.getByTestId("history-explanation")).toContainText("at the end of that day");
  });

  await test.step("the map shows the same occupancy", async () => {
    await page.getByTestId("nav-map").click();
    await expect(page.getByTestId("count-occupied")).toHaveText(String(data.totals.occupied));
    await expect(page.getByTestId("count-free")).toHaveText(String(data.totals.free));
  });
});

test("a pallet loaded now appears in stock, recent movements and the counts after refresh", async ({ page, api, cleanup }) => {
  const technician = account("technician");
  await loginViaUi(page, account("auditor"));
  await page.goto("/dashboard");
  await expect(page.getByTestId("dashboard-page")).toBeVisible();
  const before = await api.auditor.dashboard();
  await expectSummary(page, before.totals);

  const location = await api.technician.freeCell();
  const pallet = { ...newPallet(), location };
  cleanup.pallet(pallet.pallet_number);
  await api.technician.loadPallet(pallet);

  await page.getByTestId("dashboard-refresh").click();
  const after = await api.auditor.dashboard();
  expect(after.totals.occupied).toBe(before.totals.occupied + 1);
  await expectSummary(page, after.totals);
  await expect(page.getByTestId("history-row").last().locator("td").nth(1)).toHaveText(String(after.totals.occupied));

  await test.step("pallets in stock: listed, searchable, details without stock actions", async () => {
    const row = page.locator(`[data-testid="stock-item"][data-pallet="${pallet.pallet_number}"]`);
    await expect(row).toBeVisible();
    await expect(row).toContainText(location);
    await expect(row).toContainText(pallet.product_name);
    await expect(row.getByTestId("stock-days")).toHaveText("Today"); // loaded today = 0 days

    await page.getByTestId("pallet-search").fill(pallet.barcode);
    await expect(page.getByTestId("stock-item")).toHaveCount(1);
    await expect(page.getByTestId("pallet-count")).toHaveText(`Showing 1 of ${after.totals.occupied} pallets in stock`);

    await row.click();
    await expect(page.getByTestId("detail-pallet-number")).toHaveText(pallet.pallet_number);
    await expect(page.getByTestId("detail-loaded-by")).toHaveText(technician.username);
    await expect(page.getByTestId("details-unload")).toHaveCount(0);
    await page.getByTestId("details-close").click();
  });

  await test.step("recent movements: newest first", async () => {
    const newest = page.getByTestId("movement-item").first();
    await expect(newest).toContainText("Load");
    await expect(newest).toContainText(pallet.pallet_number);
    await expect(newest).toContainText(location);
    await expect(newest).toContainText(technician.username);
  });
});
