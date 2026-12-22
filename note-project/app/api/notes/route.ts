import {
  DEFAULT_CONTENT_JSON,
  DEFAULT_TITLE,
  validateContentJson,
  validateTitle,
} from "@/lib/note-validation";
import { createNote, getNotesByUser, type Note, type NoteSummary } from "@/lib/notes";
import { getCurrentUser } from "@/lib/session";

/** Lists the current user's notes, newest first, without their content. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });

  let notes: NoteSummary[];
  try {
    notes = getNotesByUser(user.id);
  } catch {
    return Response.json({ error: "Failed to load notes" }, { status: 500 });
  }
  return Response.json(notes);
}

/** Creates a note. Title and content are optional, and contentJson is an object, not a string. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return Response.json({ error: "Request body must be a JSON object" }, { status: 400 });

  const { title = DEFAULT_TITLE, contentJson } = body as Record<string, unknown>;
  if (typeof title !== "string")
    return Response.json({ error: "Title must be a string" }, { status: 400 });

  const validTitle = validateTitle(title, DEFAULT_TITLE);
  if ("error" in validTitle) return Response.json(validTitle, { status: 400 });

  const validContent = validateContentJson(
    contentJson === undefined ? DEFAULT_CONTENT_JSON : JSON.stringify(contentJson)
  );
  if ("error" in validContent) return Response.json(validContent, { status: 400 });

  let note: Note;
  try {
    note = createNote(user.id, { title: validTitle.value, contentJson: validContent.value });
  } catch {
    return Response.json({ error: "Failed to create note" }, { status: 500 });
  }
  return Response.json({ ...note, contentJson: JSON.parse(note.contentJson) }, { status: 201 });
}
