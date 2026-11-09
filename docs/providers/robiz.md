# Robiz

Turkish shop for development boards, sensors, integrated circuits and robotics parts, <https://robiz.net>. Id: `robiz`. Runs on OpenCart, but is read from the product file the shop publishes rather than through a platform adapter.

## Access

No key. Robiz publishes its catalogue for dealers and bots and asks them to use it instead of its HTML pages; its `robots.txt` says the same and disallows search pages. The rules are at <https://robiz.net/veri/> (checked 2026-11-09) and the adapter follows them:

- One file, <https://robiz.net/veri/urunler.json>, about 2000 products, renewed by the shop every 30 minutes.
- At most one request every 15 minutes per running server, as a conditional request (`If-None-Match`, `If-Modified-Since`). Restarting the server starts over, so do not restart it in a loop or run `pnpm contract robiz` repeatedly.
- The User-Agent is this project's usual one with what the rules require, "Bot" in the name and an https address in parentheses: `component-markets-api-Bot (+<repository URL>)`.
- A failed request is retried once, honouring `Retry-After`. After that the wait starts at 15 minutes and doubles up to an hour.

Searches run in this project on its copy of the file: every word of the query has to appear in the name, brand, codes or categories. No page of the shop is read.

If the shop cannot be reached, the last copy keeps answering for up to 6 hours, and `fetchedAt` says when the shop last confirmed it. A file in a new format is not hidden that way: it becomes a format-change warning at once.

## Prices and stock

- Prices are what a guest sees for one piece, in TL, with and without VAT, both from the shop (`vat.source: "provider"`). The rate is worked out from the two.
- Quantity discounts are **not** in the file. Product pages can show one ("10 adet ve üzeri 126,23TL", 15% off on the two products seen), but not every product has one (none on `DSPIC33FJ16GP101-I/P`), so it cannot be worked out here and `priceBreaks` holds the price for one piece only. Check the product page before ordering ten or more.
- Discontinued products (`kapali`) have no price or address and are left out.
- No stock count. `satista` gives `stock: null` and `extra.inStock: true`; `stok_yok` gives `stock: 0`. The shop says it also marks products with only a few pieces left as `stok_yok`.
- `extra.stockText` is the shop's own wording. "10-15 Gün" and "Ön Sipariş 15 Gün" set `leadTimeDays` (the longer end), and the second also sets `extra.preorder`.
- `sku` is the shop's code (`RBZ.100.838`), `null` on some products. Codes in the file usually repeat it whatever type they are labelled with, so they count only when they differ: an `MPN` one becomes `mpn`, others go in `extra.barcodes`. Part numbers of integrated circuits are in the name (`DSPIC33FJ16GP101-I/P`), where a search finds them.
- The brand `OEM`, on most products, names no manufacturer and gives `manufacturer: null`.

## Shipping

Ships from Turkey within Turkey. Free-shipping threshold: not looked up. Deliveries abroad: **(verify)**.
