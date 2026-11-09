/**
 * Data a Next.js App Router page sends with its HTML: `self.__next_f.push([1, "..."])`
 * script blocks, whose strings together hold the props the server rendered.
 * Read as data; nothing is executed.
 */

/** The page's flight payload, its string chunks joined. Empty when the page has none. */
export const flightPayload = (html: string): string => {
  const parts: string[] = [];
  for (const [, literal] of html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g)) {
    try {
      const [kind, text] = JSON.parse(literal!) as [number, unknown];
      if (kind === 1 && typeof text === "string") parts.push(text);
    } catch {}
  }
  return parts.join("");
};

/** The balanced JSON value (array or object) starting at `start`, respecting strings. */
const balanced = (text: string, start: number): string | null => {
  let depth = 0;
  let inString = false;
  for (let index = start; index < text.length; index++) {
    const char = text[index];
    if (inString) {
      if (char === "\\") index++;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "[" || char === "{") depth++;
    else if (char === "]" || char === "}") {
      depth--;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }
  return null;
};

/** The first value of a key in the payload, parsed, e.g. flightValue(payload, "products"). null when not there or unreadable. */
export const flightValue = (payload: string, key: string): unknown => {
  const at = payload.indexOf(`"${key}":`);
  if (at < 0) return null;
  const start = at + key.length + 3;
  const opening = payload[start];
  if (opening !== "[" && opening !== "{") return null;
  const literal = balanced(payload, start);
  if (!literal) return null;
  try {
    return JSON.parse(literal);
  } catch {
    return null;
  }
};
