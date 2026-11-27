// Shuttle status page: every role sees the values stored in the database.
import { loginViaUi } from "./support/auth";
import { account } from "./support/env";
import { expect, test } from "./support/fixtures";

const STATUS_LABEL = { idle: "Idle", busy: "Busy", charging: "Charging", offline: "Offline" } as const;

for (const role of ["technician", "auditor", "admin"] as const) {
  test(`${role} sees the shuttle's identifier, status and battery from the API`, async ({ page, api }) => {
    const shuttle = await api[role].shuttle();

    await loginViaUi(page, account(role));
    await page.getByTestId("nav-shuttle").click();
    await expect(page).toHaveURL(/\/shuttle$/);

    await expect(page.getByTestId("shuttle-identifier")).toHaveText(shuttle.identifier);
    await expect(page.getByTestId("shuttle-status")).toHaveText(STATUS_LABEL[shuttle.status]);
    await expect(page.getByTestId("shuttle-battery")).toHaveText(`${shuttle.battery_percent}%`);
    await expect(page.getByRole("progressbar", { name: `Battery ${shuttle.battery_percent} percent` })).toHaveAttribute(
      "aria-valuenow",
      String(shuttle.battery_percent),
    );
    await expect(page.getByTestId("shuttle-error")).toHaveCount(0);
  });
}
