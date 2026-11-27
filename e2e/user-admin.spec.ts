// User administration end to end: an admin creates a user, and the effects of removing
// access / restoring it / resetting the password are checked in that user's own session.
import type { Page } from "@playwright/test";
import { loginRequest } from "./support/api";
import { fillLoginForm, loginViaUi } from "./support/auth";
import { newPassword, newUsername } from "./support/data";
import { account, type Account } from "./support/env";
import { expect, test } from "./support/fixtures";

const userRow = (page: Page, username: string) => page.locator(`[data-testid="user-row"][data-username="${username}"]`);

async function confirmAccessChange(page: Page, username: string, action: "Remove access" | "Restore access") {
  const row = userRow(page, username);
  await expect(row.getByTestId("action-access")).toHaveText(action);
  await row.getByTestId("action-access").click();
  await expect(page.getByTestId("access-dialog")).toContainText(username);
  await page.getByTestId("access-confirm").click();
  const done = action === "Remove access" ? `Access removed for ${username}.` : `Access restored for ${username}.`;
  await expect(page.getByTestId("toast")).toHaveText(done);
  await expect(row.getByTestId("user-status-cell")).toHaveText(action === "Remove access" ? "Access removed" : "Active");
}

test("admin creates a technician, removes and restores access, resets the password", async ({ page, browser, api, cleanup }) => {
  const created: Account = { role: "technician", username: newUsername(), password: newPassword() };
  cleanup.user(created.username);

  await loginViaUi(page, account("admin"));
  await page.getByTestId("nav-users").click();
  await expect(page.getByTestId("users-page")).toBeVisible();

  await test.step("create the user", async () => {
    await page.getByTestId("create-user-button").click();
    await page.getByTestId("create-username").fill(created.username);
    await page.getByTestId("create-role").selectOption("technician");
    await page.getByTestId("password-input").fill(created.password);
    await page.getByTestId("password-confirm").fill(created.password);
    await page.getByTestId("create-user-submit").click();
    await expect(page.getByTestId("toast")).toHaveText(`User ${created.username} created as technician.`);
    await expect(userRow(page, created.username).getByTestId("user-role-cell")).toHaveText("Technician");
    await expect(userRow(page, created.username).getByTestId("user-status-cell")).toHaveText("Active");
    expect(await api.admin.userByName(created.username)).toMatchObject({ role: "technician", is_active: true });
  });

  // The new user's own browser session.
  const userContext = await browser.newContext();
  try {
    const userPage = await userContext.newPage();

    await test.step("the new user can log in and operate stock", async () => {
      await loginViaUi(userPage, created);
      await expect(userPage.getByTestId("load-button")).toBeVisible();
    });

    await test.step("removing access ends their open session and blocks login", async () => {
      await confirmAccessChange(page, created.username, "Remove access");
      expect(await api.admin.userByName(created.username)).toMatchObject({ is_active: false });

      // Their map polls every 3 s; the next request is refused and the app returns to login.
      await expect(userPage).toHaveURL(/\/login$/);
      await expect(userPage.getByTestId("login-message")).toHaveText("Your session has ended. Please log in again.");

      await fillLoginForm(userPage, created.username, created.password);
      await expect(userPage.getByTestId("login-error")).toHaveText(
        "This account has been deactivated. Contact an administrator.",
      );
      expect((await loginRequest(created.username, created.password)).status).toBe(403);
    });

    await test.step("restoring access lets them log in again", async () => {
      await confirmAccessChange(page, created.username, "Restore access");
      await fillLoginForm(userPage, created.username, created.password);
      await expect(userPage.getByTestId("user-name")).toHaveText(created.username);
    });

    const newPass = newPassword();
    await test.step("resetting the password ends their session; only the new password works", async () => {
      await userRow(page, created.username).getByTestId("action-password").click();
      await expect(page.getByTestId("password-dialog")).toContainText(created.username);
      await page.getByTestId("password-input").fill(newPass);
      await page.getByTestId("password-confirm").fill(newPass);
      await page.getByTestId("password-submit").click();
      await expect(page.getByTestId("toast")).toHaveText(`Password for ${created.username} reset. They must log in again.`);

      await expect(userPage).toHaveURL(/\/login$/);
      await expect(userPage.getByTestId("login-message")).toHaveText("Your session has ended. Please log in again.");

      await fillLoginForm(userPage, created.username, created.password);
      await expect(userPage.getByTestId("login-error")).toHaveText("Wrong username or password.");
      await loginViaUi(userPage, { ...created, password: newPass });
    });

    await test.step("finally remove access again (users are never deleted)", async () => {
      await confirmAccessChange(page, created.username, "Remove access");
      expect(await api.admin.userByName(created.username)).toMatchObject({ is_active: false });
      expect((await loginRequest(created.username, newPass)).status).toBe(403);
    });
  } finally {
    await userContext.close();
  }
});

test("admin cannot change their own role or access (UI disabled, API refuses)", async ({ page, api }) => {
  const admin = account("admin");
  await loginViaUi(page, admin);
  await page.goto("/users");

  const own = userRow(page, admin.username);
  await expect(own).toContainText("(you)");
  await expect(own.getByTestId("action-role")).toBeDisabled();
  await expect(own.getByTestId("action-access")).toBeDisabled();
  await expect(own.getByTestId("action-password")).toBeEnabled(); // own password may be changed

  // The disabled button explains why (tooltip on its wrapper).
  await own.getByTestId("action-role").locator("xpath=..").hover();
  await expect(page.getByRole("tooltip")).toHaveText("You can't change your own role or access. Ask another admin.");

  // The API enforces it too: 409, whichever rule (own account / last active admin) hits first.
  const me = await api.admin.userByName(admin.username);
  for (const change of [{ is_active: false }, { role: "auditor" }]) {
    const response = await api.admin.call<{ code: string }>("PATCH", `/api/users/${me!.id}/`, change);
    expect(response.status).toBe(409);
    expect(["cannot_change_own_access", "last_active_admin"]).toContain(response.body.code);
  }
  expect(await api.admin.userByName(admin.username)).toMatchObject({ role: "admin", is_active: true });
});
