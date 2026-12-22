const SAFE_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];

/** Note JSON is user-controlled, so only allow known-safe link protocols. */
export function getSafeHref(href: unknown): string | null {
  if (typeof href !== "string") return null;
  try {
    return SAFE_PROTOCOLS.includes(new URL(href).protocol) ? href : null;
  } catch {
    return null;
  }
}
