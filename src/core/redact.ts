/**
 * Removes secrets from text before it is logged or returned to a caller.
 *
 * Provider APIs sometimes echo a request back inside an error body, and an error
 * message travels further than anyone expects - into logs, MCP transcripts,
 * CI output. So every string leaving this process through those paths goes
 * through here, and redaction does not depend on each call site remembering.
 */
export class Redactor {
  private readonly secrets: string[];

  constructor(secrets: readonly string[] = []) {
    // Longest first, so a secret that contains another is replaced whole.
    this.secrets = [...new Set(secrets.filter((value) => value.length >= 6))].sort((a, b) => b.length - a.length);
  }

  redact(text: string): string {
    let result = text;
    for (const secret of this.secrets) {
      result = result.split(secret).join("[redacted]");
    }
    return result
      .replace(/(authorization["']?\s*[:=]\s*["']?)(bearer|jwt|apikey)\s+[^\s"',}]+/gi, "$1$2 [redacted]")
      .replace(/\b(bearer|jwt)\s+[A-Za-z0-9._~+/=-]{20,}/gi, "$1 [redacted]")
      .replace(/("(?:access_token|refresh_token|client_secret|id_token)"\s*:\s*")[^"]*"/gi, '$1[redacted]"');
  }
}
