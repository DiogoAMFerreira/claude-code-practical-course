import { createNote, expect, expectDashboard, expectNote, newUser, signUp, test } from "./fixtures";

test("hides a note from other users", async ({ page: ownerPage, browser }) => {
  await signUp(ownerPage, newUser());
  const noteUrl = await createNote(ownerPage, "Secret plan", "Hidden treasure");

  // A new context has its own cookies, so the second user has a separate session.
  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  await signUp(otherPage, newUser());

  await test.step("only the own note is on the dashboard", async () => {
    await createNote(otherPage, "My own note", "Something else");
    await otherPage.goto("/dashboard");
    await expectDashboard(otherPage);
    const notes = otherPage.getByRole("main").getByRole("listitem");
    await expect(notes).toHaveCount(1);
    await expect(notes).toContainText("My own note");
  });

  for (const url of [noteUrl, `${noteUrl}/edit`]) {
    await test.step(`404 on ${new URL(url).pathname}`, async () => {
      const response = await otherPage.goto(url);
      expect(response?.status()).toBe(404);
      const html = await otherPage.content();
      expect(html).not.toContain("Secret plan");
      expect(html).not.toContain("Hidden treasure");
    });
  }

  await test.step("the owner can still open the note", async () => {
    await ownerPage.goto(`${noteUrl}/edit`);
    await expect(ownerPage.getByRole("textbox", { name: "Title" })).toHaveValue("Secret plan");
    await ownerPage.goto(noteUrl);
    await expectNote(ownerPage, "Secret plan", "Hidden treasure");
  });

  await otherContext.close();
});
