# Deneystore

Turkish shop for experiment kits, development boards, sensors and modules, <https://www.deneystore.com>. Id: `deneystore`. Runs on PlatinMarket, read through the [PlatinMarket platform adapter](../../src/platforms/platinmarket/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?tip=1&kat=0&word=<query>` (ISO-8859-9), and takes each product card's name, link and prices. `robots.txt` disallows `/arama` for every crawler; this project reads search pages anyway, one page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

`robots.txt` also carries Cloudflare's content signals, `search=yes, ai-train=no, use=reference`, and says nothing either way about `ai-input`. This project trains nothing: it looks up products when asked and links back to the shop.

Only the first result page is read.

## Prices and stock

- Products are priced in USD and shown without VAT ("18,00 USD + KDV"), in `otherCurrencyPrices`. The offer's price is the card's TL price with VAT ("1.081,56 TL"), converted by the shop at its own rate. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- No stock count on the cards: `stock` is `null`, and `extra.inStock` is `true` where the cart button is there. A card marked out of stock gives `stock: 0`, with `extra.priceNotShown` where its price is hidden. A card with "Fiyat Sorunuz" in place of a price and no cart button (`urun_fiyati_yok`, seen 2026-11-15 on a GY-302 BH1750 sensor) is sold by quote: no price, `stock: null`, `extra.priceOnRequest: true` and no `extra.inStock`.

## Product details

`get_product` reads the product page, and `GET /ajax/product/<id>`, the endpoint that page calls, for what no page shows: the stock count (`extra.stock`) and the product's own price without VAT (`otherCurrencyPrices`). `robots.txt` disallows `/ajax/product/`; this project reads it anyway, when asked, for one product.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
