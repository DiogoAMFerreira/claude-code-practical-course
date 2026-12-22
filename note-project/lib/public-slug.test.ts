import { describe, expect, it } from "vitest";
import { generatePublicSlug } from "./public-slug";

describe("generatePublicSlug", () => {
  const slugs = Array.from({ length: 1000 }, generatePublicSlug);

  it("is at least 16 characters long", () => {
    expect(slugs.every((slug) => slug.length >= 16)).toBe(true);
  });

  it("uses only URL-safe characters", () => {
    expect(slugs.filter((slug) => !/^[A-Za-z0-9_-]+$/.test(slug))).toEqual([]);
  });

  it("returns a different slug each time", () => {
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
