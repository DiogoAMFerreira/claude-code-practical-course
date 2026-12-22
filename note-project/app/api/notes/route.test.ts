import { beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "@/lib/db";
import { insertNote, resetDb } from "@/test/db";
import { GET } from "./route";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
// Real implementation, but spied on so that a failing read can be simulated.
vi.mock("@/lib/db", { spy: true });

beforeEach(() => {
  resetDb();
  getSession.mockResolvedValue({ user: { id: "alice" } });
});

describe("GET /api/notes", () => {
  it("returns 401 when logged out", async () => {
    insertNote({ id: "n1" });
    getSession.mockResolvedValue(null);

    const response = await GET();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Not logged in" });
  });

  it("returns an empty list when the user has no notes", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it("returns only the summary fields of the user's own notes", async () => {
    insertNote({ id: "n1" });
    insertNote({ id: "n2", userId: "bob" });

    const response = await GET();
    expect(response.status).toBe(200);
    const notes = await response.json();
    expect(notes).toHaveLength(1);
    // Exact match, so contentJson, userId or publicSlug would fail the test.
    expect(notes[0]).toEqual({
      id: "n1",
      title: expect.any(String),
      isPublic: false,
      updatedAt: expect.any(String),
    });
  });

  it("returns 500 without internal details when the database fails", async () => {
    vi.mocked(db.query).mockImplementationOnce(() => {
      throw new Error("disk I/O error");
    });

    const response = await GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to load notes" });
  });
});
