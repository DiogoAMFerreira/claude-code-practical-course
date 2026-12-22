import type { Page } from "@playwright/test";
import { expect, expectDashboard, newUser, signUp, test } from "./fixtures";

const NOTE_URL = /\/notes\/(?!new$)[^/]+$/;

async function fillNote(page: Page, title: string, content: string) {
  // The editor only exists after hydration, so filling it first keeps React from resetting the title.
  await page.getByRole("textbox", { name: "Note content" }).fill(content);
  await page.getByRole("textbox", { name: "Title" }).fill(title);
}

async function expectNote(page: Page, title: string, content: string) {
  await expect(page).toHaveURL(NOTE_URL);
  await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
  await expect(page.getByRole("paragraph").filter({ hasText: content })).toBeVisible();
}

test("creates, edits and deletes a note", async ({ page }) => {
  const emptyMessage = page.getByText("No notes yet. Create one!");
  const notes = page.getByRole("main").getByRole("listitem");
  const dialog = page.getByRole("dialog");

  await signUp(page, newUser());
  await expect(emptyMessage).toBeVisible();

  await test.step("create", async () => {
    await page.getByRole("link", { name: "New Note" }).click();
    await expect(page).toHaveURL("/notes/new");
    await fillNote(page, "Shopping list", "Buy oat milk");
    await page.getByRole("button", { name: "Save Note" }).click();
    await expectNote(page, "Shopping list", "Buy oat milk");
  });
  const noteUrl = page.url();

  await test.step("open from the dashboard", async () => {
    await page.getByRole("link", { name: "All notes" }).click();
    await expectDashboard(page);
    await expect(notes).toHaveCount(1);
    await notes.getByRole("link", { name: "Shopping list" }).click();
    await expect(page).toHaveURL(noteUrl);
  });

  await test.step("edit", async () => {
    await page.getByRole("link", { name: "Edit" }).click();
    await expect(page).toHaveURL(`${noteUrl}/edit`);
    await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Shopping list");
    await expect(page.getByRole("textbox", { name: "Note content" })).toHaveText("Buy oat milk");
    await fillNote(page, "Weekend plans", "Visit the museum");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL(noteUrl);
    await expectNote(page, "Weekend plans", "Visit the museum");
    await expect(page.getByText("Buy oat milk")).toHaveCount(0);
  });

  await test.step("cancel the delete dialog", async () => {
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(dialog).toContainText("Weekend plans");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await page.reload();
    await expectNote(page, "Weekend plans", "Visit the museum");
    await page.getByRole("link", { name: "All notes" }).click();
    await expectDashboard(page);
    await expect(notes).toHaveCount(1);
  });

  await test.step("delete", async () => {
    await notes.getByRole("link", { name: "Weekend plans" }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expectDashboard(page);
    await expect(emptyMessage).toBeVisible();
    await expect(notes).toHaveCount(0);

    const response = await page.goto(noteUrl);
    expect(response?.status()).toBe(404);
  });
});
