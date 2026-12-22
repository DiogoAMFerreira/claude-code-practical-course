export interface TipTapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface TipTapNode {
  type: string;
  text?: string;
  marks?: TipTapMark[];
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOptional(value: unknown, check: (value: unknown) => boolean): boolean {
  return value === undefined || check(value);
}

function isMark(value: unknown): value is TipTapMark {
  return isObject(value) && typeof value.type === "string" && isOptional(value.attrs, isObject);
}

function isNode(value: unknown): value is TipTapNode {
  return (
    isObject(value) &&
    typeof value.type === "string" &&
    (value.type === "text"
      ? typeof value.text === "string"
      : isOptional(value.text, (text) => typeof text === "string")) &&
    isOptional(value.attrs, isObject) &&
    isOptional(value.marks, (marks) => Array.isArray(marks) && marks.every(isMark)) &&
    isOptional(value.content, (content) => Array.isArray(content) && content.every(isNode))
  );
}

/** Parses stored note content. Returns null if it is not JSON or not shaped like a TipTap document. */
export function parseTipTapDocument(contentJson: string): TipTapNode | null {
  try {
    const parsed: unknown = JSON.parse(contentJson);
    return isNode(parsed) && parsed.type === "doc" ? parsed : null;
  } catch {
    return null;
  }
}
