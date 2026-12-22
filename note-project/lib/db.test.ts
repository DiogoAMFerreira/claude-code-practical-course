import { expect, it, vi } from "vitest";
import { db, get, getDb, query, run } from "./db";

it("always returns the same connection", () => {
  expect(getDb()).toBe(getDb());
  expect(getDb()).toBe(db);
});

it("reuses the connection when the module is reloaded", async () => {
  const before = getDb();
  vi.resetModules();
  const reloaded = await import("./db");

  expect(reloaded.getDb).not.toBe(getDb);
  expect(reloaded.getDb()).toBe(before);
});

it("is the connection used by query, get and run", () => {
  run("INSERT INTO user (id, name, email) VALUES (?, ?, ?)", ["u1", "U", "u1@example.com"]);
  const sql = "SELECT id FROM user";

  expect(getDb().prepare(sql).all()).toEqual([{ id: "u1" }]);
  expect(query(sql)).toEqual([{ id: "u1" }]);
  expect(get(sql)).toEqual({ id: "u1" });
});
