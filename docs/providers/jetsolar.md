# Jet Solar

Turkish solar energy shop: inverters, MPPT charge controllers (Victron, Mexxsun and others), panels and batteries, <https://www.jetsolar.com.tr>. Id: `jetsolar`. Runs on softtr, read through the [softtr platform adapter](../../src/platforms/softtr/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?pagename=search&q=<query>`, and takes each product card's name, link and price. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

## Prices and stock

- Prices are in TL with VAT: the product page says "Kdv Dahil". The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- Some products are sold by quote ("Özel Teklif"): no price, `extra.priceOnRequest: true`.
- A discount ("%25" on the card) shows the earlier price above the price; it is kept in `extra.listPrice` (3 of 37 "mppt" cards on 2026-11-10, each 25 percent off).
- No stock count on the cards. The shop's badge, such as "Aynı Gün Kargo", is in `extra.badge`.
- `get_product` reads the product page: description, and its schema.org data with the product code (`VM II PREMIUM+ 4.2K`).

## Shipping

Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: not known.
