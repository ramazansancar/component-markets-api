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

/**
 * The text a `"$<id>"` reference points to. Long strings are sent as their own
 * rows, `<id>:T<length>,<text>`, with the id and the UTF-8 byte length in hex.
 * A value that is not a reference comes back as it is; null when the row is not there.
 */
export const flightText = (payload: string, value: string): string | null => {
  const id = /^\$([0-9a-f]+)$/i.exec(value)?.[1];
  if (!id) return value;
  const head = new RegExp(`(?:^|\\n)${id}:T([0-9a-f]+),`, "i").exec(payload);
  if (!head) return null;
  const start = head.index + head[0].length;
  const bytes = Number.parseInt(head[1]!, 16);
  // A character is at least one byte, so the text is within the next `bytes` characters.
  return Buffer.from(payload.slice(start, start + bytes), "utf8")
    .subarray(0, bytes)
    .toString("utf8");
};

/**
 * The first array or object value of a key in the payload, parsed, e.g.
 * flightValue(payload, "products"). Other values of the key (references such as
 * "$5f:props:...") are skipped. null when there is none or it is unreadable.
 */
export const flightValue = (payload: string, key: string): unknown => {
  const marker = `"${key}":`;
  for (let at = payload.indexOf(marker); at >= 0; at = payload.indexOf(marker, at + 1)) {
    const start = at + marker.length;
    const opening = payload[start];
    if (opening !== "[" && opening !== "{") continue;
    const literal = balanced(payload, start);
    if (!literal) return null;
    try {
      return JSON.parse(literal);
    } catch {
      return null;
    }
  }
  return null;
};
