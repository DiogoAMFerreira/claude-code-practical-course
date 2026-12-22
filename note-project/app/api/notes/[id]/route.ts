import { readJsonObject } from "@/lib/json-body";
import { validateContentJson, validateTitle } from "@/lib/note-validation";
import { deleteNote, getNoteById, updateNote } from "@/lib/notes";
import { getCurrentUser } from "@/lib/session";

type NoteRouteContext = {
  params: Promise<{ id: string }>;
};

/** Returns one of the current user's notes, with contentJson as an object. */
export async function GET(_request: Request, { params }: NoteRouteContext) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });

  const { id } = await params;
  try {
    const note = getNoteById(user.id, id);
    if (!note) return Response.json({ error: "Note not found" }, { status: 404 });
    // Parsed inside the try block because stored content can be corrupt.
    return Response.json({ ...note, contentJson: JSON.parse(note.contentJson) });
  } catch {
    return Response.json({ error: "Failed to load note" }, { status: 500 });
  }
}

/** Changes the title, the content or both. contentJson is an object, not a string. */
export async function PUT(request: Request, { params }: NoteRouteContext) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });

  const body = await readJsonObject(request);
  if ("error" in body) return Response.json(body, { status: 400 });

  const { title, contentJson } = body.value;
  if (title === undefined && contentJson === undefined)
    return Response.json({ error: "Title or content is required" }, { status: 400 });

  const changes: { title?: string; contentJson?: string } = {};
  if (title !== undefined) {
    if (typeof title !== "string")
      return Response.json({ error: "Title must be a string" }, { status: 400 });
    const validTitle = validateTitle(title);
    if ("error" in validTitle) return Response.json(validTitle, { status: 400 });
    changes.title = validTitle.value;
  }
  if (contentJson !== undefined) {
    const validContent = validateContentJson(JSON.stringify(contentJson));
    if ("error" in validContent) return Response.json(validContent, { status: 400 });
    changes.contentJson = validContent.value;
  }

  const { id } = await params;
  try {
    const note = updateNote(user.id, id, changes);
    if (!note) return Response.json({ error: "Note not found" }, { status: 404 });
    return Response.json({ ...note, contentJson: JSON.parse(note.contentJson) });
  } catch {
    return Response.json({ error: "Failed to update note" }, { status: 500 });
  }
}

/** Permanently deletes one of the current user's notes. */
export async function DELETE(_request: Request, { params }: NoteRouteContext) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });

  const { id } = await params;
  try {
    if (!deleteNote(user.id, id))
      return Response.json({ error: "Note not found" }, { status: 404 });
    return new Response(null, { status: 204 });
  } catch {
    return Response.json({ error: "Failed to delete note" }, { status: 500 });
  }
}
