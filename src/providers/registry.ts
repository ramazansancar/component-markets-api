import { direncProvider } from "./direnc/index.js";
import { ozdisanProvider } from "./ozdisan/index.js";
import { robotistanProvider } from "./robotistan/index.js";
import type { ProviderModule } from "./types.js";

/**
 * Every provider this project ships, in the order results are listed.
 *
 * Adding one is one line here plus its folder; see src/providers/_template.
 * `_template` itself is deliberately not listed.
 */
export const PROVIDERS: readonly ProviderModule[] = [ozdisanProvider, robotistanProvider, direncProvider];

/** Minimum spacing between requests to each host, collected from the providers. */
export const hostIntervalsOf = (modules: readonly ProviderModule[]): Record<string, number> =>
  Object.assign({}, ...modules.map((module) => module.hostIntervals ?? {}));
