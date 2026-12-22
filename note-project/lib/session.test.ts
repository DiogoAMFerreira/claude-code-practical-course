import { expect, it, vi } from "vitest";
import { getCurrentUser } from "./session";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
const requestHeaders = new Headers({ cookie: "token=abc" });

vi.mock("./auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

it("returns the user of the session that belongs to the request", async () => {
  const user = { id: "alice", name: "Alice" };
  getSession.mockResolvedValue({ user, session: { id: "s1" } });

  expect(await getCurrentUser()).toEqual(user);
  expect(getSession).toHaveBeenCalledWith({ headers: requestHeaders });
});

it("returns null when logged out", async () => {
  getSession.mockResolvedValue(null);
  expect(await getCurrentUser()).toBeNull();
});
