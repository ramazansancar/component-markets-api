import { readFileSync } from "node:fs";

/**
 * The package version, read once from package.json. Resolved relative to this
 * file so it works from src/ under tsx and from dist/ after a build.
 */
export const VERSION: string = (() => {
  try {
    const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
    return String(pkg.version ?? "0.0.0");
  } catch {
    return "0.0.0";
  }
})();
