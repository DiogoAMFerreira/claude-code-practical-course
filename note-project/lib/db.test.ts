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

it("run returns the number of changed rows", () => {
  run("INSERT INTO user (id, name, email) VALUES (?, ?, ?)", ["u2", "U", "u2@example.com"]);

  expect(run("UPDATE user SET name = ? WHERE id = ?", ["New", "u2"])).toBe(1);
  expect(run("DELETE FROM user WHERE id = ?", ["missing"])).toBe(0);
});

it("query and get bind parameters and handle no match", () => {
  const name = "Robert'); DROP TABLE user; --";
  run("INSERT INTO user (id, name, email) VALUES (?, ?, ?)", ["u3", name, "u3@example.com"]);
  const sql = "SELECT id FROM user WHERE name = ?";

  expect(query(sql, [name])).toEqual([{ id: "u3" }]);
  expect(get(sql, [name])).toEqual({ id: "u3" });
  expect(query(sql, ["missing"])).toEqual([]);
  expect(get(sql, ["missing"])).toBeUndefined();
});
