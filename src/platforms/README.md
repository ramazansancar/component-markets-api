# Platform adapters

Many shops run on the same e-commerce platform (T-Soft, ikas, Ticimax, IdeaSoft, Shopify, ...). A platform adapter here reads search results and product pages for that platform once; a shop on it then needs only a small provider in `src/providers/<id>/` with its domain, region, price basis and any mapping overrides.

- `tsoft/`: T-Soft storefronts, read from the search result page's embedded product data. Used by Robotistan, Direnç.net and seven more shops. A T-Soft shop is a provider of a few lines: `createTsoftProvider({ meta, baseUrl })`.
- `ideasoft/`: IdeaSoft storefronts. Their themes differ from shop to shop, so the search result page is not read; a search takes the search box's suggestion list (`/catalog/search`, JSON with stock, up to ten products) and then the product pages of the best matching ones, where the platform declares each product's prices for the shop's scripts (`pageParams`). `createIdeasoftProvider({ meta, baseUrl })`.
- `ikas/`: ikas storefronts (Next.js). Products come from the platform's storefront GraphQL API, asked the way the shop's theme asks it: the public client settings (API key, storefront, routing, sales channel, price list) are read from a page of the shop and kept for 12 hours, then `searchProducts` returns results in relevance order with every variant's stock and prices. `createIkasProvider({ meta, baseUrl })`.
- `woocommerce/`: WooCommerce shops, read from the public Store API (`/wp-json/wc/store/v1/products?search=`): JSON, no key. `createWooProvider({ meta, baseUrl })`.
- `platinmarket/`: PlatinMarket storefronts, read from the search result page (ISO-8859-9) of the platform's default theme: name, link, the price in the product's own currency and the TL price with VAT. `createPlatinProvider({ meta, baseUrl })`.
- `ticimax/`: Ticimax storefronts, read from the JSON endpoint their pages draw product lists from (`/api/product/GetProductList`): prices without VAT and the VAT on them, stock count, stock code, barcode, brand, free-shipping flag. The list is ranked here, since the platform's search also matches descriptions. `createTicimaxProvider({ meta, baseUrl })`.
- `opencart/`: OpenCart storefronts, read from the search result page. Themes differ but keep the core's card and price classes; the VAT view of each price is told from the amounts, since the labels vary. `createOpenCartProvider({ meta, baseUrl })`. Robiz runs on OpenCart too, but publishes a product file and asks clients to use that: see `src/providers/robiz`.

A platform adapter also says where a product page keeps its description, in its `PRODUCT_PAGE` (see `src/providers/details.ts`): that is all `get_product` needs. WooCommerce reads the same from its Store API.

Platform adapters follow the same rules as providers: raw responses are described with zod schemas and parsed with `parseEnvelope` / `parseItems` from `src/providers/schema.ts`, so a platform update shows up as a format-change warning instead of wrong data.
