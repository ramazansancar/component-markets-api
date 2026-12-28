# Devre Marketi

Turkish shop for industrial interface boards (relay, transistor, triac and signal isolation boards), <https://devremarketi.com>. Id: `devremarketi`. Runs on WooCommerce, read through the search page reader in the [WooCommerce platform adapter](../../src/platforms/woocommerce/search-page.ts).

## Access

No key. The shop's Store API lists only a few products and finds nothing for common words, so the adapter reads the search page, `/?s=<query>&post_type=product`, by the classes WooCommerce gives product cards. `robots.txt` allows it. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

The shop's search also matches descriptions, so results may not mention the query in their name.

## Prices and stock

- The adapter requests TRY from the shop's currency selector for both search and product details. The same [relay search](https://devremarketi.com/?s=role&post_type=product&currency=TRY) can display a lira prefix or a [dollar suffix](https://devremarketi.com/?s=role&post_type=product&currency=USD). The offer keeps the currency the shop actually returned. Checked 2026-12-28.
- Prices include VAT, although the page's schema.org data says `valueAddedTaxIncluded: false`: checked in the cart by hand (2026-11-09). The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- A product with variations shows a range: the offer's price is the lowest, and `extra.priceRange` holds both. A discount sets `extra.discountPercent`.
- No stock count on the cards: `stock` is `null` with `extra.inStock: true`, or `0` when the card is out of stock.
- `get_product` reads the product page: description, attributes, and `extra.variations`, with each option's code, price, price before a discount and stock count.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
