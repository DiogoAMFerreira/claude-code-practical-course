"use server";

import { auth } from "@/lib/auth";
import { DEFAULT_TITLE, validateContentJson, validateTitle } from "@/lib/note-validation";
import * as notes from "@/lib/notes";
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

  let note: notes.Note;
  try {
    note = notes.createNote(session.user.id, {
      title: validTitle.value,
      contentJson: validContent.value,
    });
  } catch {
    return { error: "Failed to create note" };
  }

  redirect(`/notes/${note.id}`);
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

  let note: notes.Note | null;
  try {
    note = notes.updateNote(session.user.id, noteId, {
      title: validTitle.value,
      contentJson: validContent.value,
    });
  } catch {
    return { error: "Failed to update note" };
  }
  if (!note) return { error: "Note not found" };

  redirect(`/notes/${noteId}`);
}

export async function toggleNoteSharing(
  noteId: string,
  isPublic: boolean
): Promise<{ error: string } | { isPublic: boolean; publicSlug: string | null }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/authenticate");

  let note: notes.Note | null;
  try {
    note = notes.setNotePublic(session.user.id, noteId, isPublic);
  } catch {
    return { error: "Failed to update sharing" };
  }
  if (!note) return { error: "Note not found" };

  return { isPublic: note.isPublic, publicSlug: note.publicSlug };
}

export async function deleteNote(noteId: string): Promise<{ error: string } | void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/authenticate");

  let deleted: boolean;
  try {
    deleted = notes.deleteNote(session.user.id, noteId);
  } catch {
    return { error: "Failed to delete note" };
  }
  if (!deleted) return { error: "Note not found" };

  redirect("/dashboard");
}
