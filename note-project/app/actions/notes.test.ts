import { beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "@/lib/db";
import { getNoteById, getNoteByPublicSlug, getNotesByUser } from "@/lib/notes";
import { EMPTY_DOC, insertNote, resetDb } from "@/test/db";
import { createNote, deleteNote, toggleNoteSharing, updateNote } from "./notes";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
// Like the real one, redirect() throws so that nothing after it runs.
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
// Real implementation, but spied on so that a failing write can be simulated.
vi.mock("@/lib/db", { spy: true });

const DOC = JSON.stringify({ type: "doc", content: [{ type: "paragraph" }] });

function failNextWrite() {
  vi.mocked(db.run).mockImplementationOnce(() => {
    throw new Error("disk full");
  });
}

beforeEach(() => {
  resetDb();
  getSession.mockResolvedValue({ user: { id: "alice" } });
});

describe("when logged out", () => {
  it.each([
    ["createNote", () => createNote("T", EMPTY_DOC)],
    ["updateNote", () => updateNote("n1", "Changed", DOC)],
    ["toggleNoteSharing", () => toggleNoteSharing("n1", true)],
    ["deleteNote", () => deleteNote("n1")],
  ])("%s redirects to login and changes nothing", async (_name, action) => {
    insertNote({ id: "n1" });
    const before = getNoteById("alice", "n1");
    getSession.mockResolvedValue(null);

    await expect(action()).rejects.toThrow("REDIRECT /authenticate");
    expect(getNotesByUser("alice")).toHaveLength(1);
    expect(getNoteById("alice", "n1")).toEqual(before);
  });
});

describe("createNote", () => {
  it("stores a private note for the current user and redirects to it", async () => {
    const error = await createNote("  My note ", DOC).catch((e: Error) => e);

    const [{ id }] = getNotesByUser("alice");
    const note = getNoteById("alice", id);
    expect(note).toMatchObject({ title: "My note", contentJson: DOC, isPublic: false });
    expect((error as Error).message).toBe(`REDIRECT /notes/${id}`);
  });

  it("falls back to the default title", async () => {
    await expect(createNote("  ", DOC)).rejects.toThrow("REDIRECT /notes/");
    expect(getNotesByUser("alice")[0].title).toBe("Untitled note");
  });

  it("rejects invalid input without saving", async () => {
    expect(await createNote("a".repeat(256), DOC)).toHaveProperty("error");
    expect(await createNote("T", "{}")).toEqual({ error: "Invalid note content shape" });
    expect(getNotesByUser("alice")).toEqual([]);
  });

  it("reports a database failure", async () => {
    failNextWrite();
    expect(await createNote("T", DOC)).toEqual({ error: "Failed to create note" });
  });
});

describe("updateNote", () => {
  it("updates title, content and timestamp, then redirects", async () => {
    insertNote({ id: "n1" });

    await expect(updateNote("n1", " New ", DOC)).rejects.toThrow("REDIRECT /notes/n1");

    const note = getNoteById("alice", "n1")!;
    expect(note).toMatchObject({ title: "New", contentJson: DOC });
    expect(note.updatedAt > "2025-01-01T00:00:00.000Z").toBe(true);
  });

  it("rejects invalid input without saving", async () => {
    insertNote({ id: "n1", title: "Original" });

    expect(await updateNote("n1", " ", DOC)).toEqual({ error: "Title is required" });
    expect(await updateNote("n1", "T", "nope")).toEqual({ error: "Invalid note content" });
    expect(getNoteById("alice", "n1")?.title).toBe("Original");
  });

  it("does not update another user's note", async () => {
    insertNote({ id: "bobs", userId: "bob", title: "Original" });

    expect(await updateNote("bobs", "Hacked", DOC)).toEqual({ error: "Note not found" });
    expect(getNoteById("bob", "bobs")?.title).toBe("Original");
  });

  it("reports a database failure", async () => {
    insertNote({ id: "n1" });
    failNextWrite();
    expect(await updateNote("n1", "T", DOC)).toEqual({ error: "Failed to update note" });
  });
});

describe("toggleNoteSharing", () => {
  it("publishes under a random slug, then unpublishes and drops the slug", async () => {
    insertNote({ id: "n1" });

    const shared = await toggleNoteSharing("n1", true);
    expect(shared).toEqual({
      isPublic: true,
      publicSlug: expect.stringMatching(/^[A-Za-z0-9_-]{16,}$/),
    });
    const { publicSlug } = shared as { publicSlug: string };
    expect(getNoteByPublicSlug(publicSlug)?.id).toBe("n1");

    expect(await toggleNoteSharing("n1", false)).toEqual({ isPublic: false, publicSlug: null });
    expect(getNoteByPublicSlug(publicSlug)).toBeNull();
    expect(getNoteById("alice", "n1")).toMatchObject({ isPublic: false, publicSlug: null });
  });

  it("keeps the slug when the note is already shared", async () => {
    insertNote({ id: "n1", isPublic: true, slug: "existing" });
    expect(await toggleNoteSharing("n1", true)).toEqual({ isPublic: true, publicSlug: "existing" });
  });

  it("does not share another user's note", async () => {
    insertNote({ id: "bobs", userId: "bob" });

    expect(await toggleNoteSharing("bobs", true)).toEqual({ error: "Note not found" });
    expect(getNoteById("bob", "bobs")?.isPublic).toBe(false);
  });

  it.each([true, false])("reports a database failure (isPublic: %s)", async (isPublic) => {
    insertNote({ id: "n1" });
    failNextWrite();
    expect(await toggleNoteSharing("n1", isPublic)).toEqual({ error: "Failed to update sharing" });
  });
});

describe("deleteNote", () => {
  it("removes only the given note and redirects to the dashboard", async () => {
    insertNote({ id: "n1" });
    insertNote({ id: "n2" });

    await expect(deleteNote("n1")).rejects.toThrow("REDIRECT /dashboard");
    expect(getNotesByUser("alice").map((n) => n.id)).toEqual(["n2"]);
  });

  it("does not delete another user's note", async () => {
    insertNote({ id: "bobs", userId: "bob" });

    expect(await deleteNote("bobs")).toEqual({ error: "Note not found" });
    expect(getNoteById("bob", "bobs")).not.toBeNull();
  });

  it("reports a database failure", async () => {
    insertNote({ id: "n1" });
    failNextWrite();
    expect(await deleteNote("n1")).toEqual({ error: "Failed to delete note" });
  });
});
