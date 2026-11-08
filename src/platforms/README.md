# Platform adapters

Many shops run on the same e-commerce platform (T-Soft, ikas, Ticimax, IdeaSoft, Shopify, ...). A platform adapter here reads search results and product pages for that platform once; a shop on it then needs only a small provider in `src/providers/<id>/` with its domain, region, price basis and any mapping overrides.

Planned: `tsoft/` (Robotistan, Direnç.net), `ikas/` (Samm Market).

Platform adapters follow the same rules as providers: raw responses are described with zod schemas and parsed with `parseEnvelope` / `parseItems` from `src/providers/schema.ts`, so a platform update shows up as a format-change warning instead of wrong data.
