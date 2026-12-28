# Akımla

Turkish shop for professional and hobby electronics, <https://www.akimla.com>. Id: `akimla`. Runs on Qukasoft, read through the [Qukasoft platform adapter](../../src/platforms/qukasoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and prices. `robots.txt` allows it, and carries Cloudflare's content signals, `search=yes, ai-train=no, use=reference`, saying nothing either way about `ai-input`. This project trains nothing: it looks up products when asked and links back to the shop. It reads every result page of a search (24 products each), spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Every result page is read, newest first, by following the pager's link to the next page (`&sayfa=2` and on; Akımla writes `&pageing=2`), so a broad word costs one request per page: on 2026-11-10 "sensör" was 41 pages on Voltaj and "pil" 72 on Pil Paketi, about a minute or more at 1.5 s a page. The shop has no relevance order, and its best-seller order is no closer to the query.

## Prices and stock

- Prices are in TL with VAT: the cart states its total with VAT, and it equals the product price (checked by hand, 2026-11-09). The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- A discount keeps the price before it in `extra.listPrice`.
- The current cards use explicit stock labels. “Stokta” means in stock without a count, “Stokta yok” means sold out. Other labels leave availability unknown. Checked on [Arduino](https://www.akimla.com/arama?k=arduino), [motor](https://www.akimla.com/arama?k=motor) and [wireless](https://www.akimla.com/arama?k=kablosuz) results on 2026-12-28.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data (stock code, barcode, brand).

## Shipping

Free shipping from 1000 TL, as the product page says (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
