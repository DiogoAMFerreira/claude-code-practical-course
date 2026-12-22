import { beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "@/lib/db";
import { insertNote, resetDb } from "@/test/db";
import { GET } from "./route";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
// Real implementation, but spied on so that a failing read can be simulated.
vi.mock("@/lib/db", { spy: true });

beforeEach(() => {
  resetDb();
  getSession.mockResolvedValue({ user: { id: "alice" } });
});

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("GET /api/notes/:id", () => {
  const DOC = { type: "doc", content: [{ type: "paragraph" }] };

  function getNote(id: string) {
    return GET(new Request(`http://localhost/api/notes/${id}`), context(id));
  }

  it("returns 401 when logged out", async () => {
    insertNote({ id: "n1" });
    getSession.mockResolvedValue(null);

    const response = await getNote("n1");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Not logged in" });
  });

  it("returns the full note with its content as an object", async () => {
    insertNote({
      id: "n1",
      title: "Hello",
      contentJson: JSON.stringify(DOC),
      isPublic: true,
      slug: "slug-1",
    });

    const response = await getNote("n1");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id: "n1",
      userId: "alice",
      title: "Hello",
      contentJson: DOC,
      isPublic: true,
      publicSlug: "slug-1",
      createdAt: expect.any(String),
      updatedAt: "2025-01-01T00:00:00.000Z",
    });
  });

  it("returns 404 for a missing note", async () => {
    const response = await getNote("missing");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Note not found" });
  });

  it("returns 404 for another user's note, even if it is public", async () => {
    insertNote({ id: "n1", userId: "bob", isPublic: true, slug: "slug-1" });

    const response = await getNote("n1");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Note not found" });
  });

  it("returns 500 when the stored content is not valid JSON", async () => {
    insertNote({ id: "n1", contentJson: "{nope" });

    const response = await getNote("n1");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to load note" });
  });

  it("returns 500 without internal details when the database fails", async () => {
    vi.mocked(db.get).mockImplementationOnce(() => {
      throw new Error("disk I/O error");
    });

    const response = await getNote("n1");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to load note" });
  });
});
