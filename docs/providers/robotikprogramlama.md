# Robotik Programlama

Turkish shop for Arduino, ESP32, Raspberry Pi, sensors, modules and robotics kits, with training videos and projects, <https://www.robotikprogramlama.com>. Id: `robotikprogramlama`. Its own storefront (ASP.NET Core), read by [its own adapter](../../src/providers/robotikprogramlama/api.ts).

## Access

No API. The adapter reads the first page of the search result page, `/ara?query=<query>` (12 products; the page's "DAHA FAZLA ÜRÜN GÖR" button loads more), rendered on the server: each card's name, link, price and cart button. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-10. The site did not answer for a while (2026-11-09); it answered within 2.2 s on 2026-11-10.

The search box also asks `/Product/SearchAutoComplete?query=` for six suggestions (id, name, price, picture); the page gives more, so it is read instead.

## Prices

- Prices are in TL with VAT: the product page says "Kdv Dahil Toplam Fiyat". The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`). Not checked in a cart.
- The card writes the kuruş apart, `120<sup>,00</sup> TL`; the adapter reads them together. Every price seen had ,00.
- A card's price matched its product page on all 11 compared. No price before a discount was seen (100 cards).

## Stock

- A sold-out card's cart button is disabled (3 of 100 cards): `stock: 0`, `extra.inStock: false`; the product page then says "BU ÜRÜNÜN STOĞU TÜKENMİŞTİR". Other cards are `extra.inStock: true`. No count.
- `get_product` reads the same from the product page.

## Codes

Neither cards nor product pages have a product code or schema.org data: `sku` and `mpn` are empty. The model is often in the description ("Model: TTP223B"), which `get_product` returns.

## Shipping

Free shipping from 500 TL, as the home page and its delivery terms say (checked 2026-11-10). Ships from Turkey within Turkey. Deliveries abroad: not known.
