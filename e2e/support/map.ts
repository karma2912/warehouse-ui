// UI helpers for the warehouse map page.
import { expect, type Page } from "@playwright/test";
import type { LoadRequest } from "../../src/api/types";

export const cell = (page: Page, code: string) => page.getByTestId(`cell-${code}`);

/** Open the Load dialog from the "Load pallet" button. */
export async function openLoadDialog(page: Page) {
  await page.getByTestId("load-button").click();
  const dialog = page.getByTestId("load-dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Fill the Load form. Quantity is typed as text, exactly like a user would. */
export async function fillLoadForm(page: Page, values: Partial<Record<keyof LoadRequest, string | number>>) {
  if (values.pallet_number !== undefined) await page.getByTestId("load-pallet-number").fill(String(values.pallet_number));
  if (values.barcode !== undefined) await page.getByTestId("load-barcode").fill(String(values.barcode));
  if (values.product_name !== undefined) await page.getByTestId("load-product").fill(String(values.product_name));
  if (values.quantity !== undefined) await page.getByTestId("load-quantity").fill(String(values.quantity));
  if (values.location !== undefined) await page.getByTestId("load-location").selectOption(String(values.location));
}

/** Load a pallet through the dialog and wait for the success toast. */
export async function loadViaUi(page: Page, pallet: LoadRequest) {
  await openLoadDialog(page);
  await fillLoadForm(page, pallet);
  await page.getByTestId("load-submit").click();
  await expect(page.getByTestId("toast")).toHaveText(`Pallet ${pallet.pallet_number} loaded to ${pallet.location}`);
  await expect(page.getByTestId("load-dialog")).toBeHidden();
}

/** Unload the pallet in `code` via its details panel and the confirmation dialog. */
export async function unloadViaUi(page: Page, code: string, palletNumber: string) {
  await cell(page, code).click();
  await expect(page.getByTestId("detail-pallet-number")).toHaveText(palletNumber);
  await page.getByTestId("details-unload").click();
  const dialog = page.getByTestId("unload-dialog");
  await expect(dialog).toContainText(`Unload pallet ${palletNumber}`);
  await page.getByTestId("unload-confirm").click();
  await expect(page.getByTestId("toast")).toHaveText(
    `Pallet ${palletNumber} unloaded from ${code} — returned to A1 and left stock`,
  );
  await expect(dialog).toBeHidden();
}

/** Wait until the map shows `code` as occupied by `palletNumber` (timeout configurable). */
export async function expectOccupied(page: Page, code: string, palletNumber: string, timeout?: number) {
  await expect(cell(page, code)).toHaveAttribute("data-state", "occupied", { timeout });
  await expect(page.getByTestId(`cell-${code}-pallet`)).toHaveText(palletNumber, { timeout });
}

export async function expectFree(page: Page, code: string, timeout?: number) {
  await expect(cell(page, code)).toHaveAttribute("data-state", "free", { timeout });
  await expect(page.getByTestId(`cell-${code}-pallet`)).toHaveCount(0, { timeout });
}
