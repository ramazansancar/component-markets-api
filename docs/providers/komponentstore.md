# Komponent Store

Turkish electronic components shop. Id `komponentstore`. The shop's own catalogue replaced the former IdeaSoft storefront. [Storefront](https://www.komponentstore.com/) · [Adapter](../../src/providers/komponentstore/index.ts)

## Access

The public search form sends `GET /arama?q=<query>`. The adapter reads the search cards and follows the next-page link until it reaches the requested limit or the last page. Product details come from `/urun/<slug>`. The former `/catalog/search` endpoint returned 404 on 2026-12-07. Requests use the project's User-Agent and at least 1.5 seconds of spacing. The search and API paths are disallowed for indexing. [Search example](https://www.komponentstore.com/arama?q=lm358) · [robots.txt](https://www.komponentstore.com/robots.txt)

## Prices and stock

- Search prices are in TRY including VAT. The adapter uses the standard VAT rate for the corresponding price without VAT in search and reads the two stated prices in product details. `Fiyat bilgisi yok` is returned as `extra.priceNotShown`.
- Cards provide availability. The order control identifies items in stock, and cards linking to details in its place correspond to products marked `Stokta yok` on their pages. The shop publishes availability without a count.
- The product page gives the shop's stock code, brand and description. [Product example](https://www.komponentstore.com/urun/kalp-nabiz-sensoru-max30102-max30100)

## Shipping

The store states free shipping above its 2,500 TL threshold, calculated on the product total including VAT. Checked 2026-12-07. [Storefront](https://www.komponentstore.com/)
