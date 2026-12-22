import { describe, expect, it } from "vitest";
import { validateContentJson, validateTitle } from "./note-validation";

describe("validateTitle", () => {
  it("trims whitespace", () => {
    expect(validateTitle("  Hello ")).toEqual({ value: "Hello" });
  });

  it("rejects a blank title without a fallback", () => {
    expect(validateTitle("   ")).toEqual({ error: "Title is required" });
  });

  it("uses the fallback only for a blank title", () => {
    expect(validateTitle(" ", "Default")).toEqual({ value: "Default" });
    expect(validateTitle("Mine", "Default")).toEqual({ value: "Mine" });
  });

  it("accepts 255 characters and rejects 256", () => {
    expect(validateTitle("a".repeat(255))).toEqual({ value: "a".repeat(255) });
    expect(validateTitle("a".repeat(256))).toEqual({
      error: "Title must be 255 characters or fewer",
    });
  });
});

describe("validateContentJson", () => {
  it("accepts a TipTap document and normalizes its JSON", () => {
    expect(validateContentJson('{ "type": "doc", "content": [] }')).toEqual({
      value: '{"type":"doc","content":[]}',
    });
  });

  it("rejects malformed JSON", () => {
    expect(validateContentJson("{nope")).toEqual({ error: "Invalid note content" });
  });

  it.each(["null", "42", "[]", '{"type":"paragraph","content":[]}', '{"type":"doc"}'])(
    "rejects a non-document: %s",
    (json) => {
      expect(validateContentJson(json)).toEqual({ error: "Invalid note content shape" });
    }
  );
});
