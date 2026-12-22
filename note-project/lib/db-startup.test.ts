import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const g = globalThis as typeof globalThis & { _db?: InstanceType<typeof Database> };
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "nextnotes-db-"));
  vi.stubEnv("DB_PATH", path.join(dir, "app.db"));
  vi.resetModules();
});

afterEach(() => {
  g._db?.close();
  delete g._db;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true });
});

/** Makes the first calls of pragma() fail with the given SQLite error code. */
function failPragma(code: string, times: number) {
  const original = Database.prototype.pragma;
  return vi.spyOn(Database.prototype, "pragma").mockImplementation(function (
    this: InstanceType<typeof Database>,
    ...args
  ) {
    if (times-- > 0) throw new Database.SqliteError("simulated", code);
    return original.apply(this, args);
  });
}

it("opens the database file from DB_PATH", async () => {
  const { getDb } = await import("./db");

  expect(getDb().name).toBe(path.join(dir, "app.db"));
  expect(existsSync(path.join(dir, "app.db"))).toBe(true);
});

it("keeps existing data when the app starts again", async () => {
  const first = await import("./db");
  first.run("INSERT INTO user (id, name, email) VALUES ('u1', 'U', 'u1@example.com')");
  const firstConnection = first.getDb();
  firstConnection.close();
  delete g._db;
  vi.resetModules();

  const second = await import("./db");
  expect(second.getDb()).not.toBe(firstConnection);
  expect(second.query("SELECT id FROM user")).toEqual([{ id: "u1" }]);
});

it("retries when another process locks the new database", async () => {
  const pragma = failPragma("SQLITE_BUSY", 2);
  const { getDb } = await import("./db");

  expect(pragma).toHaveBeenCalledTimes(3);
  expect(getDb().pragma("journal_mode", { simple: true })).toBe("wal");
});

it("does not keep a half-initialized connection after another error", async () => {
  failPragma("SQLITE_IOERR", 1);

  await expect(import("./db")).rejects.toThrow("simulated");
  expect(g._db).toBeUndefined();
});
