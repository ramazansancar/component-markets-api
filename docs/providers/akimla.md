# Akımla

Turkish shop for professional and hobby electronics, <https://www.akimla.com>. Id: `akimla`. Runs on superKET, read through the [superKET platform adapter](../../src/platforms/superket/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and prices. `robots.txt` allows it, and carries Cloudflare's content signals, `search=yes, ai-train=no, use=reference`, saying nothing either way about `ai-input`. This project trains nothing: it looks up products when asked and links back to the shop. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first result page is read (24 products).

## Prices and stock

- Prices are in TL. **VAT is not known (verify):** no page says whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- A discount keeps the price before it in `extra.listPrice`.
- A card's cart button says whether it is in stock: `stock: 0` when it is disabled ("Stokta Yok"). No count. **Every product seen on 2026-11-09 was marked out of stock**, in search results and in the product page's schema.org data alike, so that is what offers say **(verify)**.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data (stock code, barcode, brand).

## Shipping

Free shipping from 1000 TL, as the product page says (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
