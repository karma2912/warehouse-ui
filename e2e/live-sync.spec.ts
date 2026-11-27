// Brief: changes made in another session must appear within five seconds.
// Two separate browser contexts = two independent sessions (own storage, own token).
import { loginViaUi } from "./support/auth";
import { newPallet } from "./support/data";
import { account } from "./support/env";
import { expect, test } from "./support/fixtures";
import { expectFree, expectOccupied, loadViaUi, unloadViaUi } from "./support/map";

const WITHIN_FIVE_SECONDS = 5_000;

test("a technician's load and unload appear on an auditor's open map within 5 s", async ({ browser, api, cleanup }) => {
  const location = await api.technician.freeCell();
  const pallet = { ...newPallet(), location };
  cleanup.pallet(pallet.pallet_number);

  const technicianContext = await browser.newContext();
  const auditorContext = await browser.newContext();
  try {
    const technicianPage = await technicianContext.newPage();
    const auditorPage = await auditorContext.newPage();
    await loginViaUi(technicianPage, account("technician"));
    await loginViaUi(auditorPage, account("auditor"));
    await expectFree(auditorPage, location);
    const occupiedBefore = Number(await auditorPage.getByTestId("count-occupied").textContent());

    await loadViaUi(technicianPage, pallet); // returns once the technician sees success
    await expectOccupied(auditorPage, location, pallet.pallet_number, WITHIN_FIVE_SECONDS);
    await expect(auditorPage.getByTestId("count-occupied")).toHaveText(String(occupiedBefore + 1));

    await unloadViaUi(technicianPage, location, pallet.pallet_number);
    await expectFree(auditorPage, location, WITHIN_FIVE_SECONDS);
    await expect(auditorPage.getByTestId("count-occupied")).toHaveText(String(occupiedBefore));
  } finally {
    await technicianContext.close();
    await auditorContext.close();
  }
});
