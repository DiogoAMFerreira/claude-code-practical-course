import type { Page } from "@playwright/test";
import { expect, newUser, signUp, test } from "./fixtures";

function toolbarButton(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

/** Clicks a toolbar button and waits until it has the expected state and typing goes to the editor. */
async function toggleFormat(page: Page, name: string, active = true) {
  const button = toolbarButton(page, name);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", String(active));
  // TipTap returns the focus to the editor asynchronously.
  await expect(page.getByRole("textbox", { name: "Note content" })).toBeFocused();
}

test("keeps every toolbar format when a note is saved", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "Note content" });
  const { keyboard } = page;

  await signUp(page, newUser());
  await page.goto("/notes/new");
  // The editor only exists after hydration, so waiting for it keeps React from resetting the title.
  await editor.waitFor();
  await page.getByRole("textbox", { name: "Title" }).fill("Formatting");
  await editor.click();

  await test.step("headings and paragraph", async () => {
    for (const level of [1, 2, 3]) {
      await toggleFormat(page, `Heading ${level}`);
      await keyboard.type(`Level ${level}`);
      await keyboard.press("Enter");
    }
    // Starts as a heading, so the paragraph button has something to change.
    await toggleFormat(page, "Heading 2");
    await toggleFormat(page, "Paragraph");
    await keyboard.type("Normal text");
    await keyboard.press("Enter");
  });

  await test.step("inline formats", async () => {
    for (const [name, text] of [
      ["Bold", "strong words"],
      ["Italic", "slanted words"],
      ["Inline Code", "npm test"],
    ]) {
      await toggleFormat(page, name);
      await keyboard.type(text);
      await toggleFormat(page, name, false);
      await keyboard.type(" then ");
    }
    await keyboard.type("plain");
    await keyboard.press("Enter");
  });

  await test.step("lists", async () => {
    for (const [name, items] of [
      ["Bullet List", ["Apples", "Pears"]],
      ["Numbered List", ["First", "Second"]],
    ] as const) {
      await toggleFormat(page, name);
      for (const item of items) {
        await keyboard.type(item);
        await keyboard.press("Enter");
      }
      // Enter in an empty item ends the list.
      await keyboard.press("Enter");
      await expect(toolbarButton(page, name)).toHaveAttribute("aria-pressed", "false");
    }
  });

  await test.step("horizontal rule and code block", async () => {
    await toolbarButton(page, "Horizontal Rule").click();
    await expect(editor.getByRole("separator")).toHaveCount(1);
    await expect(editor).toBeFocused();
    await toggleFormat(page, "Code Block");
    await keyboard.type("const a = 1;");
    await keyboard.press("Enter");
    await keyboard.type("const b = 2;");
  });

  await page.getByRole("button", { name: "Save Note" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Formatting" })).toBeVisible();
  // The editor is gone, so the checks below cannot match its content.
  await expect(editor).toHaveCount(0);

  const main = page.getByRole("main");
  await expect(main).toMatchAriaSnapshot(`
    - heading "Level 1" [level=1]
    - heading "Level 2" [level=2]
    - heading "Level 3" [level=3]
    - paragraph: Normal text
    - paragraph:
      - strong: strong words
      - text: then
      - emphasis: slanted words
      - text: then
      - code: npm test
      - text: then plain
    - list:
      - listitem:
        - paragraph: Apples
      - listitem:
        - paragraph: Pears
    - list:
      - listitem:
        - paragraph: First
      - listitem:
        - paragraph: Second
    - separator
    - code: const a = 1; const b = 2;
  `);
  // The snapshot does not tell list types or code blocks apart.
  await expect(main.locator("ul > li")).toHaveText(["Apples", "Pears"]);
  await expect(main.locator("ol > li")).toHaveText(["First", "Second"]);
  expect(await main.locator("pre > code").textContent()).toBe("const a = 1;\nconst b = 2;");
});
