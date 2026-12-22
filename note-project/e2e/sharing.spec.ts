import { createNote, expect, newUser, signUp, test } from "./fixtures";

test("shares a note publicly until sharing is disabled", async ({ page, browser }) => {
  const toggle = page.getByRole("switch", { name: "Public sharing" });
  const publicUrlField = page.getByRole("textbox", { name: "Public URL" });

  await signUp(page, newUser());
  await createNote(page, "Party invitation", "Bring your own snacks");
  await expect(toggle).not.toBeChecked();
  await expect(publicUrlField).toHaveCount(0);

  // A new context has no cookies, so the visitor is not logged in.
  const visitorContext = await browser.newContext();
  const visitorPage = await visitorContext.newPage();

  async function enableSharing() {
    await toggle.click();
    await expect(toggle).toBeChecked();
    await expect(publicUrlField).toHaveValue(/\/p\/[\w-]{16,}$/);
    return publicUrlField.inputValue();
  }

  async function expectNotShared(url: string) {
    const response = await visitorPage.goto(url);
    expect(response?.status()).toBe(404);
    const html = await visitorPage.content();
    expect(html).not.toContain("Party invitation");
    expect(html).not.toContain("Bring your own snacks");
  }

  async function expectShared(url: string) {
    const response = await visitorPage.goto(url);
    expect(response?.status()).toBe(200);
    await expect(
      visitorPage.getByRole("heading", { level: 1, name: "Party invitation", exact: true }),
    ).toBeVisible();
    await expect(visitorPage.getByText("Bring your own snacks")).toBeVisible();
  }

  const publicUrl = await test.step("enable sharing", enableSharing);

  await test.step("a visitor can read the note but not change it", async () => {
    await expectShared(publicUrl);
    await expect(visitorPage.getByRole("textbox")).toHaveCount(0);
    await expect(visitorPage.getByRole("switch")).toHaveCount(0);
    await expect(visitorPage.getByRole("link", { name: "Edit" })).toHaveCount(0);
    await expect(visitorPage.getByRole("button", { name: "Delete" })).toHaveCount(0);
    expect(await visitorContext.cookies()).toEqual([]);
  });

  await test.step("disable sharing", async () => {
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await expect(publicUrlField).toHaveCount(0);
    await expectNotShared(publicUrl);
  });

  await test.step("sharing again creates a new URL and keeps the old one dead", async () => {
    const newPublicUrl = await enableSharing();
    expect(newPublicUrl).not.toBe(publicUrl);
    await expectShared(newPublicUrl);
    await expectNotShared(publicUrl);
  });

  await visitorContext.close();
});

test("recovers from a failed sharing request and still redirects without a session", async ({
  page,
  context,
}) => {
  const toggle = page.getByRole("switch", { name: "Public sharing" });
  // Next.js has its own, empty alert element on every page.
  const error = page.getByRole("alert").filter({ hasText: "Could not update sharing" });

  await signUp(page, newUser());
  await createNote(page, "Offline note", "Written on a train");

  await test.step("show an error when offline", async () => {
    await context.setOffline(true);
    await toggle.click();
    await expect(error).toBeVisible();
    await expect(toggle).toBeEnabled();
    await expect(toggle).not.toBeChecked();
  });

  await test.step("retry when online again", async () => {
    await context.setOffline(false);
    await toggle.click();
    await expect(toggle).toBeChecked();
    await expect(error).toHaveCount(0);
  });

  await test.step("redirect to the login page when the session is gone", async () => {
    await context.clearCookies();
    await toggle.click();
    await expect(page).toHaveURL("/authenticate");
  });
});
