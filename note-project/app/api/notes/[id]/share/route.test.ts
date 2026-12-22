import { beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "@/lib/db";
import { getNoteById, getNoteByPublicSlug } from "@/lib/notes";
import { insertNote, resetDb } from "@/test/db";
import { POST } from "./route";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
// Real implementation, but spied on so that a failing query can be simulated.
vi.mock("@/lib/db", { spy: true });

beforeEach(() => {
  resetDb();
  getSession.mockResolvedValue({ user: { id: "alice" } });
  insertNote({ id: "n1" });
});

function shareNote(id: string, body: string) {
  return POST(new Request(`http://localhost/api/notes/${id}/share`, { method: "POST", body }), {
    params: Promise.resolve({ id }),
  });
}

describe("POST /api/notes/:id/share", () => {
  it("returns 401 when logged out and changes nothing", async () => {
    const before = getNoteById("alice", "n1");
    getSession.mockResolvedValue(null);

    const response = await shareNote("n1", '{"isPublic":true}');
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Not logged in" });
    expect(getNoteById("alice", "n1")).toEqual(before);
  });

  it("shares a note and returns only its id, status and slug", async () => {
    const response = await shareNote("n1", '{"isPublic":true}');
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result).toEqual({
      id: "n1",
      isPublic: true,
      publicSlug: expect.stringMatching(/^[\w-]{16,}$/),
    });
    expect(getNoteByPublicSlug(result.publicSlug)?.id).toBe("n1");
  });

  it("keeps the slug of an already shared note", async () => {
    insertNote({ id: "n2", isPublic: true, slug: "slug-1" });

    const response = await shareNote("n2", '{"isPublic":true}');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: "n2", isPublic: true, publicSlug: "slug-1" });
  });

  it("unshares a note and clears its slug", async () => {
    insertNote({ id: "n2", isPublic: true, slug: "slug-1" });

    const response = await shareNote("n2", '{"isPublic":false}');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: "n2", isPublic: false, publicSlug: null });
    expect(getNoteByPublicSlug("slug-1")).toBeNull();
  });

  it.each([
    ["an empty body", "", "Invalid JSON body"],
    ["malformed JSON", "{nope", "Invalid JSON body"],
    ["an array", "[]", "Request body must be a JSON object"],
    ["a missing isPublic", "{}", "isPublic must be a boolean"],
    ["a null isPublic", '{"isPublic":null}', "isPublic must be a boolean"],
    ["a string isPublic", '{"isPublic":"true"}', "isPublic must be a boolean"],
    ["a number isPublic", '{"isPublic":1}', "isPublic must be a boolean"],
  ])("returns 400 for %s and changes nothing", async (_name, body, error) => {
    const before = getNoteById("alice", "n1");
    const response = await shareNote("n1", body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(getNoteById("alice", "n1")).toEqual(before);
  });

  it("returns 404 for a missing note", async () => {
    const response = await shareNote("missing", '{"isPublic":true}');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Note not found" });
  });

  it.each([true, false])(
    "returns 404 for another user's note and does not change it (isPublic: %s)",
    async (isPublic) => {
      insertNote({
        id: "n2",
        userId: "bob",
        isPublic: !isPublic,
        slug: isPublic ? null : "slug-1",
      });
      const before = getNoteById("bob", "n2");

      const response = await shareNote("n2", JSON.stringify({ isPublic }));
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "Note not found" });
      expect(getNoteById("bob", "n2")).toEqual(before);
    }
  );

  it("returns 500 without internal details when the database fails", async () => {
    vi.mocked(db.run).mockImplementationOnce(() => {
      throw new Error("disk I/O error");
    });

    const response = await shareNote("n1", '{"isPublic":true}');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to update sharing" });
  });
});
