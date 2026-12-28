# Changelog

## Unreleased

### Added

- Search for parts across 109 Turkish distributors and maker shops through the HTTP API or the MCP `part_search` tool. Searches support provider selection, a per-provider result limit and a stock filter.
- Compare offers using the shop’s currency, quantity price breaks, VAT basis and stock information. Look up a product’s description and technical specifications with `get_product`.
- Robiz searches include the shop’s model and quantity prices when present in its product file.
- Choose compact or full search results. Provider errors and format-change warnings appear alongside the offers from shops that answered. Warnings link to a prefilled issue form.
- Use the Docker image to run the HTTP server or MCP over stdio. The HTTP server also supports Streamable HTTP and exposes an OpenAPI description.

### Changed

- Running the API locally requires Node.js 22.12 or later for Hono 5 and its Node.js adapter. The Docker image continues to use Node.js 24.

### Fixed

- Robotistan and Motorobit model searches prioritize matching boards before the result limit, including Raspberry Pi capacity variants.
- Robo90, Robolink Market, Ankarobot and Samm Market promote exact titles and plain capacity variants before the result limit.
- Compact HTTP and MCP searches rank exact code and title matches across providers.
- Samm Market reads its new T-Soft storefront and finds Raspberry Pi 5 boards with or without a space in the capacity. Its `unitPrice` is now before VAT. Use `unitPriceIncVat` for the price including VAT. Both prices and the tax rate come from the shop.
- Entegreci searches the current public catalogue and returns the displayed stock counts, quantity prices and product details.
- Maker Fabrika search reads Qukasoft product cards that also carry a shop-specific CSS class.
- Komponent Store reads its current search and product pages, including VAT-inclusive prices and availability.
- T-Soft shops read additional search pages when needed to fill the offer limit and request in-stock results directly for stock-only searches.
- Akımla reads stock and discounts from its current cards. Pil Paketi returns coming-soon products without a price.
- SolarAVM keeps exact technical terms found in product descriptions, including MPPT.
- Devre Marketi requests TRY consistently and recognizes dollar prices with a trailing currency sign.
- Faz Nötr reads undiscounted OpenCart prices from the shop's single-price cards.
- Linux uses Node's HTTPS client for Faz Nötr and Pil Yurdu searches and details. Requests retain the project's User-Agent and rate limits.
- The live contract workflow validates provider IDs and reports passed, failed and skipped counts.
- Tunç Enerji reads its new Cube Entegre catalogue and product pages.
- SolarBurda uses its new public catalogue for search and product details. `unitPrice` now includes VAT in TRY. The shop's original foreign-currency price retains its own VAT basis. Products sold by quote have no price breaks. Stock inquiries leave availability unknown.
- Özdisan searches read the public category tables and use their stock codes to resolve exact product matches. Product details reuse the specifications from the search.
- Search results recognize PlatinMarket price-on-request cards. A timeout while reading a shop’s response is reported as a provider error.
