import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import EditorToolbar from "./EditorToolbar";

function TestEditor() {
  const editor = useEditor({
    extensions: [StarterKit],
    content: "<p>text</p>",
    immediatelyRender: false,
    onCreate: ({ editor }) => editor.commands.setTextSelection({ from: 1, to: 5 }),
  });
  return (
    <>
      <EditorToolbar editor={editor} />
      <EditorContent editor={editor} data-testid="content" />
    </>
  );
}

const button = (name: string) => screen.getByRole("button", { name });

describe("EditorToolbar", () => {
  it("disables every button until the editor is ready", () => {
    render(<EditorToolbar editor={null} />);
    for (const element of screen.getAllByRole("button")) expect(element).toBeDisabled();
  });

  it.each([
    ["Bold", "strong"],
    ["Italic", "em"],
    ["Inline Code", "p code"],
    ["Heading 1", "h1"],
    ["Heading 2", "h2"],
    ["Heading 3", "h3"],
    ["Bullet List", "ul li"],
    ["Numbered List", "ol li"],
    ["Code Block", "pre code"],
  ])("%s toggles its format and pressed state", async (name, selector) => {
    const user = userEvent.setup();
    render(<TestEditor />);
    const content = await screen.findByTestId("content");
    expect(button(name)).toHaveAttribute("aria-pressed", "false");

    await user.click(button(name));
    expect(content.querySelector(selector)).toHaveTextContent("text");
    expect(button(name)).toHaveAttribute("aria-pressed", "true");

    await user.click(button(name));
    expect(content.querySelector(selector)).toBeNull();
    expect(button(name)).toHaveAttribute("aria-pressed", "false");
  });

  it("Paragraph turns a heading back into a paragraph", async () => {
    const user = userEvent.setup();
    render(<TestEditor />);
    await user.click(button("Heading 1"));
    expect(button("Paragraph")).toHaveAttribute("aria-pressed", "false");

    await user.click(button("Paragraph"));
    expect(button("Paragraph")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("content").querySelector("h1")).toBeNull();
  });

  it("Horizontal Rule inserts a rule", async () => {
    const user = userEvent.setup();
    render(<TestEditor />);
    await user.click(button("Horizontal Rule"));
    expect(screen.getByTestId("content").querySelector("hr")).toBeInTheDocument();
  });
});
