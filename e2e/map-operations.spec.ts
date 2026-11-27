// The technician's core workflow: load a pallet into a free cell, inspect it, unload it.
// Every step is checked in the UI AND against the API (the source of truth).
import { loginViaUi } from "./support/auth";
import { newPallet } from "./support/data";
import { account } from "./support/env";
import { expect, test } from "./support/fixtures";
import { cell, expectFree, expectOccupied, loadViaUi, unloadViaUi } from "./support/map";

test("technician loads a pallet via the dialog, sees its details, then unloads it", async ({ page, api, cleanup }) => {
  const technician = account("technician");
  const location = await api.technician.freeCell(); // discovered, not assumed
  const pallet = { ...newPallet(), location };
  cleanup.pallet(pallet.pallet_number);

  await loginViaUi(page, technician);
  const occupiedBefore = Number(await page.getByTestId("count-occupied").textContent());
  await expect(cell(page, location)).toHaveAttribute("data-state", "free");

  await test.step("load", async () => {
    await loadViaUi(page, pallet);
    await expectOccupied(page, location, pallet.pallet_number);
    await expect(page.getByTestId("count-occupied")).toHaveText(String(occupiedBefore + 1));
  });

  const stored = await test.step("backend has the pallet in that cell", async () => {
    const inStock = await api.admin.inStockPallet(pallet.pallet_number);
    expect(inStock).toMatchObject({
      status: "in_stock",
      location,
      barcode: pallet.barcode,
      product_name: pallet.product_name,
      quantity: pallet.quantity,
      loaded_by: technician.username,
    });
    return inStock!;
  });

  await test.step("details panel shows the stored pallet and its load movement", async () => {
    await cell(page, location).click();
    const panel = page.getByTestId("details-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: `Location ${location}` })).toBeVisible();
    await expect(page.getByTestId("detail-pallet-number")).toHaveText(pallet.pallet_number);
    await expect(page.getByTestId("detail-barcode")).toHaveText(pallet.barcode);
    await expect(page.getByTestId("detail-product")).toHaveText(pallet.product_name);
    await expect(page.getByTestId("detail-quantity")).toHaveText(String(pallet.quantity));
    await expect(page.getByTestId("detail-location")).toHaveText(location);
    await expect(page.getByTestId("detail-loaded-by")).toHaveText(technician.username);
    await expect(page.getByTestId("details-movements")).toContainText(`Loaded to ${location}`);
    await page.getByTestId("details-close").click();
    await expect(panel).toBeHidden();
  });

  await test.step("unload", async () => {
    await unloadViaUi(page, location, pallet.pallet_number);
    await expectFree(page, location);
    await expect(page.getByTestId("count-occupied")).toHaveText(String(occupiedBefore));
  });

  await test.step("backend: pallet left stock and both movements are recorded", async () => {
    const detail = await api.admin.pallet(stored.id);
    expect(detail).toMatchObject({ status: "unloaded", location: null, unloaded_by: technician.username });
    expect(detail.unloaded_at).toBeTruthy();
    // Newest first: the unload, then the load, both for this cell and by this user.
    expect(detail.movements.map((m) => [m.type, m.location, m.user])).toEqual([
      ["unload", location, technician.username],
      ["load", location, technician.username],
    ]);
    expect((await api.admin.location(location)).state).toBe("free");
  });
});

test("map shows all 25 locations, a legend, and A1 as a non-actionable transfer point", async ({ page, api }) => {
  await loginViaUi(page, account("technician"));
  const apiLocations = await api.technician.locations();

  // Every cell is present with the same state as the API reports.
  for (const location of apiLocations) {
    await expect(cell(page, location.code)).toHaveAttribute("data-state", location.state);
  }
  const occupied = apiLocations.filter((l) => l.state === "occupied").length;
  await expect(page.getByTestId("count-occupied")).toHaveText(String(occupied));
  await expect(page.getByTestId("count-free")).toHaveText(String(24 - occupied));

  const legend = page.getByTestId("map-legend");
  await expect(legend).toContainText("Free");
  await expect(legend).toContainText("Occupied");
  await expect(legend).toContainText("Transfer point (A1)");

  // A1: its own state, text label (not colour only), not a button, no details on click.
  const a1 = cell(page, "A1");
  await expect(a1).toHaveAttribute("data-state", "transfer");
  await expect(a1).toHaveAttribute("role", "img");
  await expect(a1).toHaveAccessibleName("A1, transfer point");
  await expect(a1).toContainText("Transfer");
  await a1.click();
  await expect(page.getByTestId("details-panel")).toHaveCount(0);

  // Storage cells carry their state as text too.
  const free = apiLocations.find((l) => l.state === "free");
  if (free) await expect(cell(page, free.code)).toContainText("Free");
});
