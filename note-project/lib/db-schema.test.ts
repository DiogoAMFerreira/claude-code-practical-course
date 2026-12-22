import { expect, it } from "vitest";
import { query, run } from "./db";

type Column = { name: string; type: string; notnull: number; pk: number };

/** Lists the columns as "name TYPE", with "!" for required columns and "PK" for the primary key. */
function columns(table: string): string[] {
  return query<Column>(`SELECT name, type, "notnull", pk FROM pragma_table_info(?)`, [table]).map(
    (c) => `${c.name} ${c.type}${c.notnull ? "!" : ""}${c.pk ? " PK" : ""}`
  );
}

// Expected columns from SPEC.md section 5.1.
it.each([
  [
    "user",
    [
      "id TEXT PK",
      "name TEXT!",
      "email TEXT!",
      "emailVerified INTEGER!",
      "image TEXT",
      "createdAt TEXT!",
      "updatedAt TEXT!",
    ],
  ],
  [
    "session",
    [
      "id TEXT PK",
      "userId TEXT!",
      "token TEXT!",
      "expiresAt TEXT!",
      "ipAddress TEXT",
      "userAgent TEXT",
      "createdAt TEXT!",
      "updatedAt TEXT!",
    ],
  ],
  [
    "account",
    [
      "id TEXT PK",
      "userId TEXT!",
      "accountId TEXT!",
      "providerId TEXT!",
      "accessToken TEXT",
      "refreshToken TEXT",
      "accessTokenExpiresAt TEXT",
      "refreshTokenExpiresAt TEXT",
      "scope TEXT",
      "idToken TEXT",
      "password TEXT",
      "createdAt TEXT!",
      "updatedAt TEXT!",
    ],
  ],
  [
    "verification",
    [
      "id TEXT PK",
      "identifier TEXT!",
      "value TEXT!",
      "expiresAt TEXT!",
      "createdAt TEXT!",
      "updatedAt TEXT!",
    ],
  ],
  [
    "notes",
    [
      "id TEXT PK",
      "user_id TEXT!",
      "title TEXT!",
      "content_json TEXT!",
      "is_public INTEGER!",
      "public_slug TEXT",
      "created_at TEXT!",
      "updated_at TEXT!",
    ],
  ],
])("creates the %s table on startup", (table, expected) => {
  expect(columns(table)).toEqual(expected);
});

it.each([
  ["session", "userId"],
  ["account", "userId"],
  ["notes", "user_id"],
])("links %s to the user table", (table, column) => {
  expect(query(`SELECT "from", "table", "to" FROM pragma_foreign_key_list(?)`, [table])).toEqual([
    { from: column, table: "user", to: "id" },
  ]);
});

it("rejects duplicate emails and session tokens", () => {
  const addUser = (id: string) =>
    run("INSERT INTO user (id, name, email) VALUES (?, 'U', 'same@example.com')", [id]);
  const addSession = (id: string) =>
    run("INSERT INTO session (id, userId, token, expiresAt) VALUES (?, 'u1', 't', '2030')", [id]);

  addUser("u1");
  addSession("s1");

  expect(() => addUser("u2")).toThrow(/UNIQUE/);
  expect(() => addSession("s2")).toThrow(/UNIQUE/);
});

it.each([
  ["idx_notes_user_id", "user_id"],
  ["idx_notes_public_slug", "public_slug"],
  ["idx_notes_is_public", "is_public"],
])("creates the index %s on notes(%s)", (index, column) => {
  expect(
    query("SELECT tbl_name FROM sqlite_master WHERE type = 'index' AND name = ?", [index])
  ).toEqual([{ tbl_name: "notes" }]);
  expect(query("SELECT name FROM pragma_index_info(?)", [index])).toEqual([{ name: column }]);
});

it("rejects notes of unknown users and duplicate public slugs", () => {
  const addNote = (id: string, userId: string, slug: string | null) =>
    run(
      "INSERT INTO notes (id, user_id, title, content_json, public_slug) VALUES (?, ?, 'T', '{}', ?)",
      [id, userId, slug]
    );
  run("INSERT INTO user (id, name, email) VALUES ('owner', 'O', 'owner@example.com')");

  addNote("n1", "owner", "slug");
  expect(() => addNote("n2", "owner", "slug")).toThrow(/UNIQUE/);
  expect(() => addNote("n3", "nobody", null)).toThrow(/FOREIGN KEY/);

  // Any number of notes can be unshared.
  addNote("n4", "owner", null);
  addNote("n5", "owner", null);
});

it("creates notes as private with timestamps by default", () => {
  run("INSERT INTO user (id, name, email) VALUES ('author', 'A', 'author@example.com')");
  run("INSERT INTO notes (id, user_id, title, content_json) VALUES ('d1', 'author', 'T', '{}')");

  const timestamp = expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  expect(
    query("SELECT is_public, public_slug, created_at, updated_at FROM notes WHERE id = 'd1'")
  ).toEqual([{ is_public: 0, public_slug: null, created_at: timestamp, updated_at: timestamp }]);
});
