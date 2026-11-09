# Solar Merkezi

Turkish solar energy shop: inverters, panels, charge controllers, pumps and solar street lights, <https://solarmerkezi.com>. Id: `solarmerkezi`. Its own storefront, read by [its own adapter](../../src/providers/solarmerkezi/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?q=<query>`, rendered on the server, and takes each product card's name, brand, model, price and stock badge. `robots.txt` allows it; `/api/`, which it disallows, is not used. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

## Prices and stock

- Prices are in TL with VAT, as every card says ("KDV Dahil"). The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- Some products are sold by quote ("Fiyat için arayınız"): no price, `extra.priceOnRequest: true`.
- The card's stock badge gives `extra.inStock`; no count.
- The card's model is the maker's part number (`RG060.18MPMX.006`), and the product page states it as such: it fills both `sku` and `mpn`.
- `get_product` reads the product page's description and its schema.org data.

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: not known.
