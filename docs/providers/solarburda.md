# SolarBurda

[SolarBurda](https://solarburda.com.tr/) sells solar panels, inverters, batteries, MPPT charge controllers and off-grid kits in Turkey. The provider id is `solarburda`.

## Access

The shop moved from IdeaSoft to its own storefront. It loads a [public JSON catalogue](https://solarburda.com.tr/api/index.php?action=public) without credentials. The adapter searches published, active products by name, stock code and brand. Exact codes and names come first. Product details come from the same catalogue and include the description and specifications where available.

The site's [robots.txt](https://solarburda.com.tr/robots.txt) disallows indexing the whole site. The adapter reads only the public catalogue with the project User-Agent. It shares concurrent requests, spaces reads at least 1.5 seconds apart and caches the catalogue for five minutes. Checked 2026-12-28.

## Prices and stock

- The main price on a [product page](https://solarburda.com.tr/urun/12w-12v-monokristal-gunes-paneli-ts-m364-12w-ts-m364-12w-541) is in TRY with VAT. The shop supplies the VAT rate. When the shop also shows a foreign-currency price, `otherCurrencyPrices` preserves its amount, currency and VAT basis. The adapter performs no currency conversion.
- “Fiyat için bilgi alın” means the shop asks customers to contact it for a quote. These products have `extra.priceOnRequest: true` and no price breaks.
- The storefront shows availability labels. “Stokta” sets `extra.inStock: true`, “Stokta yok” sets `stock: 0`, and “Stok için bilgi alın” leaves availability unknown. The label is in `extra.stockText`. The shop does not publish a reliable count on its product pages.

## Shipping

Domestic delivery in Turkey. The current storefront's free-shipping threshold is unverified.
