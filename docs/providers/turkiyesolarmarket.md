# Türkiye Solar Market

Turkish solar energy distributor (Fronius, Victron, BYD, Huawei, Arçelik panels, EV chargers), <https://www.turkiyesolarmarket.com.tr>. Id: `turkiyesolarmarket`. Runs on estorepark (ASP.NET), read by [its own adapter](../../src/providers/turkiyesolarmarket/api.ts).

## Access

No published API. A search takes two kinds of request, spaced at least 1.5 s apart and sent with this project's User-Agent:

1. `/arama/ara?key=<query>&count=500` with `x-requested-with: XMLHttpRequest`, the JSON the site's search box uses: every match with its name, brand, stock, stock code and address.
2. The same address without that header, the search page people see, for prices: 32 cards a page, nearly but not exactly in the list's order. The adapter reads pages from the first until it has the prices of the products it returns, at most three.

A product further back than that comes without a price; `get_product` has it. Checked 2026-11-09.

## Prices and stock

- Every card's price is in TL without VAT ("+ KDV"). The price with VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`); `get_product` gives the shop's own price with VAT and its stated rate.
- The list's `SiralamaFiyat` is not used as a price. It is a sort key, without VAT on most products and with VAT on some (Victron Color Control GX: card 28.180,20, list 33.816,24), and nothing in the list says which.
- An out-of-stock card shows no price, so the offer has none (`stock: 0`). `get_product` reads it from the product page and adds `extra.priceNotShown`.
- A price of 0 means the shop sells it by quote: `extra.priceOnRequest: true` (OŞARJ chargers, some Arçelik panels).
- Stock is a real count, except round thousands (1000, 5000, 200000), which the shop fills in for products it does not count; those products say "STOK SORUNUZ" on their page. They give `stock: null`, `extra.inStock: true`.
- The stock code fills `sku` and `mpn` when it is a code (`QUA481030010`). With spaces in it, it is the product's name again and both stay empty.
- A unit other than a single piece is in `extra.salesUnit` (`Makara (1.000 Metre)`, `Palet (29 adet solar panel)`).
- The product page's schema.org `mpn` is the shop's own number (`TSM-1464`) on products with no code; it is dropped. `get_product` reads the object the product page hands to Vue (`modelData`) as well as its schema.org data: description, technical table, the amount in the currency the product is priced in (`otherCurrencyPrices`, EUR or USD without VAT), the stock note.

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: not known.
