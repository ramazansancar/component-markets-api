# Pil Paketi

Turkish shop for lithium-ion and LiFePO4 cells, BMS boards, chargers and battery-building materials, <https://www.pilpaketi.com>. Id: `pilpaketi`. Runs on Qukasoft, read through the [Qukasoft platform adapter](../../src/platforms/qukasoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and prices. It reads every result page of a search (24 products each), spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Every result page is read, newest first, by following the pager's link to the next page (`&sayfa=2` and on; Akımla writes `&pageing=2`), so a broad word costs one request per page: on 2026-11-10 "sensör" was 41 pages on Voltaj and "pil" 72 on Pil Paketi, about a minute or more at 1.5 s a page. The shop has no relevance order, and its best-seller order is no closer to the query.

## Prices and stock

- Prices are in TL. **VAT is not known (verify):** no page says whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- A discount keeps the price before it in `extra.listPrice`.
- Some products are priced per unit other than a piece (nickel strip per kilogram): the unit is in `extra.salesUnit`.
- A card's cart button says whether it is in stock: `stock: 0` when it is disabled. No count.
- Cards labelled “Yakında” (coming soon) with a disabled coming-soon button have no purchasable price. The adapter returns an empty `priceBreaks` and keeps the label in `extra.stockText`. Two [18650 search](https://www.pilpaketi.com/arama?k=18650) examples, a [power bank enclosure](https://www.pilpaketi.com/2-pil-hazneli-powerbank-kutusu-ve-devresi) and [nickel strip](https://www.pilpaketi.com/nikel-serit-18650-5p-braketli-0.20-mm-kalinlik), showed the same label despite structured prices of zero and an in-stock flag. Checked 2026-12-28.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data.

## Shipping

Free-shipping threshold: not stated on the home page. Ships from Turkey within Turkey. Deliveries abroad: not known.
