export const DEFAULT_TITLE = "Untitled note";
export const DEFAULT_CONTENT_JSON = JSON.stringify({ type: "doc", content: [] });
export const MAX_TITLE_LENGTH = 255;

type Result = { value: string } | { error: string };

/** Trims the title. An empty title uses `fallback` if given, otherwise it is an error. */
export function validateTitle(title: string, fallback?: string): Result {
  const value = title.trim() || fallback;
  if (!value) return { error: "Title is required" };
  if (value.length > MAX_TITLE_LENGTH)
    return { error: `Title must be ${MAX_TITLE_LENGTH} characters or fewer` };
  return { value };
}

/** Checks that the string is a TipTap document and returns it as normalized JSON. */
export function validateContentJson(contentJson: string): Result {
  let parsed: unknown;
  try {
    parsed = JSON.parse(contentJson);
  } catch {
    return { error: "Invalid note content" };
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as Record<string, unknown>).type !== "doc" ||
    !Array.isArray((parsed as Record<string, unknown>).content)
  ) {
    return { error: "Invalid note content shape" };
  }

  return { value: JSON.stringify(parsed) };
}
