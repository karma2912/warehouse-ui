// Login, role-based navigation and session end, through the real login form.
import { rawRequest } from "./support/api";
import { account, ROLE_LABEL } from "./support/env";
import { fillLoginForm, loginViaUi, NAV_BY_ROLE } from "./support/auth";
import { expect, test } from "./support/fixtures";

const ALL_NAV = NAV_BY_ROLE.admin;

for (const role of ["technician", "auditor", "admin"] as const) {
  test(`${role} logs in and sees exactly the navigation for that role`, async ({ page }) => {
    const user = account(role);
    await loginViaUi(page, user);

    await expect(page).toHaveURL(/\/$/); // lands on the map
    await expect(page.getByTestId("warehouse-map")).toBeVisible();
    await expect(page.getByTestId("user-name")).toHaveText(user.username);
    await expect(page.getByTestId("user-role")).toHaveText(ROLE_LABEL[role]);

    for (const item of ALL_NAV) {
      const nav = page.getByTestId(item);
      if ((NAV_BY_ROLE[role] as readonly string[]).includes(item)) await expect(nav).toBeVisible();
      else await expect(nav).toHaveCount(0);
    }
  });
}

test("a wrong password is refused with a clear message and no session", async ({ page }) => {
  await page.goto("/login");
  await fillLoginForm(page, account("technician").username, "definitely-not-the-password-123");

  await expect(page.getByTestId("login-error")).toHaveText("Wrong username or password.");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId("user-badge")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("warehouse.session"))).toBeNull();
});

test("protected pages redirect to login, and logging in returns to the requested page", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await fillLoginForm(page, account("auditor").username, account("auditor").password);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("dashboard-page")).toBeVisible();
});

test("logout ends the session on the server and protected pages redirect to login", async ({ page }) => {
  await loginViaUi(page, account("admin"));
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem("warehouse.session") ?? "{}").token);
  expect(token).toBeTruthy();

  const logoutCall = page.waitForResponse((response) => response.url().endsWith("/api/auth/logout/"));
  await page.getByTestId("logout-button").click();
  expect((await logoutCall).status()).toBe(204);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId("login-submit")).toBeVisible();

  // The old token no longer works on the API (logout is not just a UI redirect).
  expect((await rawRequest("GET", "/api/auth/me/", { token })).status).toBe(401);
  for (const path of ["/users", "/dashboard", "/shuttle", "/"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
});
