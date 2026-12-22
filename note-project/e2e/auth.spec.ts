import type { Page } from "@playwright/test";
import { expect, expectDashboard, newUser, signUp, test } from "./fixtures";

async function submitLogin(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function logOut(page: Page) {
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL("/authenticate");
  await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
}

async function expectLoggedOut(page: Page) {
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/authenticate");
  await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
}

test("signs up, logs out and logs in again", async ({ page }) => {
  const user = newUser();

  await signUp(page, user);
  await page.reload();
  await expectDashboard(page);

  await logOut(page);
  await expectLoggedOut(page);

  await submitLogin(page, user.email, user.password);
  await expectDashboard(page);
});

test("rejects a wrong password", async ({ page }) => {
  const user = newUser();
  await signUp(page, user);
  await logOut(page);

  await submitLogin(page, user.email, "WrongPassword123!");

  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await expect(page).toHaveURL("/authenticate");
  await expectLoggedOut(page);
});

test("recovers from failed sign up and login requests", async ({ page, context }) => {
  const user = newUser();
  await page.goto("/authenticate?mode=signup");
  await page.getByLabel("Name").fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);

  await context.setOffline(true);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Could not create the account.")).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Create account" }).click();
  await expectDashboard(page);

  await logOut(page);
  await context.setOffline(true);
  await submitLogin(page, user.email, user.password);
  await expect(page.getByText("Could not sign in.")).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expectDashboard(page);
});

test("redirects logged-out users from the dashboard", async ({ page }) => {
  await expectLoggedOut(page);
});
