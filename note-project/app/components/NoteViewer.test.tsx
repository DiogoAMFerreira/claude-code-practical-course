import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NoteViewer from "./NoteViewer";

const text = (value: string, ...marks: object[]) => ({ type: "text", text: value, marks });
const paragraph = (...content: object[]) => ({ type: "paragraph", content });

function renderDoc(...content: object[]) {
  return render(<NoteViewer contentJson={JSON.stringify({ type: "doc", content })} />).container;
}

describe("NoteViewer", () => {
  it.each([1, 2, 3])("renders a level %i heading", (level) => {
    renderDoc({ type: "heading", attrs: { level }, content: [text("Title")] });
    expect(screen.getByRole("heading", { level })).toHaveTextContent("Title");
  });

  it.each([
    ["bold", "strong"],
    ["italic", "em"],
    ["code", "code"],
    ["strike", "s"],
    ["underline", "u"],
  ])("renders %s text as <%s>", (type, tag) => {
    const container = renderDoc(paragraph(text("styled", { type })));
    expect(container.querySelector(tag)).toHaveTextContent("styled");
  });

  it("combines marks", () => {
    const container = renderDoc(paragraph(text("x", { type: "bold" }, { type: "italic" })));
    expect(container.querySelector("em strong")).toHaveTextContent("x");
  });

  it.each([
    ["bulletList", "UL"],
    ["orderedList", "OL"],
  ])("renders %s items", (type, tag) => {
    const item = (value: string) => ({ type: "listItem", content: [paragraph(text(value))] });
    renderDoc({ type, content: [item("one"), item("two")] });

    expect(screen.getByRole("list").tagName).toBe(tag);
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["one", "two"]);
  });

  it("keeps the start number of an ordered list", () => {
    renderDoc({ type: "orderedList", attrs: { start: 5 }, content: [] });
    expect(screen.getByRole("list")).toHaveAttribute("start", "5");
  });

  it("renders code blocks, quotes, rules and line breaks", () => {
    const container = renderDoc(
      { type: "codeBlock", content: [text("a\nb")] },
      { type: "blockquote", content: [paragraph(text("quoted"))] },
      { type: "horizontalRule" },
      paragraph(text("x"), { type: "hardBreak" }, text("y"))
    );

    expect(container.querySelector("pre code")?.textContent).toBe("a\nb");
    expect(container.querySelector("blockquote")).toHaveTextContent("quoted");
    expect(screen.getByRole("separator")).toBeInTheDocument();
    expect(container.querySelector("p br")).toBeInTheDocument();
  });

  it("renders safe links in a new tab", () => {
    renderDoc(paragraph(text("site", { type: "link", attrs: { href: "https://example.com" } })));

    const link = screen.getByRole("link", { name: "site" });
    expect(link).toHaveAttribute("href", "https://example.com");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  it("renders unsafe links as plain text", () => {
    renderDoc(paragraph(text("click", { type: "link", attrs: { href: "javascript:alert(1)" } })));

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("click")).toBeInTheDocument();
  });

  it("escapes HTML in text", () => {
    const container = renderDoc(paragraph(text("<img src=x onerror=alert(1)>")));
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("<img src=x onerror=alert(1)>");
  });

  it("ignores unknown nodes and handles an empty document", () => {
    expect(renderDoc({ type: "mystery" })).toHaveTextContent(/^$/);
    expect(renderDoc()).toHaveTextContent(/^$/);
  });

  it.each([
    ["malformed JSON", '{"type":"doc"'],
    ["an empty string", ""],
    ["null", "null"],
    ["an array", "[]"],
    ["another root node", '{"type":"paragraph","content":[]}'],
    ["content that is not a list", '{"type":"doc","content":"text"}'],
    ["a null child node", '{"type":"doc","content":[null]}'],
    [
      "text that is not a string",
      '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":{}}]}]}',
    ],
    [
      "marks that are not a list",
      '{"type":"doc","content":[{"type":"text","text":"x","marks":{}}]}',
    ],
  ])("shows a message for %s", (_name, contentJson) => {
    render(<NoteViewer contentJson={contentJson} />);
    expect(screen.getByText("This note could not be displayed")).toBeInTheDocument();
  });
});
