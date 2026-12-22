import { run } from "@/lib/db";

export const EMPTY_DOC = JSON.stringify({ type: "doc", content: [] });

export function resetDb() {
  run("DELETE FROM notes");
  run("DELETE FROM user");
  for (const id of ["alice", "bob"]) {
    run("INSERT INTO user (id, name, email) VALUES (?, ?, ?)", [id, id, `${id}@example.com`]);
  }
}

interface NoteSeed {
  id: string;
  userId?: string;
  title?: string;
  contentJson?: string;
  isPublic?: boolean;
  slug?: string | null;
  updatedAt?: string;
}

export function insertNote({
  id,
  userId = "alice",
  title = "Seeded",
  contentJson = EMPTY_DOC,
  isPublic = false,
  slug = null,
  updatedAt = "2025-01-01T00:00:00.000Z",
}: NoteSeed) {
  run(
    `INSERT INTO notes (id, user_id, title, content_json, is_public, public_slug, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, title, contentJson, isPublic ? 1 : 0, slug, updatedAt]
  );
}
