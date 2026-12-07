# Contributing

Contributions can add a shop, improve an adapter, or document a change in a storefront response. Use the issue form that matches your report. [Issue forms](https://github.com/ramazansancar/component-markets-api/issues/new/choose)

## Test locally

Run the same type, formatting and fixture tests as CI. Docker is enough to run them.

```sh
docker build --target check .
```

Run the development server at `http://127.0.0.1:8792` if you need to verify HTTP behavior.

```sh
docker compose -f docker-compose.dev.yml up --build dev
```

## Add a provider

1. Check the registry and platform adapters for an existing integration. Put the storefront configuration in `src/providers/<id>/`. Use the shop's domain or company name for the ID. Start from the provider template for a shop that needs its own adapter. [Registry](src/providers/registry.ts) · [Platform adapters](src/platforms/README.md) · [Provider template](src/providers/_template/index.ts)
2. Verify the public search and product pages or documented API, including the shop's robots.txt. Compare representative products and record the evidence for price basis, currency and stock. Use the shared HTTP client with the project's User-Agent, per-host spacing and backoff. Read only public catalogue data and keep cart, checkout and account operations outside the adapter.
3. Describe the raw fields the adapter uses in `api.ts` with Zod. Use `parseEnvelope` and `parseItems` to surface response changes. Map the result to `Offer`, which uses `null` for unknown fields and preserves the original currency and VAT basis. Add `getProduct` for public product details. [Provider types](src/providers/types.ts) · [Validation helpers](src/providers/schema.ts)
4. Save trimmed real responses in `src/__tests__/fixtures/<id>/` or the shared platform's fixture directory. Remove credentials, cookies and personal data. Test the search mapping, relevant price and stock cases, product details and changed response shapes.
5. Register the provider alphabetically and update the README badge counts. Add `docs/providers/<id>.md` with access, pricing, VAT, stock, and any limits, using official source links and check dates. Set `meta.contract.query` to a search expected to keep finding products. List any new configuration variables in `.env.example` with placeholder values.
6. Set `meta.documentation.access` and `meta.documentation.stock` from the provider guide and run `pnpm providers:docs` to regenerate the directory. Run the local checks and one live contract check for the provider. In your pull request, give the reason for the change and the verification results. Keep commits focused and use Conventional Commits. [Provider directory](docs/providers/README.md#supported) · [PR template](.github/pull_request_template.md) · [Conventional Commits](https://www.conventionalcommits.org/)

Generate the table and run the contract check with Docker.

```sh
docker build --target source -t component-markets-api:dev .
docker compose -f docker-compose.dev.yml run --rm check pnpm providers:docs
docker compose -f docker-compose.dev.yml run --rm contract <provider-id>
```

Use English for code and repository documentation. Keep Markdown paragraphs and list items on single lines. Contributions are made under the project's MIT license. [License](LICENSE)
