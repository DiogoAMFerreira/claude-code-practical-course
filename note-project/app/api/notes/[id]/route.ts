import { getNoteById } from "@/lib/notes";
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
