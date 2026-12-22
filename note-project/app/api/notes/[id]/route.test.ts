import { beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "@/lib/db";
import { getNoteById } from "@/lib/notes";
import { insertNote, resetDb } from "@/test/db";
import { DELETE, GET, PUT } from "./route";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
// Real implementation, but spied on so that a failing query can be simulated.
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

describe("PUT /api/notes/:id", () => {
  const OLD_DOC = { type: "doc", content: [] };
  const DOC = { type: "doc", content: [{ type: "paragraph" }] };

  function putNote(id: string, body: string) {
    return PUT(
      new Request(`http://localhost/api/notes/${id}`, { method: "PUT", body }),
      context(id)
    );
  }

  beforeEach(() => {
    insertNote({ id: "n1", title: "Old", contentJson: JSON.stringify(OLD_DOC) });
  });

  it("returns 401 when logged out and changes nothing", async () => {
    const before = getNoteById("alice", "n1");
    getSession.mockResolvedValue(null);

    const response = await putNote("n1", '{"title":"New"}');
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Not logged in" });
    expect(getNoteById("alice", "n1")).toEqual(before);
  });

  it("updates title and content and returns the full note", async () => {
    const before = getNoteById("alice", "n1");
    const response = await putNote(
      "n1",
      // The other fields must not be settable by the client.
      JSON.stringify({ title: " New ", contentJson: DOC, id: "n2", userId: "bob", isPublic: true })
    );
    expect(response.status).toBe(200);
    const note = await response.json();
    expect(note).toEqual({
      ...before,
      title: "New",
      contentJson: DOC,
      updatedAt: expect.any(String),
    });
    expect(note.updatedAt).not.toBe(before?.updatedAt);
    expect(getNoteById("alice", "n1")).toEqual({ ...note, contentJson: JSON.stringify(DOC) });
  });

  it.each([
    ["title", { title: "New" }, { title: "New", contentJson: OLD_DOC }],
    ["content", { contentJson: DOC }, { title: "Old", contentJson: DOC }],
  ])("updates only the %s", async (_name, body, expected) => {
    const response = await putNote("n1", JSON.stringify(body));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject(expected);
  });

  it.each([
    ["an empty body", "", "Invalid JSON body"],
    ["malformed JSON", "{nope", "Invalid JSON body"],
    ["null", "null", "Request body must be a JSON object"],
    ["an array", "[]", "Request body must be a JSON object"],
    ["neither title nor content", "{}", "Title or content is required"],
    ["a non-string title", '{"title":1}', "Title must be a string"],
    ["a null title", '{"title":null}', "Title must be a string"],
    ["a blank title", '{"title":"  "}', "Title is required"],
    [
      "a too long title",
      JSON.stringify({ title: "a".repeat(256) }),
      "Title must be 255 characters or fewer",
    ],
    ["null content", '{"contentJson":null}', "Invalid note content shape"],
    [
      "content as a string",
      JSON.stringify({ contentJson: JSON.stringify(DOC) }),
      "Invalid note content shape",
    ],
    [
      "a valid title with invalid content",
      '{"title":"New","contentJson":{"type":"paragraph"}}',
      "Invalid note content shape",
    ],
  ])("returns 400 for %s and changes nothing", async (_name, body, error) => {
    const before = getNoteById("alice", "n1");
    const response = await putNote("n1", body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(getNoteById("alice", "n1")).toEqual(before);
  });

  it("returns 404 for a missing note", async () => {
    const response = await putNote("missing", '{"title":"New"}');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Note not found" });
  });

  it("returns 404 for another user's note and does not change it", async () => {
    insertNote({ id: "n2", userId: "bob", isPublic: true, slug: "slug-1" });
    const before = getNoteById("bob", "n2");

    const response = await putNote("n2", '{"title":"New"}');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Note not found" });
    expect(getNoteById("bob", "n2")).toEqual(before);
  });

  it("returns 500 without internal details when the database fails", async () => {
    vi.mocked(db.run).mockImplementationOnce(() => {
      throw new Error("disk I/O error");
    });

    const response = await putNote("n1", '{"title":"New"}');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to update note" });
  });
});

describe("DELETE /api/notes/:id", () => {
  function removeNote(id: string) {
    return DELETE(
      new Request(`http://localhost/api/notes/${id}`, { method: "DELETE" }),
      context(id)
    );
  }

  beforeEach(() => {
    insertNote({ id: "n1" });
  });

  it("returns 401 when logged out and deletes nothing", async () => {
    getSession.mockResolvedValue(null);

    const response = await removeNote("n1");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Not logged in" });
    expect(getNoteById("alice", "n1")).not.toBeNull();
  });

  it("deletes only the given note and returns 204 without a body", async () => {
    insertNote({ id: "n2" });

    const response = await removeNote("n1");
    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
    expect(getNoteById("alice", "n1")).toBeNull();
    expect(getNoteById("alice", "n2")).not.toBeNull();
  });

  it("returns 404 for a missing note", async () => {
    const response = await removeNote("missing");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Note not found" });
  });

  it("returns 404 for another user's note and does not delete it", async () => {
    insertNote({ id: "n2", userId: "bob", isPublic: true, slug: "slug-1" });

    const response = await removeNote("n2");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Note not found" });
    expect(getNoteById("bob", "n2")).not.toBeNull();
  });

  it("returns 500 without internal details when the database fails", async () => {
    vi.mocked(db.run).mockImplementationOnce(() => {
      throw new Error("disk I/O error");
    });

    const response = await removeNote("n1");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to delete note" });
    expect(getNoteById("alice", "n1")).not.toBeNull();
  });
});
