import { describe, expect, it } from "vitest";
import { getSafeHref } from "./safe-href";

describe("getSafeHref", () => {
  it.each(["https://example.com", "http://example.com/a?b=1", "mailto:a@example.com", "tel:+123"])(
    "allows %s",
    (href) => expect(getSafeHref(href)).toBe(href)
  );

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " javascript:alert(1)",
    "java\nscript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:x",
    "/relative",
    "",
    null,
    undefined,
    42,
  ])("blocks %j", (href) => expect(getSafeHref(href)).toBeNull());
});
