import type { z } from "zod";
import { ProviderSchemaError } from "../core/errors.js";
import { providerChangeIssueUrl } from "../core/project.js";
import { type Offer, OfferSchema, type ProviderWarning } from "./types.js";

/**
 * Checks on what providers send, so a change on their side becomes a warning
 * instead of a crash or a wrong price.
 *
 * Adapters describe the raw response with a zod schema in their api.ts, and
 * only the fields they read. Write those schemas loose: `z.looseObject` so
 * fields the provider adds are ignored, `.nullish()` where the provider is
 * known to leave a field out. What remains strict is what the adapter needs,
 * and that is exactly what should be noticed when it goes away.
 */

const MAX_ISSUES = 20;

/** zod issues as "path: expectation" lines. Values are never included. */
export const formatIssues = (error: z.ZodError, prefix = ""): string[] =>
  error.issues.slice(0, MAX_ISSUES).map((issue) => {
    const path = [prefix, ...issue.path.map(String)].filter(Boolean).join(".") || "(root)";
    return `${path}: ${issue.message}`;
  });

export const schemaWarning = (
  code: ProviderWarning["code"],
  provider: string,
  subject: string,
  issues: string[],
  skipped: number | "all"
): ProviderWarning => ({
  code,
  provider,
  subject,
  message:
    code === "provider_schema_changed"
      ? `Type change: ${provider} sent a ${subject} in a format this adapter does not expect` +
        (skipped === "all" ? ", so nothing could be read from it" : `, so ${skipped} item(s) were left out`) +
        ". The provider has probably changed its response. Please report it with reportIssueUrl."
      : `${provider}'s adapter produced ${skipped} offer(s) that break the offer contract and were left out. ` +
        "This is a bug in the adapter. Please report it with reportIssueUrl.",
  issues,
  skipped,
  reportIssueUrl: providerChangeIssueUrl(provider, subject, issues),
});

/**
 * Parses the top level of a response. Without it nothing can be read, so a
 * mismatch throws {@link ProviderSchemaError}; the service turns that into
 * this provider's error plus a warning, and the other providers still answer.
 */
export const parseEnvelope = <S extends z.ZodType>(provider: string, subject: string, schema: S, data: unknown): z.infer<S> => {
  const result = schema.safeParse(data);
  if (!result.success) throw new ProviderSchemaError(provider, subject, formatIssues(result.error));
  return result.data;
};

/**
 * Parses list items one by one: an item that does not fit is left out and
 * counted in one warning, and the rest are returned. One odd product must
 * not hide the forty good ones next to it.
 */
export const parseItems = <S extends z.ZodType>(
  provider: string,
  subject: string,
  schema: S,
  items: readonly unknown[]
): { items: z.infer<S>[]; warnings: ProviderWarning[] } => {
  const parsed: z.infer<S>[] = [];
  const issues: string[] = [];
  let skipped = 0;

  items.forEach((item, index) => {
    const result = schema.safeParse(item);
    if (result.success) {
      parsed.push(result.data);
      return;
    }
    skipped++;
    // Items usually break the same way; keep the distinct problems, not one per item.
    for (const line of formatIssues(result.error, `[${index}]`)) {
      const general = line.replace(/^\[\d+\]/, "[]");
      if (issues.length < MAX_ISSUES && !issues.includes(general)) issues.push(general);
    }
  });

  return {
    items: parsed,
    warnings: skipped ? [schemaWarning("provider_schema_changed", provider, subject, issues, skipped)] : [],
  };
};

/**
 * Checks an adapter's own output against the offer contract. Run by the
 * service on every answer, so an adapter mistake never reaches a caller as an
 * offer with a missing price or a non-ISO currency.
 */
export const checkOffers = (provider: string, offers: readonly unknown[]): { offers: Offer[]; warnings: ProviderWarning[] } => {
  const valid: Offer[] = [];
  const issues: string[] = [];
  let skipped = 0;

  offers.forEach((offer, index) => {
    const result = OfferSchema.safeParse(offer);
    if (result.success && result.data.provider === provider) {
      valid.push(result.data);
      return;
    }
    skipped++;
    const lines = result.success ? [`[${index}].provider: expected "${provider}"`] : formatIssues(result.error, `[${index}]`);
    for (const line of lines) {
      const general = line.replace(/^\[\d+\]/, "[]");
      if (issues.length < MAX_ISSUES && !issues.includes(general)) issues.push(general);
    }
  });

  return {
    offers: valid,
    warnings: skipped ? [schemaWarning("adapter_output_invalid", provider, "offer", issues, skipped)] : [],
  };
};
