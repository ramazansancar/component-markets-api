# component-markets-api

[![Providers](https://img.shields.io/badge/providers-109-2ea44f)](docs/providers/README.md#supported) [![Distributors](https://img.shields.io/badge/distributors-70-1f6feb)](docs/providers/README.md#supported) [![Maker shops](https://img.shields.io/badge/maker%20shops-39-1f6feb)](docs/providers/README.md#supported) [![Marketplaces](https://img.shields.io/badge/marketplaces-0-lightgrey)](docs/providers/README.md#supported) [![Platform adapters](https://img.shields.io/badge/platform%20adapters-13-orange)](src/platforms/README.md) [![Countries](https://img.shields.io/badge/countries-1-informational)](docs/providers/README.md#supported) [![License](https://img.shields.io/badge/license-MIT-green)](LICENSE) [![Node](https://img.shields.io/badge/node-%3E%3D22.12-339933)](package.json) [![MCP](https://img.shields.io/badge/MCP-stdio%20%7C%20Streamable%20HTTP-8a2be2)](#run-with-docker)

HTTP API and MCP server for electronic component markets: search parts across distributors and maker shops in parallel, and compare price and stock side by side.

![Three store catalogs feed into one MCP search for LM358, followed by an example comparison of prices and stock](./docs/assets/readme-search-flow.png)

> **Status:** early development. The HTTP API, MCP server, provider contract and format-change checks are in place, and Turkish storefronts are available. See [docs/PLAN.md](docs/PLAN.md).

## Why

Existing tools cover one shop, or only the big global distributors. Here every market is a provider folder with one shared contract, so anyone can add the shop they buy from - a local distributor, a maker shop, a regional marketplace - and its offers line up next to the others:

- **One offer model** for stock, price breaks, MOQ, order multiples, packaging, lead time, lifecycle and datasheet.
- **Region aware:** where stock ships from, where it ships to, and whether customs are local, paid by the seller (DDP) or by the buyer (DAP).
- **Honest prices:** each offer says whether VAT and duties are included, so prices on different bases are not compared as if they were the same.
- **Shared platform adapters:** shops built on the same e-commerce platform reuse one reader ([src/platforms](src/platforms/README.md)).
- **Format-change warnings:** provider responses are checked against schemas. When a provider changes its format, results carry a `provider_schema_changed` warning with a link to a pre-filled issue instead of silently wrong data.

## Providers

### Supported

The directory lists store IDs, access methods, stock reporting and individual guides. Use `GET /providers` or the MCP tool `providers_list` to see which providers are configured. [Supported provider directory](docs/providers/README.md#supported)

### Coming

Mouser, DigiKey and LCSC are planned global providers. See the [project plan](docs/PLAN.md).

Your shop is missing? Open an issue, or add it: a shop on a supported platform is a provider of a few lines (see [src/platforms](src/platforms/README.md) and [src/providers/_template](src/providers/_template/index.ts)).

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

Node 22.12 or later. Any package manager works. The repository tracks pnpm's lockfile.

```sh
pnpm install && pnpm build && pnpm start     # or: npm install && npm run build && npm start
```

## Configuration

Everything is optional; set what you need in `.env` (start from [.env.example](.env.example)) or in your MCP client's configuration.

| Variable | Default | |
| --- | --- | --- |
| `PROVIDERS` | every provider | Provider ids to search, comma-separated. Unset: all of them |
| `DISABLED_PROVIDERS` | none | Provider ids to leave out, applied after `PROVIDERS` |
| `HOST` / `PORT` | `127.0.0.1` / `8792` | Where the HTTP server listens |
| `API_TOKEN` | none | Bearer token required on every request but `/health`; set it before exposing the server |
| `ALLOWED_HOSTS` | none | Extra host names answered without `API_TOKEN` |
| `LOG_LEVEL` | `info` | `silent`, `error`, `info` or `debug` |
| `CACHE_TTL_SECONDS` / `CACHE_MAX_ENTRIES` | `300` / `500` | Response cache; `0` turns it off |
| `GITHUB_TOKEN` | none | Lets the MCP `issue_report` tool file format-change reports |

### Choosing providers

A search asks every provider at once. To keep answers short and fast, or to search only the shops you buy from, list them in `PROVIDERS`. An unknown id stops the server at start, naming the known ones, so a typo cannot quietly drop a shop.

In `.env`, for both the HTTP server and MCP:

```sh
PROVIDERS=robotistan,direnc,samm,robocombo,ozdisan
```

For one MCP client only, pass it on the command line (Docker) or in `env` (Node):

```json
{
  "mcpServers": {
    "component-markets": {
      "command": "docker",
      "args": ["compose", "--progress", "quiet", "run", "--rm", "-T", "-e", "PROVIDERS=robotistan,direnc,samm,robocombo,ozdisan", "mcp"]
    }
  }
}
```

```json
{
  "mcpServers": {
    "component-markets": {
      "command": "node",
      "args": ["/path/to/component-markets-api/dist/mcp/stdio.js"],
      "env": { "PROVIDERS": "robotistan,direnc,samm,robocombo,ozdisan" }
    }
  }
}
```

A starting point, the providers whose sites rank in the [Tranco list](https://tranco-list.eu/list/947N2/1000000) of the most visited million domains (list 947N2, read 2026-11-10), most visited first. The other 86 are not in that list; that says nothing about their prices or stock.

```sh
# Components, development boards, maker parts
PROVIDERS=robotistan,robo90,ozdisan,direnc,karakoyelektronik,samm,merterelektronik,robolinkmarket,komponentci,motorobit,e-komponent,robocombo,robotzade,robiz,ulutaselektronik,voltaj,robotronik,hatfonelektronik
# Batteries, filament, solar
PROVIDERS=pilpaketi,filamentmarketim,voltpilbatarya,yapibahce,pilevreni
```

## HTTP API

| Endpoint | |
| --- | --- |
| `GET /` | Service version, endpoint directory, providers and cache statistics |
| `GET /health` | Liveness probe, never authenticated |
| `GET /providers` | Installed providers, whether each is configured, region, customs model, price basis |
| `GET /search?q=&providers=&limit=&inStock=` | Search across providers in parallel; `inStock=1` leaves out offers the shop says are sold out |
| `GET /product?provider=&url=` | One product's description and technical data, from a search result's address |
| `GET /cache`, `DELETE /cache` | Response cache statistics, and emptying it |
| `GET /openapi.json` | OpenAPI 3.1 description |
| `POST /log` | Relay an MCP server log entry. Send JSON with a nonempty `message` and optional `source` and `level` fields |
| `POST /mcp` | MCP over Streamable HTTP |

A provider that fails is listed with its error; the others still answer. Providers that need keys and have none are listed under `skipped` with the variables to set.

## MCP tools

| Tool | |
| --- | --- |
| `providers_list` | Providers, configuration, region and price basis |
| `part_search` | Search across providers; `inStockOnly: true` leaves out offers the shop says are sold out |
| `get_product` | One product's description and technical data, for the few offers being compared |
| `issue_report` | Only with `GITHUB_TOKEN`: files a format-change report, as a dry run first |

MCP answers are compact by default, sized for a model's context: each offer gives the seller, the name (which usually carries the key spec, such as "8GB"), the price with VAT, stock and address, plus flags that change what price or stock means; what holds for a whole shop (VAT basis, shipping terms) is stated once, and shops with no match are listed by id. `detail: "full"` returns every field (codes, brand, price breaks with and without VAT, other currencies). On 2026-11-10 a "raspberry pi 5" search over 108 providers was 47 KB compact against 321 KB full. The HTTP API answers in full by default and compact with `detail=compact`.

Compact search ranks offers across shops by exact product code, exact title and title with only a capacity suffix, in that order. Ties keep their existing order. The result limit applies to each provider before the offers are combined.

With `inStockOnly`, the service keeps offers with unknown stock and drops offers marked as sold out. It also asks T-Soft and Qukasoft shops for their in-stock lists where available. Each provider's `soldOutHidden` counts only the offers the service removed after receiving the results. Products already hidden by a shop are excluded from that count.

Some shops answer a search that finds nothing with unrelated products (their newest, or the same few on every query). When not one of a shop's offers mentions the query in its name, codes, brand or address, that shop's answer is left out, counted in `unmatchedHidden` and listed under `unmatched` in compact answers; a shop where even one offer mentions it is kept whole. `keepUnmatched: true` (HTTP `unmatched=1`) keeps every answer. Words that count are those with a letter that are not a number with a unit (`8gb`, `100w`), and numbers of three digits or more (`18650`); long words match without their last two letters, so Turkish endings still match.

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

To report a wrong price or a failing shop, or to suggest a shop, open an issue with one of the [issue forms](.github/ISSUE_TEMPLATE).

The [live provider contract workflow](.github/workflows/provider-contract.yml) checks storefront responses each Monday using Docker on Ubuntu. You can run it manually for the full registry or a single provider ID. The log lists failures, prefilled provider-change links and the number of providers that passed, failed or were skipped.

[Contribution guide](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

User-visible changes are listed in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE)
