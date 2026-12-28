# Plan

> **Status:** Phase 1 (skeleton) done. Statements about a provider's API marked **(verify)** are to be checked against the provider's own documentation before code depends on them.

## Goal

Search electronic components (ICs, sensors, passives, modules, development boards) across many markets at once and compare price and stock, through an HTTP API, an MCP server and a CLI. Anyone can add a market as a provider with one shared contract.

Non-goals: carts, orders, logins or anything that writes to a provider. Every provider call is a read.

## Architecture

```text
src/
├── main.ts                 HTTP server (Hono)
├── core/                   config, HttpClient, cache, errors, redaction, version, project constants
├── providers/
│   ├── types.ts            the contract: zod schemas for Offer, ProviderMeta, Shipping, PriceBasis
│   ├── schema.ts           parseEnvelope / parseItems / checkOffers and format-change warnings
│   ├── registry.ts         every provider, in listing order
│   ├── _template/          a provider to copy (not registered)
│   └── <id>/               one folder per provider
├── platforms/<platform>/   shared readers for e-commerce platforms (T-Soft, ikas, ...)
├── service/                fan-out search, GitHub issue reporter
├── mcp/                    MCP server (stdio and Streamable HTTP)
├── http/                   routes, OpenAPI, access log
├── contract/run.ts         live format check (pnpm contract)
└── __tests__/              node:test, fixtures per provider
```

Every interface calls the same service, so a search behaves the same over HTTP, MCP and CLI.

### Provider contract

A provider module exports `meta` (id, kind, access, environment variables, storefronts, shipping, price basis, capabilities, docs path, contract query) and `create({ http, credentials })`, which returns `search` and optionally `byMpn` and `bySku`. Each returns `{ offers, warnings }`.

A value the provider does not give is `null`, never a missing key. Prices keep their own currency; conversion comes later and is always labelled approximate.

Providers that need keys declare their variables in `meta.env`. They are read as one group: none set means not configured, some set is a startup error naming the missing ones.

### Format-change checks

Providers change their responses without notice. Three layers keep that from turning into wrong data:

1. **Envelope** (`parseEnvelope`): the top level of a response. If it does not match, nothing can be read: that provider's result is an error with code `provider_schema_changed`, a warning is added, and the other providers still answer.
2. **Items** (`parseItems`): each product is parsed on its own. One that does not match is left out and counted in a single warning listing the distinct problems.
3. **Output** (`checkOffers`): the service checks every offer an adapter returns against `OfferSchema`. An offer that breaks it is left out with an `adapter_output_invalid` warning: that is a bug in the adapter, not a change at the provider.

Raw schemas are loose about additions (`z.looseObject`) and strict about the fields the adapter reads. Issues list paths and expectations, never values.

Every warning carries `reportIssueUrl`, a pre-filled `provider-change` issue. With `GITHUB_TOKEN` set, the MCP tool `issue_report` files it: dry run by default, duplicate check by title, filed only on a second call with `dryRun: false` after the user agrees.

`pnpm contract` runs each provider's `meta.contract.query` live and fails on errors, empty results or warnings. The Docker check uses saved fixtures. GitHub's weekly provider contract workflow runs the live check and also accepts a provider ID for manual runs. [Workflow](../.github/workflows/provider-contract.yml)

### Comparing offers (Phase 3)

- Price basis differs: a domestic shop may show prices without VAT, a global distributor may ship duties-paid (DDP) or leave duties to the buyer (DAP). Ranking groups offers by basis or says plainly that it mixes them.
- Shipping cost is mostly not in the APIs; it is not added to totals in v1.
- MPN matching handles packaging suffixes and manufacturer name variants. Maker-shop modules often have no MPN; for those, search results are the answer.
- Currency conversion uses pluggable rate sources (`src/currency/<id>/`) with fallback; every converted amount says `approximate: true`, its source and the rate date, next to the original price.

## Configuration

| Variable | Default | |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | |
| `PORT` | `8792` | |
| `API_TOKEN` | | Bearer token for every request but `/health` |
| `ALLOWED_HOSTS` | | Extra host names answered without a token |
| `LOG_LEVEL` | `info` | `silent`, `error`, `info`, `debug` |
| `CACHE_TTL_SECONDS` | `300` | `0` disables the cache |
| `CACHE_MAX_ENTRIES` | `500` | |
| `DISABLED_PROVIDERS` | | Comma-separated ids |
| `GITHUB_TOKEN` | | Enables `issue_report`. Classic token with `public_repo` only **(verify: fine-grained tokens cannot open issues on repositories the user does not own)** |
| provider variables | | Declared in each provider's meta, listed in `.env.example` |

## Phases

1. **Skeleton** - core, provider contract, format-change checks, fan-out search, MCP (`providers_list`, `part_search`, `issue_report`), HTTP (`/health`, `/providers`, `/search`), Docker. Done.
2. **Turkish providers** - Özdisan, T-Soft platform (Robotistan, Direnç.net, Samm Market), ikas platform (Robocombo).
3. **Global providers** - Mouser, DigiKey, LCSC.
4. **Comparison** - currency sources, `part_compare`, `bom_check`, CLI.
5. **Open-source packaging** - contributing guide, issue and PR templates, CI with a scheduled contract check, generated provider table.
6. **More providers** and parametric search.
