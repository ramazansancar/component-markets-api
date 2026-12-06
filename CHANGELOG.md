# Changelog

## Unreleased

### Added

- Search for parts across 109 Turkish distributors and maker shops through the HTTP API or the MCP `part_search` tool. Searches support provider selection, a per-provider result limit and a stock filter.
- Compare offers using the shop’s currency, quantity price breaks, VAT basis and stock information. Look up a product’s description and technical specifications with `get_product`.
- Robiz searches include the shop’s model and quantity prices when present in its product file.
- Choose compact or full search results. Provider errors and format-change warnings appear alongside the offers from shops that answered. Warnings link to a prefilled issue form.
- Use the Docker image to run the HTTP server or MCP over stdio. The HTTP server also supports Streamable HTTP and exposes an OpenAPI description.

### Fixed

- Robotistan and Motorobit model searches prioritize matching boards before the result limit, including Raspberry Pi capacity variants.
- Robo90, Robolink Market, Ankarobot and Samm Market promote exact titles and plain capacity variants before the result limit.
- Compact HTTP and MCP searches rank exact code and title matches across providers.
- Samm Market finds Raspberry Pi 5 boards when the capacity is entered without a space, such as `8GB`.
- Entegreci searches the current public catalogue and returns the displayed stock counts, quantity prices and product details.
- Maker Fabrika search reads Qukasoft product cards that also carry a shop-specific CSS class.
- Komponent Store reads its current search and product pages, including VAT-inclusive prices and availability.
- Robotistan, Robo90 and Robolink Market read additional T-Soft search pages when the requested offer limit requires them.
- Özdisan searches follow exact product redirects.
- Search results recognize PlatinMarket price-on-request cards. A timeout while reading a shop’s response is reported as a provider error.
