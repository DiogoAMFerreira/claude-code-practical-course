import type { Page } from "@playwright/test";
import { createNote, expect, newUser, signUp, test } from "./fixtures";

async function expectNotFound(page: Page, url: string) {
  const response = await page.goto(url);
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "Note not found or page does not exist" }),
  ).toBeVisible();
}

test("shows the not found page for an unknown URL and links to the home page", async ({ page }) => {
  await expectNotFound(page, "/does/not/exist");

  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: "NextNotes" })).toBeVisible();
});

test("shows the not found page for missing and unshared notes", async ({ page }) => {
  await signUp(page, newUser());
  const noteUrl = await createNote(page, "Short-lived share", "Only public for a moment");

  const toggle = page.getByRole("switch", { name: "Public sharing" });
  await toggle.click();
  const publicUrl = await page.getByRole("textbox", { name: "Public URL" }).inputValue();
  expect((await page.goto(publicUrl))?.status()).toBe(200);

  await page.goto(noteUrl);
  await toggle.click();
  await expect(toggle).not.toBeChecked();

  for (const url of [publicUrl, "/notes/missing", "/notes/missing/edit"]) {
    await test.step(new URL(url, noteUrl).pathname, () => expectNotFound(page, url));
  }
});
