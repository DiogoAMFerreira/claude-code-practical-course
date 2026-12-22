import { get, query, run } from "./db";
import { generatePublicSlug } from "./public-slug";

export type Note = {
  id: string;
  userId: string;
  title: string;
  contentJson: string;
  isPublic: boolean;
  publicSlug: string | null;
  createdAt: string;
  updatedAt: string;
};

/** The fields shown in note lists, without the possibly large content. */
export type NoteSummary = Pick<Note, "id" | "title" | "isPublic" | "updatedAt">;

type NoteRow = {
  id: string;
  user_id: string;
  title: string;
  content_json: string;
  is_public: number;
  public_slug: string | null;
  created_at: string;
  updated_at: string;
};

function rowToNote(row: NoteRow): Note {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    contentJson: row.content_json,
    isPublic: row.is_public === 1,
    publicSlug: row.public_slug,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Stores a new private note. The caller validates the title and content. */
export function createNote(
  userId: string,
  { title, contentJson }: Pick<Note, "title" | "contentJson">
): Note {
  const now = new Date().toISOString();
  const note: Note = {
    id: crypto.randomUUID(),
    userId,
    title,
    contentJson,
    isPublic: false,
    publicSlug: null,
    createdAt: now,
    updatedAt: now,
  };
  run(
    `INSERT INTO notes (id, user_id, title, content_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [note.id, userId, title, contentJson, now, now]
  );
  return note;
}

/**
 * Changes only the given fields. Returns null if the user has no such note.
 * The caller validates the title and content.
 */
export function updateNote(
  userId: string,
  noteId: string,
  { title, contentJson }: Partial<Pick<Note, "title" | "contentJson">>
): Note | null {
  run(
    `UPDATE notes
     SET title = COALESCE(?, title), content_json = COALESCE(?, content_json), updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [title ?? null, contentJson ?? null, new Date().toISOString(), noteId, userId]
  );
  return getNoteById(userId, noteId);
}

/**
 * Shares or unshares a note. An already shared note keeps its slug, and unsharing clears it.
 * Returns null if the user has no such note.
 */
export function setNotePublic(userId: string, noteId: string, isPublic: boolean): Note | null {
  const now = new Date().toISOString();
  if (isPublic) {
    run(
      `UPDATE notes
       SET is_public = 1, public_slug = COALESCE(public_slug, ?), updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [generatePublicSlug(), now, noteId, userId]
    );
  } else {
    run(
      `UPDATE notes
       SET is_public = 0, public_slug = NULL, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [now, noteId, userId]
    );
  }
  return getNoteById(userId, noteId);
}

/** Returns whether a note was deleted, which is false if the user has no such note. */
export function deleteNote(userId: string, noteId: string): boolean {
  return run("DELETE FROM notes WHERE id = ? AND user_id = ?", [noteId, userId]) > 0;
}

export function getNotesByUser(userId: string): NoteSummary[] {
  const rows = query<Pick<NoteRow, "id" | "title" | "is_public" | "updated_at">>(
    `SELECT id, title, is_public, updated_at FROM notes
     WHERE user_id = ? ORDER BY updated_at DESC`,
    [userId]
  );
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    isPublic: row.is_public === 1,
    updatedAt: row.updated_at,
  }));
}

export function getNoteById(userId: string, noteId: string): Note | null {
  const row = get<NoteRow>("SELECT * FROM notes WHERE id = ? AND user_id = ?", [noteId, userId]);
  return row ? rowToNote(row) : null;
}

export function getNoteByPublicSlug(slug: string): Note | null {
  const row = get<NoteRow>("SELECT * FROM notes WHERE public_slug = ? AND is_public = 1", [slug]);
  return row ? rowToNote(row) : null;
}
