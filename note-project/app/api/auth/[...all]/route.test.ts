import { beforeAll, expect, it, vi } from "vitest";
import { get } from "@/lib/db";

const ORIGIN = "http://localhost:3000";
const password = "Password123!";

let route: typeof import("./route");

// Uses the real better-auth config with the in-memory database, nothing is mocked.
beforeAll(async () => {
  // better-auth reads these when lib/auth.ts is loaded.
  vi.stubEnv("BETTER_AUTH_SECRET", "test-only-secret-that-is-never-used-in-production");
  vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
  route = await import("./route");
  return () => vi.unstubAllEnvs();
});

function post(path: string, body: object, cookie = "") {
  return route.POST(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, cookie },
      body: JSON.stringify(body),
    })
  );
}

async function getSession(cookie: string) {
  const headers = { cookie };
  const response = await route.GET(new Request(`${ORIGIN}/api/auth/get-session`, { headers }));
  expect(response.status).toBe(200);
  return response.json();
}

/** Returns the cookies of a response in the form the browser sends them back. */
function cookiesOf(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

it("signs up, logs out and logs in with email and password", async () => {
  const email = "alice@example.com";

  const signUp = await post("/sign-up/email", { name: "Alice", email, password });
  expect(signUp.status).toBe(200);
  expect(signUp.headers.get("set-cookie")).toMatch(/HttpOnly/i);
  const cookie = cookiesOf(signUp);
  expect(await getSession(cookie)).toMatchObject({ user: { name: "Alice", email } });

  expect((await post("/sign-out", {}, cookie)).status).toBe(200);
  expect(await getSession(cookie)).toBeNull();

  const signIn = await post("/sign-in/email", { email, password });
  expect(signIn.status).toBe(200);
  expect(await getSession(cookiesOf(signIn))).toMatchObject({ user: { email } });
});

it("stores the password only as a hash", async () => {
  const email = "bob@example.com";
  await post("/sign-up/email", { name: "Bob", email, password });

  const account = get<{ providerId: string; password: string }>(
    "SELECT providerId, password FROM account WHERE userId = (SELECT id FROM user WHERE email = ?)",
    [email]
  );
  expect(account?.providerId).toBe("credential");
  expect(account?.password).toBeTruthy();
  expect(account?.password).not.toContain(password);
});

it("rejects a wrong password", async () => {
  const email = "carol@example.com";
  await post("/sign-up/email", { name: "Carol", email, password });

  const response = await post("/sign-in/email", { email, password: "WrongPassword123!" });
  expect(response.status).toBe(401);
  expect(response.headers.get("set-cookie")).toBeNull();
});

it("rejects a password that is too short", async () => {
  const email = "dave@example.com";
  const response = await post("/sign-up/email", { name: "Dave", email, password: "short" });

  expect(response.status).toBe(400);
  expect(get("SELECT id FROM user WHERE email = ?", [email])).toBeUndefined();
});
