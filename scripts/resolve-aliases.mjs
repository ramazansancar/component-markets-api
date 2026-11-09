// After `tsc`: turns the "@/..." imports in dist (tsconfig `paths`, rooted at src)
// into relative ones, since Node does not read tsconfig. tsx reads `paths` itself,
// so development, tests and the contract run need no step like this.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
let rewritten = 0;
for (const name of readdirSync(dist, { recursive: true })) {
  if (!name.endsWith(".js")) continue;
  const file = join(dist, name);
  const text = readFileSync(file, "utf8");
  const next = text.replace(/((?:from|import)\s*\(?\s*)"@\/([^"]+)"/g, (_whole, lead, target) => {
    const path = relative(dirname(file), join(dist, target)).split(sep).join("/");
    rewritten++;
    return `${lead}"${path.startsWith(".") ? path : `./${path}`}"`;
  });
  if (next !== text) writeFileSync(file, next);
}
console.log(`resolve-aliases: ${rewritten} import(s) made relative in dist`);
