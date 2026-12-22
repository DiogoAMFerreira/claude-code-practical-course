import { randomBytes } from "node:crypto";

/** Returns an unguessable, URL-safe slug: 128 random bits as 22 base64url characters. */
export function generatePublicSlug(): string {
  return randomBytes(16).toString("base64url");
}
