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
])("creates the %s table on startup", (table, expected) => {
  expect(columns(table)).toEqual(expected);
});

it.each(["session", "account"])("links %s to the user table", (table) => {
  expect(query(`SELECT "from", "table", "to" FROM pragma_foreign_key_list(?)`, [table])).toEqual([
    { from: "userId", table: "user", to: "id" },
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
