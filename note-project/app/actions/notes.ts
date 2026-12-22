"use server";

import { auth } from "@/lib/auth";
import { run, get } from "@/lib/db";
import { DEFAULT_TITLE, validateContentJson, validateTitle } from "@/lib/note-validation";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export async function createNote(
  title: string,
  contentJson: string
): Promise<{ error: string } | void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/authenticate");

  const validTitle = validateTitle(title, DEFAULT_TITLE);
  if ("error" in validTitle) return validTitle;

  const validContent = validateContentJson(contentJson);
  if ("error" in validContent) return validContent;

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    run(
      `INSERT INTO notes (id, user_id, title, content_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, session.user.id, validTitle.value, validContent.value, now, now]
    );
  } catch {
    return { error: "Failed to create note" };
  }

  redirect(`/notes/${id}`);
}

export async function updateNote(
  noteId: string,
  title: string,
  contentJson: string
): Promise<{ error: string } | void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/authenticate");

  const validTitle = validateTitle(title);
  if ("error" in validTitle) return validTitle;

  const validContent = validateContentJson(contentJson);
  if ("error" in validContent) return validContent;

  const existing = get<{ id: string }>("SELECT id FROM notes WHERE id = ? AND user_id = ?", [
    noteId,
    session.user.id,
  ]);
  if (!existing) return { error: "Note not found" };

  try {
    run(
      `UPDATE notes SET title = ?, content_json = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [validTitle.value, validContent.value, new Date().toISOString(), noteId, session.user.id]
    );
  } catch {
    return { error: "Failed to update note" };
  }

  redirect(`/notes/${noteId}`);
}

export async function toggleNoteSharing(
  noteId: string,
  isPublic: boolean
): Promise<{ error: string } | { isPublic: boolean; publicSlug: string | null }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/authenticate");

  const existing = get<{ id: string; public_slug: string | null }>(
    "SELECT id, public_slug FROM notes WHERE id = ? AND user_id = ?",
    [noteId, session.user.id]
  );
  if (!existing) return { error: "Note not found" };

  const now = new Date().toISOString();

  if (isPublic) {
    const slug = existing.public_slug ?? crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    try {
      run(
        "UPDATE notes SET is_public = 1, public_slug = ?, updated_at = ? WHERE id = ? AND user_id = ?",
        [slug, now, noteId, session.user.id]
      );
    } catch {
      return { error: "Failed to update sharing" };
    }
    return { isPublic: true, publicSlug: slug };
  } else {
    try {
      run(
        "UPDATE notes SET is_public = 0, public_slug = NULL, updated_at = ? WHERE id = ? AND user_id = ?",
        [now, noteId, session.user.id]
      );
    } catch {
      return { error: "Failed to update sharing" };
    }
    return { isPublic: false, publicSlug: null };
  }
}

export async function deleteNote(noteId: string): Promise<{ error: string } | void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/authenticate");

  const existing = get<{ id: string }>("SELECT id FROM notes WHERE id = ? AND user_id = ?", [
    noteId,
    session.user.id,
  ]);
  if (!existing) return { error: "Note not found" };

  try {
    run("DELETE FROM notes WHERE id = ? AND user_id = ?", [noteId, session.user.id]);
  } catch {
    return { error: "Failed to delete note" };
  }

  redirect("/dashboard");
}
