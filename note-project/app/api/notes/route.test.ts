import { beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "@/lib/db";
import { getNoteById, getNotesByUser } from "@/lib/notes";
import { insertNote, resetDb } from "@/test/db";
import { GET, POST } from "./route";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
// Real implementation, but spied on so that a failing read can be simulated.
vi.mock("@/lib/db", { spy: true });

beforeEach(() => {
  resetDb();
  getSession.mockResolvedValue({ user: { id: "alice" } });
});

describe("GET /api/notes", () => {
  it("returns 401 when logged out", async () => {
    insertNote({ id: "n1" });
    getSession.mockResolvedValue(null);

    const response = await GET();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Not logged in" });
  });

  it("returns an empty list when the user has no notes", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it("returns only the summary fields of the user's own notes", async () => {
    insertNote({ id: "n1" });
    insertNote({ id: "n2", userId: "bob" });

    const response = await GET();
    expect(response.status).toBe(200);
    const notes = await response.json();
    expect(notes).toHaveLength(1);
    // Exact match, so contentJson, userId or publicSlug would fail the test.
    expect(notes[0]).toEqual({
      id: "n1",
      title: expect.any(String),
      isPublic: false,
      updatedAt: expect.any(String),
    });
  });

  it("returns 500 without internal details when the database fails", async () => {
    vi.mocked(db.query).mockImplementationOnce(() => {
      throw new Error("disk I/O error");
    });

    const response = await GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to load notes" });
  });
});

describe("POST /api/notes", () => {
  const DOC = { type: "doc", content: [{ type: "paragraph" }] };

  function post(body: string) {
    return POST(new Request("http://localhost/api/notes", { method: "POST", body }));
  }

  it("returns 401 when logged out and stores nothing", async () => {
    getSession.mockResolvedValue(null);

    const response = await post("{}");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Not logged in" });
    expect(getNotesByUser("alice")).toEqual([]);
  });

  it("creates a private note for the user and returns its content as an object", async () => {
    const response = await post(
      // userId and isPublic must not be settable by the client.
      JSON.stringify({ title: "  Hello ", contentJson: DOC, userId: "bob", isPublic: true })
    );
    expect(response.status).toBe(201);
    const note = await response.json();
    expect(note).toEqual({
      id: expect.any(String),
      userId: "alice",
      title: "Hello",
      contentJson: DOC,
      isPublic: false,
      publicSlug: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(getNoteById("alice", note.id)).toEqual({ ...note, contentJson: JSON.stringify(DOC) });
  });

  it.each(["{}", '{"title":"  "}'])("uses the default title and content for %s", async (body) => {
    const response = await post(body);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      title: "Untitled note",
      contentJson: { type: "doc", content: [] },
    });
  });

  it.each([
    ["an empty body", "", "Invalid JSON body"],
    ["malformed JSON", "{nope", "Invalid JSON body"],
    ["null", "null", "Request body must be a JSON object"],
    ["an array", "[]", "Request body must be a JSON object"],
    ["a non-string title", '{"title":1}', "Title must be a string"],
    ["a null title", '{"title":null}', "Title must be a string"],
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
    ["a non-document", '{"contentJson":{"type":"paragraph"}}', "Invalid note content shape"],
  ])("returns 400 for %s", async (_name, body, error) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(getNotesByUser("alice")).toEqual([]);
  });

  it("returns 500 without internal details when the database fails", async () => {
    vi.mocked(db.run).mockImplementationOnce(() => {
      throw new Error("disk I/O error");
    });

    const response = await post("{}");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to create note" });
  });
});
