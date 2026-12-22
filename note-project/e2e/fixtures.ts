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

export async function fillNote(page: Page, title: string, content: string) {
  // The editor only exists after hydration, so filling it first keeps React from resetting the title.
  await page.getByRole("textbox", { name: "Note content" }).fill(content);
  await page.getByRole("textbox", { name: "Title" }).fill(title);
}

export async function expectNote(page: Page, title: string, content: string) {
  await expect(page).toHaveURL(/\/notes\/(?!new$)[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
  await expect(page.getByRole("paragraph").filter({ hasText: content })).toBeVisible();
}

/** Creates a note starting from the dashboard and returns the URL of its page. */
export async function createNote(page: Page, title: string, content: string) {
  await page.getByRole("link", { name: "New Note" }).click();
  await expect(page).toHaveURL("/notes/new");
  await fillNote(page, title, content);
  await page.getByRole("button", { name: "Save Note" }).click();
  await expectNote(page, title, content);
  return page.url();
}
