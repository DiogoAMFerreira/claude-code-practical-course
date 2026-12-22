import { headers } from "next/headers";
import { auth } from "./auth";

/** Returns the logged-in user, or null. Only call this on the server, during a request. */
export async function getCurrentUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}
