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

test("stays logged in when logout fails", async ({ page, context }) => {
  await signUp(page, newUser());
  const logoutButton = page.getByRole("button", { name: "Logout" });
  const error = page.getByText("Could not log out.");

  await context.setOffline(true);
  await logoutButton.click();
  await expect(error).toBeVisible();
  await expect(logoutButton).toBeEnabled();
  await context.setOffline(false);

  await page.route("**/api/auth/sign-out", (route) => route.fulfill({ status: 500, json: {} }));
  await logoutButton.click();
  await expect(error).toBeVisible();
  await page.unroute("**/api/auth/sign-out");
  await page.reload();
  await expectDashboard(page);

  await logOut(page);
  await expectLoggedOut(page);
});

test("redirects logged-out users from the dashboard", async ({ page }) => {
  await expectLoggedOut(page);
});

test("switches between sign up and login", async ({ page }) => {
  const user = newUser();
  await page.goto("/authenticate");
  await submitLogin(page, user.email, user.password);
  const error = page.getByText("Invalid email or password");
  await expect(error).toBeVisible();

  await page.getByRole("link", { name: "Sign up" }).click();
  await expect(page).toHaveURL("/authenticate?mode=signup");
  await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  await expect(page.getByLabel("Name")).toBeVisible();
  await expect(error).toBeHidden();
  await expect(page.getByLabel("Email")).toHaveValue(user.email);

  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
  await expect(page.getByLabel("Name")).toBeHidden();
});

test("rejects a sign up with an email that is already used", async ({ page }) => {
  const user = newUser();
  await signUp(page, user);
  await logOut(page);

  await page.goto("/authenticate?mode=signup");
  await page.getByLabel("Name").fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByText("User already exists")).toBeVisible();
  await expectLoggedOut(page);
});

test("redirects logged-in users to the dashboard", async ({ page }) => {
  await signUp(page, newUser());

  for (const url of ["/authenticate", "/authenticate?mode=signup"]) {
    await page.goto(url);
    await expectDashboard(page);
  }
});
