import { readJsonObject } from "@/lib/json-body";
import { setNotePublic } from "@/lib/notes";
import { getCurrentUser } from "@/lib/session";

type ShareRouteContext = {
  params: Promise<{ id: string }>;
};

/** Shares or unshares one of the current user's notes. */
export async function POST(request: Request, { params }: ShareRouteContext) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });

  const body = await readJsonObject(request);
  if ("error" in body) return Response.json(body, { status: 400 });

  const { isPublic } = body.value;
  if (typeof isPublic !== "boolean")
    return Response.json({ error: "isPublic must be a boolean" }, { status: 400 });

  const { id } = await params;
  try {
    const note = setNotePublic(user.id, id, isPublic);
    if (!note) return Response.json({ error: "Note not found" }, { status: 404 });
    return Response.json({
      id: note.id,
      isPublic: note.isPublic,
      publicSlug: note.publicSlug,
    });
  } catch {
    return Response.json({ error: "Failed to update sharing" }, { status: 500 });
  }
}
