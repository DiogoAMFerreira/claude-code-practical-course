import { beforeEach, describe, expect, it } from "vitest";
import { insertNote, resetDb } from "@/test/db";
import {
  createNote,
  deleteNote,
  getNoteById,
  getNoteByPublicSlug,
  getNotesByUser,
  setNotePublic,
  updateNote,
} from "./notes";

beforeEach(resetDb);

describe("createNote", () => {
  const data = { title: "Title", contentJson: '{"type":"doc","content":[]}' };

  it("returns the new private note exactly as it is stored", () => {
    const note = createNote("alice", data);

    expect(note).toMatchObject({ ...data, userId: "alice", isPublic: false, publicSlug: null });
    expect(new Date(note.createdAt).toISOString()).toBe(note.createdAt);
    expect(note.updatedAt).toBe(note.createdAt);
    expect(getNoteById("alice", note.id)).toEqual(note);
  });

  it("gives each note its own id and only the owner access", () => {
    const first = createNote("alice", data);
    const second = createNote("alice", data);

    expect(first.id).not.toBe(second.id);
    expect(getNotesByUser("alice")).toHaveLength(2);
    expect(getNoteById("bob", first.id)).toBeNull();
  });
});

describe("updateNote", () => {
  const OLD = "2025-01-01T00:00:00.000Z";
  const contentJson = '{"type":"doc","content":[{"type":"paragraph"}]}';

  it.each([
    ["title and content", { title: "New", contentJson }],
    ["only the title", { title: "New" }],
    ["only the content", { contentJson }],
    ["only the timestamp when no field is given", {}],
  ])("updates %s and returns the stored note", (_name, data) => {
    insertNote({ id: "n1", title: "Original", isPublic: true, slug: "slug", updatedAt: OLD });
    insertNote({ id: "n2", title: "Other", updatedAt: OLD });
    const before = getNoteById("alice", "n1")!;
    const other = getNoteById("alice", "n2");

    const note = updateNote("alice", "n1", data)!;

    expect(note).toEqual({ ...before, ...data, updatedAt: note.updatedAt });
    expect(note.updatedAt > OLD).toBe(true);
    expect(getNoteById("alice", "n1")).toEqual(note);
    expect(getNoteById("alice", "n2")).toEqual(other);
  });

  it("returns null for a missing note or another user's note and changes nothing", () => {
    insertNote({ id: "bobs", userId: "bob" });
    const before = getNoteById("bob", "bobs");

    expect(updateNote("alice", "bobs", { title: "Hacked" })).toBeNull();
    expect(updateNote("alice", "missing", { title: "New" })).toBeNull();
    expect(getNoteById("bob", "bobs")).toEqual(before);
  });
});

describe("setNotePublic", () => {
  const OLD = "2025-01-01T00:00:00.000Z";

  it("shares only the given note under a new slug and returns the stored note", () => {
    insertNote({ id: "n1", updatedAt: OLD });
    insertNote({ id: "n2", updatedAt: OLD });
    const before = getNoteById("alice", "n1")!;
    const other = getNoteById("alice", "n2");

    const note = setNotePublic("alice", "n1", true)!;

    expect(note).toEqual({
      ...before,
      isPublic: true,
      publicSlug: expect.stringMatching(/^[A-Za-z0-9_-]{16,}$/),
      updatedAt: note.updatedAt,
    });
    expect(note.updatedAt > OLD).toBe(true);
    expect(getNoteByPublicSlug(note.publicSlug!)).toEqual(note);
    expect(getNoteById("alice", "n2")).toEqual(other);
  });

  it("keeps the slug when the note is already shared", () => {
    insertNote({ id: "n1", isPublic: true, slug: "existing" });
    expect(setNotePublic("alice", "n1", true)?.publicSlug).toBe("existing");
  });

  it("clears the slug when unsharing and creates a new one when sharing again", () => {
    insertNote({ id: "n1", isPublic: true, slug: "existing", updatedAt: OLD });

    const note = setNotePublic("alice", "n1", false)!;
    expect(note).toMatchObject({ isPublic: false, publicSlug: null });
    expect(note.updatedAt > OLD).toBe(true);
    expect(getNoteById("alice", "n1")).toEqual(note);
    expect(getNoteByPublicSlug("existing")).toBeNull();

    expect(setNotePublic("alice", "n1", true)?.publicSlug).not.toBe("existing");
  });

  it.each([true, false])(
    "returns null for a missing or another user's note and changes nothing (isPublic: %s)",
    (isPublic) => {
      insertNote({ id: "bobs", userId: "bob", isPublic: !isPublic, slug: isPublic ? null : "bob" });
      const before = getNoteById("bob", "bobs");

      expect(setNotePublic("alice", "bobs", isPublic)).toBeNull();
      expect(setNotePublic("alice", "missing", isPublic)).toBeNull();
      expect(getNoteById("bob", "bobs")).toEqual(before);
    }
  );
});

describe("deleteNote", () => {
  it("deletes only the given note and returns true", () => {
    insertNote({ id: "n1" });
    insertNote({ id: "n2" });

    expect(deleteNote("alice", "n1")).toBe(true);
    expect(getNotesByUser("alice").map((n) => n.id)).toEqual(["n2"]);
    expect(deleteNote("alice", "n1")).toBe(false);
  });

  it("returns false for a missing note or another user's note and deletes nothing", () => {
    insertNote({ id: "bobs", userId: "bob" });

    expect(deleteNote("alice", "bobs")).toBe(false);
    expect(deleteNote("alice", "missing")).toBe(false);
    expect(getNoteById("bob", "bobs")).not.toBeNull();
  });
});

describe("getNotesByUser", () => {
  it("returns only the user's notes, most recently updated first", () => {
    insertNote({ id: "old", updatedAt: "2025-01-01T00:00:00.000Z" });
    insertNote({ id: "new", updatedAt: "2025-02-01T00:00:00.000Z" });
    insertNote({ id: "bobs", userId: "bob" });

    expect(getNotesByUser("alice").map((n) => n.id)).toEqual(["new", "old"]);
  });

  it("returns only the summary fields, without the content", () => {
    insertNote({ id: "n1", title: "Shared", isPublic: true, slug: "slug" });
    insertNote({ id: "n2", title: "Private", updatedAt: "2024-01-01T00:00:00.000Z" });

    expect(getNotesByUser("alice")).toEqual([
      { id: "n1", title: "Shared", isPublic: true, updatedAt: "2025-01-01T00:00:00.000Z" },
      { id: "n2", title: "Private", isPublic: false, updatedAt: "2024-01-01T00:00:00.000Z" },
    ]);
  });

  it("returns an empty list when there are no notes", () => {
    expect(getNotesByUser("alice")).toEqual([]);
  });
});

describe("getNoteById", () => {
  it("maps the database row to a Note", () => {
    insertNote({ id: "n1", title: "Title", isPublic: true, slug: "slug" });

    expect(getNoteById("alice", "n1")).toEqual({
      id: "n1",
      userId: "alice",
      title: "Title",
      contentJson: '{"type":"doc","content":[]}',
      isPublic: true,
      publicSlug: "slug",
      createdAt: expect.any(String),
      updatedAt: "2025-01-01T00:00:00.000Z",
    });
  });

  it("does not return another user's note or a missing one", () => {
    insertNote({ id: "bobs", userId: "bob" });

    expect(getNoteById("alice", "bobs")).toBeNull();
    expect(getNoteById("alice", "missing")).toBeNull();
  });
});

describe("getNoteByPublicSlug", () => {
  it("returns a shared note", () => {
    insertNote({ id: "n1", isPublic: true, slug: "shared" });
    expect(getNoteByPublicSlug("shared")?.id).toBe("n1");
  });

  it("returns null for an unknown slug or a note that is not public", () => {
    insertNote({ id: "n1", isPublic: false, slug: "stale" });
    expect(getNoteByPublicSlug("stale")).toBeNull();
    expect(getNoteByPublicSlug("unknown")).toBeNull();
  });
});
