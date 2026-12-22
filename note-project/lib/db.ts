import Database from "better-sqlite3";

const g = globalThis as typeof globalThis & { _db?: InstanceType<typeof Database> };

const SCHEMA = `
  -- better-auth tables
  CREATE TABLE IF NOT EXISTS user (
    id            TEXT    PRIMARY KEY,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    emailVerified INTEGER NOT NULL DEFAULT 0,
    image         TEXT,
    createdAt     TEXT    NOT NULL DEFAULT (datetime('now')),
    updatedAt     TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS session (
    id          TEXT PRIMARY KEY,
    userId      TEXT NOT NULL,
    token       TEXT NOT NULL UNIQUE,
    expiresAt   TEXT NOT NULL,
    ipAddress   TEXT,
    userAgent   TEXT,
    createdAt   TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt   TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (userId) REFERENCES user(id)
  );

  CREATE TABLE IF NOT EXISTS account (
    id                    TEXT PRIMARY KEY,
    userId                TEXT NOT NULL,
    accountId             TEXT NOT NULL,
    providerId            TEXT NOT NULL,
    accessToken           TEXT,
    refreshToken          TEXT,
    accessTokenExpiresAt  TEXT,
    refreshTokenExpiresAt TEXT,
    scope                 TEXT,
    idToken               TEXT,
    password              TEXT,
    createdAt             TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt             TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (userId) REFERENCES user(id)
  );

  CREATE TABLE IF NOT EXISTS verification (
    id         TEXT PRIMARY KEY,
    identifier TEXT NOT NULL,
    value      TEXT NOT NULL,
    expiresAt  TEXT NOT NULL,
    createdAt  TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- App table
  CREATE TABLE IF NOT EXISTS notes (
    id           TEXT    PRIMARY KEY,
    user_id      TEXT    NOT NULL,
    title        TEXT    NOT NULL,
    content_json TEXT    NOT NULL,
    is_public    INTEGER NOT NULL DEFAULT 0,
    public_slug  TEXT    UNIQUE,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES user(id)
  );

  CREATE INDEX IF NOT EXISTS idx_notes_user_id    ON notes(user_id);
  CREATE INDEX IF NOT EXISTS idx_notes_public_slug ON notes(public_slug);
  CREATE INDEX IF NOT EXISTS idx_notes_is_public  ON notes(is_public);
`;

/**
 * Switches the database to WAL mode. SQLite can report a locked database here without waiting for the
 * connection timeout, e.g. when the build workers all open a new database at once, so retry.
 */
function enableWal(database: InstanceType<typeof Database>) {
  const deadline = Date.now() + 5000;
  for (;;) {
    try {
      database.pragma("journal_mode = WAL");
      return;
    } catch (err) {
      const isBusy = err instanceof Database.SqliteError && err.code.startsWith("SQLITE_BUSY");
      if (!isBusy || Date.now() >= deadline) throw err;
      // Synchronous sleep, because better-sqlite3 and this module are synchronous.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
}

function openDatabase(): InstanceType<typeof Database> {
  const database = new Database(process.env.DB_PATH ?? "data/app.db");
  try {
    enableWal(database);
    // Take the write lock first, so that processes starting together create the tables one by one.
    database.transaction(() => database.exec(SCHEMA)).immediate();
    return database;
  } catch (err) {
    database.close();
    throw err;
  }
}

g._db ??= openDatabase();

/** Returns the one shared connection, which survives hot reloads. */
export function getDb(): InstanceType<typeof Database> {
  return g._db!;
}

export const db = getDb();

export function query<T>(sql: string, params: unknown[] = []): T[] {
  return getDb()
    .prepare(sql)
    .all(...params) as T[];
}

export function get<T>(sql: string, params: unknown[] = []): T | undefined {
  return getDb()
    .prepare(sql)
    .get(...params) as T | undefined;
}

/** Returns the number of inserted, updated or deleted rows. */
export function run(sql: string, params: unknown[] = []): number {
  return getDb()
    .prepare(sql)
    .run(...params).changes;
}
