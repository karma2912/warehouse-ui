import { expect, type Page } from "@playwright/test";
import { ROLE_LABEL, type Account } from "./env";

/** Log in through the real login form and wait until the app shell shows the user. */
export async function loginViaUi(page: Page, user: Account): Promise<void> {
  await page.goto("/login");
  await fillLoginForm(page, user.username, user.password);
  await expect(page.getByTestId("user-role")).toHaveText(ROLE_LABEL[user.role]);
}

/** Fill and submit the login form without waiting for a particular outcome. */
export async function fillLoginForm(page: Page, username: string, password: string): Promise<void> {
  await page.getByTestId("login-username").fill(username);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("login-submit").click();
}

/** Navigation entries (test ids) each role should see, in display order. */
export const NAV_BY_ROLE = {
  technician: ["nav-map", "nav-shuttle"],
  auditor: ["nav-map", "nav-shuttle", "nav-dashboard"],
  admin: ["nav-map", "nav-shuttle", "nav-dashboard", "nav-users"],
} as const;
