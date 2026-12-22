import { getNotesByUser, type NoteSummary } from "@/lib/notes";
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
