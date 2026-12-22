/** Reads a request body that must be a JSON object. The fields still need validation. */
export async function readJsonObject(
  request: Request
): Promise<{ value: Record<string, unknown> } | { error: string }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { error: "Invalid JSON body" };
  }
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return { error: "Request body must be a JSON object" };
  return { value: body as Record<string, unknown> };
}
