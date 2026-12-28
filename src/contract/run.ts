import { loadConfig } from "@/core/config.js";
import { PROVIDERS } from "@/providers/registry.js";
import { createService } from "@/service/service.js";

/**
 * Live contract check: runs each configured provider's `meta.contract.query`
 * against the real provider and checks the answer still parses.
 *
 *   pnpm contract                  every configured provider
 *   pnpm contract ozdisan mouser   only these
 *
 * Unit tests replay saved fixtures, so they cannot notice a provider changing
 * its format; this can. It makes real requests, so it is not part of the
 * Docker check. Exits 1 when any provider fails, finds nothing for its
 * contract query, or answers with a format-change warning.
 */
const main = async (): Promise<number> => {
  const config = loadConfig(
    process.env,
    PROVIDERS.map((module) => module.meta)
  );
  const service = createService(config, { onWarning: () => {} });
  const wanted = process.argv.slice(2).map((id) => id.toLowerCase());
  const targets = PROVIDERS.filter((module) => wanted.length === 0 || wanted.includes(module.meta.id));
  const unknown = wanted.filter((id) => !PROVIDERS.some((module) => module.meta.id === id));
  if (unknown.length) {
    console.error(`Unknown provider(s): ${unknown.join(", ")}`);
    return 1;
  }
  if (targets.length === 0) {
    console.log("No providers installed yet.");
    return 0;
  }

  let failed = 0;
  let skippedCount = 0;
  for (const module of targets) {
    const { id, contract } = module.meta;
    const result = await service.search({ query: contract.query, providers: [id], limit: 5 });
    const skipped = result.skipped.find((entry) => entry.provider === id);
    if (skipped) {
      skippedCount++;
      console.log(`SKIP ${id}: ${skipped.reason}${skipped.missingEnv ? ` (set ${skipped.missingEnv.join(", ")})` : ""}`);
      continue;
    }
    const entry = result.results[0]!;
    const warnings = result.warnings.filter((warning) => warning.provider === id);
    const problems: string[] = [];
    if (!entry.ok) problems.push(`${entry.error.code}: ${entry.error.message}`);
    else if (entry.offers.length === 0) problems.push(`no offers for "${contract.query}"`);
    // The first offer's details too, for providers that can read them.
    const firstUrl = entry.ok ? entry.offers[0]?.url : undefined;
    let detailsNote = "";
    if (firstUrl && module.meta.capabilities.details === "yes") {
      try {
        const details = await service.getProduct({ provider: id, url: firstUrl });
        warnings.push(...details.warnings);
        const product = details.product;
        if (!product) problems.push(`no details from ${firstUrl}`);
        // Not a failure: plenty of products have no text. Printed to see how much each shop gives.
        else detailsNote = `; details: ${product.description?.length ?? 0} chars, ${product.specs.length} specs, mpn ${product.mpn ?? "-"}`;
      } catch (error) {
        problems.push(`get_product ${firstUrl}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    for (const warning of warnings) {
      problems.push(
        `${warning.code} (${warning.subject}, skipped ${warning.skipped}): ${warning.issues.join("; ")}\n    report: ${warning.reportIssueUrl}`
      );
    }

    if (problems.length) {
      failed++;
      console.log(`FAIL ${id} "${contract.query}"\n  ${problems.join("\n  ")}`);
    } else {
      console.log(`OK   ${id} "${contract.query}": ${entry.ok ? entry.offers.length : 0} offer(s)${detailsNote}`);
    }
  }
  console.log(`Contract results: ${targets.length - failed - skippedCount} passed, ${failed} failed, ${skippedCount} skipped.`);
  return failed ? 1 : 0;
};

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
