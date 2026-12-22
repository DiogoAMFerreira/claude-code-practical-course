import { randomInt, randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";

export { expect };

// better-auth allows only 3 sign ups and 3 logins per IP address in 10 seconds in production builds.
// Each test acts as its own client, so parallel tests do not use up each other's limit.
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
    await provide({ "x-forwarded-for": ip });
  },
});

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

/** Returns a user with a unique email, because all tests share one database. */
export function newUser(): TestUser {
  return { name: "Test User", email: `${randomUUID()}@example.com`, password: "Password123!" };
}

/** Signs up through the form and waits for the dashboard. */
export async function signUp(page: Page, user: TestUser) {
  await page.goto("/authenticate?mode=signup");
  await page.getByLabel("Name").fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expectDashboard(page);
}

export async function expectDashboard(page: Page) {
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "My Notes" })).toBeVisible();
}
