# component-markets-api

HTTP API and MCP server for electronic component markets: search parts across distributors and maker shops in parallel, and compare price and stock side by side.

> **Status:** early development. The skeleton (HTTP API, MCP server, provider contract, format-change checks) is in place and the first provider, Özdisan, works; more are being added. See [docs/PLAN.md](docs/PLAN.md).

## Why

Existing tools cover one shop, or only the big global distributors. Here every market is a provider folder with one shared contract, so anyone can add the shop they buy from - a local distributor, a maker shop, a regional marketplace - and its offers line up next to the others:

- **One offer model** for stock, price breaks, MOQ, order multiples, packaging, lead time, lifecycle and datasheet.
- **Region aware:** where stock ships from, where it ships to, and whether customs are local, paid by the seller (DDP) or by the buyer (DAP).
- **Honest prices:** each offer says whether VAT and duties are included, so prices on different bases are not compared as if they were the same.
- **Shared platform adapters:** shops built on the same e-commerce platform reuse one reader ([src/platforms](src/platforms/README.md)).
- **Format-change warnings:** provider responses are checked against schemas. When a provider changes its format, results carry a `provider_schema_changed` warning with a link to a pre-filled issue instead of silently wrong data.

## Providers

| Id | Provider | Region | Access | Keys | Guide |
| --- | --- | --- | --- | --- | --- |
| `ozdisan` | [Özdisan](https://www.ozdisan.com) | TR | Site endpoints | None | [ozdisan.md](docs/providers/ozdisan.md) |
| `robotistan` | [Robotistan](https://www.robotistan.com) | TR | Search page (T-Soft) | None | [robotistan.md](docs/providers/robotistan.md) |
| `direnc` | [Direnç.net](https://www.direnc.net) | TR | Search page (T-Soft) | None | [direnc.md](docs/providers/direnc.md) |
| `robolink` | [Robolink Market](https://www.robolinkmarket.com) | TR | Search page (T-Soft) | None | [robolink.md](docs/providers/robolink.md) |
| `motorobit` | [Motorobit](https://www.motorobit.com) | TR | Search page (T-Soft) | None | [motorobit.md](docs/providers/motorobit.md) |
| `e-komponent` | [e-komponent](https://www.e-komponent.com) | TR | Search page (T-Soft) | None | [e-komponent.md](docs/providers/e-komponent.md) |

Planned next: Samm Market, then Mouser, DigiKey, LCSC. Proposals for more are welcome.

## Prices with and without VAT

Every price break carries both `unitPriceExVat` and `unitPriceIncVat`, and each offer says which VAT rate is behind them and whether the provider stated it (`vat.source: "provider"`) or the country's standard rate was assumed (`"standard-rate"`). A company that reclaims VAT compares prices without VAT; an individual buyer compares prices with VAT. The MCP server tells the model to use one of the two for every offer in a comparison and to say which.

## Run with Docker

```sh
cp .env.example .env            # optional: keys for providers that need them
docker compose up -d --build    # HTTP API on http://127.0.0.1:8792
```

MCP over stdio, for clients that start the server themselves (this repository's [.mcp.json](.mcp.json) does this):

```sh
docker compose run --rm -T mcp
```

The running HTTP server also speaks MCP over Streamable HTTP at `POST /mcp`.

## Run with Node

Node 22.9 or later. Any package manager works; the repository tracks pnpm's lockfile.

```sh
pnpm install && pnpm build && pnpm start     # or: npm install && npm run build && npm start
```

## HTTP API

| Endpoint | |
| --- | --- |
| `GET /health` | Liveness probe, never authenticated |
| `GET /providers` | Installed providers, whether each is configured, region, customs model, price basis |
| `GET /search?q=&providers=&limit=` | Search across providers in parallel |
| `GET /openapi.json` | OpenAPI 3.1 description |
| `POST /mcp` | MCP over Streamable HTTP |

A provider that fails is listed with its error; the others still answer. Providers that need keys and have none are listed under `skipped` with the variables to set.

## MCP tools

| Tool | |
| --- | --- |
| `providers_list` | Providers, configuration, region and price basis |
| `part_search` | Search across providers |
| `issue_report` | Only with `GITHUB_TOKEN`: files a format-change report, as a dry run first |

## When a provider changes its format

Every adapter describes the raw response it reads with a schema. A product that no longer fits is left out and counted, the rest are returned, and the result carries a warning:

```json
{
  "code": "provider_schema_changed",
  "provider": "example",
  "subject": "search item",
  "message": "Type change: example sent a search item in a format this adapter does not expect, so 2 item(s) were left out. ...",
  "issues": ["[].prices.0.price: Invalid input: expected number, received string"],
  "skipped": 2,
  "reportIssueUrl": "https://github.com/ramazansancar/component-markets-api/issues/new?template=provider-change.yml&..."
}
```

The link opens a pre-filled issue. With `GITHUB_TOKEN` set, the MCP `issue_report` tool can file it for you: it always shows the issue first, files only when called again with `dryRun: false`, and points to an open issue with the same title instead of filing a duplicate. Only the provider, what was being read and the schema problems are sent - never your query or the provider's response.

`pnpm contract` runs each provider's sample query against the live provider and fails on any warning, so a format change can be caught before users meet it.

## Development

Checks run in Docker:

```sh
docker build --target check .                                # typecheck, lint, tests
docker compose -f docker-compose.dev.yml up dev              # HTTP API with reload
docker compose -f docker-compose.dev.yml run --rm test       # tests only
docker compose -f docker-compose.dev.yml run --rm contract   # live format check
```

To add a provider, copy [src/providers/_template](src/providers/_template/index.ts) and follow the steps at its top.

## License

[MIT](LICENSE)
