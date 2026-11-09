# Türkiye Solar Market

Turkish solar energy distributor (Fronius, Victron, BYD, Huawei, Arçelik panels, EV chargers), <https://www.turkiyesolarmarket.com.tr>. Id: `turkiyesolarmarket`. Runs on estorepark (ASP.NET), read by [its own adapter](../../src/providers/turkiyesolarmarket/api.ts).

## Access

No published API. A search takes two kinds of request, spaced at least 1.5 s apart and sent with this project's User-Agent:

1. `/arama/ara?key=<query>&count=500` with `x-requested-with: XMLHttpRequest`, the JSON the site's search box uses: every match with its name, brand, stock figure, stock code and address.
2. The same address without that header, the search page people see, for prices: 32 cards a page, nearly but not exactly in the list's order. The adapter reads pages from the first until it has the prices of the products it returns, at most three.

A product further back than that comes without a price; `get_product` has it. Checked 2026-11-09.

## Prices

- Every card's price is in TL without VAT ("+ KDV"). The price with VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`). All 23 product pages checked state 20 percent, and on all 20 with a price the page's price with VAT is its amount times its exchange rate times that rate. Not checked in a cart.
- The list's `SiralamaFiyat` is not used as a price. Against the cards it is without VAT on most products and with VAT on some (Victron Interface MK3-USB: card 3.863,02, list 4.635,62), and nothing in the list says which.
- An out-of-stock card and its product page show no price, so the offer has none. `get_product` reads the figure in the page's data and adds `extra.priceNotShown`.
- A price of 0 gives no price (39 of 486 products looked at). None of the 10 such pages read has a note about a quote or a call, and 8 of them are also out of stock, so why it is 0 is not known.
- `get_product` also gives the amount in the currency the product is priced in (`otherCurrencyPrices`, EUR or USD without VAT).

## Stock

- Customers see only "Stokta var" or "Stokta yok", which the adapter gives as `extra.inStock` (and `stock: 0` when out). 19 of the 23 pages checked also have a "STOK SORUNUZ" (ask about stock) badge, whatever the figure below; it is in `get_product`'s `extra.stockText`.
- The list and the product page also carry a figure that is not shown to customers. It is in `extra.statedStock` and not in `stock`, because whether it is a count is not known: across 486 products the common values are 1000 (102 products, a 39.000 EUR storage system among them) and 10 (86), and the rest look like counts (5, 33). It matched the product page on all 24 pages compared.

## Codes

- The stock code fills `sku` and `mpn` when it has no spaces. It is what the shop itself states as `mpn`, and it is often the maker's number (`QUA481030010`, Fronius `4,210,152`) but not always (`OrbusHibritSistem`). Digits alone (`005`) stay out of `mpn`.
- With spaces it is the product's name again, and both stay empty. The product page then states a number of the shop's own (`TSM-1408`), which is not used.
- An address can lead to another product: the list's Fronius Tauro ECO 100-3-D 30A redirects to Fronius Argeno 125. `get_product` returns the name and address of the page it read, which can differ from what was asked for.

## Other

- A unit other than a single piece is in `extra.salesUnit` (`Makara (1.000 Metre)`, `Palet (29 adet solar panel)`).
- `get_product` reads the object the product page hands to Vue (`modelData`) as well as its schema.org data, which out-of-stock pages do not have: description and technical table.

## Shipping

Free-shipping threshold: none found. The home page links no shipping terms, and its one content page (`/icerik/goster/hakkimizda`) states none. Ships from Turkey within Turkey. Deliveries abroad: not known.
