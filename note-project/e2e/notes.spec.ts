import {
  createNote,
  expect,
  expectDashboard,
  expectNote,
  fillNote,
  newUser,
  signUp,
  test,
} from "./fixtures";

test("creates, edits and deletes a note", async ({ page }) => {
  const emptyMessage = page.getByText("No notes yet. Create one!");
  const notes = page.getByRole("main").getByRole("listitem");
  const dialog = page.getByRole("dialog");

  await signUp(page, newUser());
  await expect(emptyMessage).toBeVisible();

  const noteUrl = await test.step("create", () =>
    createNote(page, "Shopping list", "Buy oat milk"),
  );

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

test("recovers from a failed delete request", async ({ page, context }) => {
  const dialog = page.getByRole("dialog");
  const error = dialog.getByRole("alert");
  const confirmButton = dialog.getByRole("button", { name: "Delete" });

  await signUp(page, newUser());
  await createNote(page, "Offline note", "Written on a train");
  await page.getByRole("button", { name: "Delete" }).click();

  await test.step("show an error when offline", async () => {
    await context.setOffline(true);
    await confirmButton.click();
    await expect(error).toContainText("Could not delete the note");
    await expect(confirmButton).toBeEnabled();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });

  await test.step("retry when online again", async () => {
    await context.setOffline(false);
    await confirmButton.click();
    await expectDashboard(page);
    await expect(page.getByText("No notes yet. Create one!")).toBeVisible();
  });
});

test("keeps the input when saving fails and still redirects afterwards", async ({
  page,
  context,
}) => {
  // Next.js has its own, empty alert element on every page.
  const error = page.getByRole("alert").filter({ hasText: "Could not save the note" });
  const title = page.getByRole("textbox", { name: "Title" });
  const content = page.getByRole("textbox", { name: "Note content" });

  await signUp(page, newUser());

  await test.step("create", async () => {
    await page.getByRole("link", { name: "New Note" }).click();
    await expect(page).toHaveURL("/notes/new");
    await fillNote(page, "Offline note", "Written on a train");
    await context.setOffline(true);
    await page.getByRole("button", { name: "Save Note" }).click();
    await expect(error).toBeVisible();
    await expect(title).toHaveValue("Offline note");
    await expect(content).toHaveText("Written on a train");

    await context.setOffline(false);
    await page.getByRole("button", { name: "Save Note" }).click();
    await expectNote(page, "Offline note", "Written on a train");
  });

  await test.step("edit", async () => {
    await page.getByRole("link", { name: "Edit" }).click();
    await expect(page).toHaveURL(/\/edit$/);
    await fillNote(page, "Online note", "Written at home");
    await context.setOffline(true);
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(error).toBeVisible();
    await expect(title).toHaveValue("Online note");
    await expect(content).toHaveText("Written at home");

    await context.setOffline(false);
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expectNote(page, "Online note", "Written at home");
  });
});
