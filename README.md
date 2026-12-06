# component-markets-api

[![Providers](https://img.shields.io/badge/providers-109-2ea44f)](#supported) [![Distributors](https://img.shields.io/badge/distributors-70-1f6feb)](#supported) [![Maker shops](https://img.shields.io/badge/maker%20shops-39-1f6feb)](#supported) [![Marketplaces](https://img.shields.io/badge/marketplaces-0-lightgrey)](#supported) [![Platform adapters](https://img.shields.io/badge/platform%20adapters-12-orange)](src/platforms/README.md) [![Countries](https://img.shields.io/badge/countries-1-informational)](#supported) [![License](https://img.shields.io/badge/license-MIT-green)](LICENSE) [![Node](https://img.shields.io/badge/node-%3E%3D22.9-339933)](package.json) [![MCP](https://img.shields.io/badge/MCP-stdio%20%7C%20Streamable%20HTTP-8a2be2)](#run-with-docker)

HTTP API and MCP server for electronic component markets: search parts across distributors and maker shops in parallel, and compare price and stock side by side.

![Three store catalogs feed into one MCP search for LM358, followed by an example comparison of prices and stock](./docs/assets/readme-search-flow.png)

> **Status:** early development. The HTTP API, MCP server, provider contract and format-change checks are in place, and the Turkish providers below work; more are being added. See [docs/PLAN.md](docs/PLAN.md).

## Why

Existing tools cover one shop, or only the big global distributors. Here every market is a provider folder with one shared contract, so anyone can add the shop they buy from - a local distributor, a maker shop, a regional marketplace - and its offers line up next to the others:

- **One offer model** for stock, price breaks, MOQ, order multiples, packaging, lead time, lifecycle and datasheet.
- **Region aware:** where stock ships from, where it ships to, and whether customs are local, paid by the seller (DDP) or by the buyer (DAP).
- **Honest prices:** each offer says whether VAT and duties are included, so prices on different bases are not compared as if they were the same.
- **Shared platform adapters:** shops built on the same e-commerce platform reuse one reader ([src/platforms](src/platforms/README.md)).
- **Format-change warnings:** provider responses are checked against schemas. When a provider changes its format, results carry a `provider_schema_changed` warning with a link to a pre-filled issue instead of silently wrong data.

## Providers

[Provider capabilities by storefront](docs/providers.md)

### Supported

| Id | Provider | Kind | Region | Platform | Access | Keys | Stock | Guide |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `acilkomponent` | [Acil Komponent](https://www.acilkomponent.com) | Distributor | TR | OpenCart | Search page | None | In stock only | [acilkomponent.md](docs/providers/acilkomponent.md) |
| `akimla` | [Akımla](https://www.akimla.com) | Maker shop | TR | Qukasoft | Every search page | None | In stock only | [akimla.md](docs/providers/akimla.md) |
| `aldemirsolarmarket` | [Aldemir Solar Market](https://www.aldemirsolarmarket.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [aldemirsolarmarket.md](docs/providers/aldemirsolarmarket.md) |
| `alpgenrobotics` | [ALPGEN Robotics](https://www.alpgenrobotics.com) | Maker shop | TR | Qukasoft | Every search page | None | Not shown | [alpgenrobotics.md](docs/providers/alpgenrobotics.md) |
| `altanelektronik` | [Altan Elektronik](https://www.altanelektronik.net) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [altanelektronik.md](docs/providers/altanelektronik.md) |
| `anka-online` | [Anka Online](https://www.anka-online.com) | Distributor | TR | Ticimax | Product list API | None | Count | [anka-online.md](docs/providers/anka-online.md) |
| `ankarabataryapil` | [Ankara Batarya Pil](https://ankarabataryapil.com) | Distributor | TR | OpenCart | Search page | None | Not shown | [ankarabataryapil.md](docs/providers/ankarabataryapil.md) |
| `ankarobot` | [Ankarobot](https://www.ankarobot.com) | Maker shop | TR | Qukasoft | Every search page | None | In stock only | [ankarobot.md](docs/providers/ankarobot.md) |
| `arkotekelektronik` | [Arkotek Elektronik](https://arkotekelektronik.com) | Distributor | TR | T-Soft | Search page | None | Count | [arkotekelektronik.md](docs/providers/arkotekelektronik.md) |
| `atakale` | [Atakale](https://www.atakale.com) | Distributor | TR | OpenCart | Search page | None | Not shown | [atakale.md](docs/providers/atakale.md) |
| `bbcelektronik` | [BBC Elektronik](https://bbcelektronik.com) | Distributor | TR | AKINSOFT | Search page | None | In stock only | [bbcelektronik.md](docs/providers/bbcelektronik.md) |
| `cakirelektronik` | [Çakır Elektronik](https://www.cakirelektronik.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [cakirelektronik.md](docs/providers/cakirelektronik.md) |
| `cksenerji` | [CKS Enerji](https://cksenerji.com) | Distributor | TR | OpenCart | Search page | None | Not shown | [cksenerji.md](docs/providers/cksenerji.md) |
| `cysolarmarket` | [CY Solar Market](https://cysolarmarket.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [cysolarmarket.md](docs/providers/cysolarmarket.md) |
| `deneystore` | [Deneystore](https://www.deneystore.com) | Maker shop | TR | PlatinMarket | Search page | None | In stock only | [deneystore.md](docs/providers/deneystore.md) |
| `devremarketi` | [Devre Marketi](https://devremarketi.com) | Maker shop | TR | WooCommerce | Search page | None | In stock only | [devremarketi.md](docs/providers/devremarketi.md) |
| `devremarkt` | [Devremarkt](https://www.devremarkt.com) | Maker shop | TR | Own software | Search page | None | In stock only | [devremarkt.md](docs/providers/devremarkt.md) |
| `direnc` | [Direnç.net](https://www.direnc.net) | Maker shop | TR | T-Soft | Search page | None | Count, or in stock | [direnc.md](docs/providers/direnc.md) |
| `domirobot` | [Domirobot](https://www.domirobot.com) | Maker shop | TR | PlatinMarket | Search page | None | In stock only | [domirobot.md](docs/providers/domirobot.md) |
| `e-komponent` | [e-komponent](https://www.e-komponent.com) | Distributor | TR | T-Soft | Search page | None | In stock only | [e-komponent.md](docs/providers/e-komponent.md) |
| `e2onlinemarket` | [E2 Online Market](https://www.e2onlinemarket.com) | Distributor | TR | Ticimax | Product list API | None | Count | [e2onlinemarket.md](docs/providers/e2onlinemarket.md) |
| `ekomobilsolar` | [Ekomobil Solar](https://www.ekomobilsolar.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [ekomobilsolar.md](docs/providers/ekomobilsolar.md) |
| `ekonomiksolar` | [Ekonomik Solar](https://www.ekonomiksolar.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [ekonomiksolar.md](docs/providers/ekonomiksolar.md) |
| `elektrix` | [Elektrix](https://www.elektrix.com) | Distributor | TR | T-Soft | Search page | None | Count | [elektrix.md](docs/providers/elektrix.md) |
| `elektrodepo` | [Elektrodepo](https://www.elektrodepo.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [elektrodepo.md](docs/providers/elektrodepo.md) |
| `elektronikport` | [Elektronikport](https://www.elektronikport.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [elektronikport.md](docs/providers/elektronikport.md) |
| `elektrovadi` | [Elektrovadi](https://www.elektrovadi.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [elektrovadi.md](docs/providers/elektrovadi.md) |
| `emosmarketing` | [Emos Marketing](https://www.emosmarketing.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [emosmarketing.md](docs/providers/emosmarketing.md) |
| `enerjiburada` | [Enerji Burada](https://www.enerjiburada.com) | Distributor | TR | OpenCart | Search page | None | Not shown | [enerjiburada.md](docs/providers/enerjiburada.md) |
| `enerjimar` | [Enerjimar](https://enerjimar.com) | Distributor | TR | akıllıticaret | Search page | None | Count | [enerjimar.md](docs/providers/enerjimar.md) |
| `enerjipaneli` | [Enerji Paneli](https://www.enerjipaneli.com) | Distributor | TR | PlatinMarket | Search page | None | In stock only | [enerjipaneli.md](docs/providers/enerjipaneli.md) |
| `entegreci` | [Entegreci](https://www.entegreci.com) | Distributor | TR | WooCommerce | Search pages | None | Count | [entegreci.md](docs/providers/entegreci.md) |
| `entegredunyasi` | [Entegre Dünyası](https://www.entegredunyasi.com.tr) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [entegredunyasi.md](docs/providers/entegredunyasi.md) |
| `f1depo` | [F1Depo](https://www.f1depo.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [f1depo.md](docs/providers/f1depo.md) |
| `faznotralgotur` | [Faz Nötr](https://www.faznotralgotur.net) | Distributor | TR | OpenCart | Search page | None | Not shown | [faznotralgotur.md](docs/providers/faznotralgotur.md) |
| `filamentmarketim` | [Filament Marketim](https://www.filamentmarketim.com) | Maker shop | TR | Qukasoft | Every search page | None | In stock only | [filamentmarketim.md](docs/providers/filamentmarketim.md) |
| `gezegensolar` | [Gezegen Solar](https://www.gezegensolar.com) | Distributor | TR | Own software | Search page | None | In stock only | [gezegensolar.md](docs/providers/gezegensolar.md) |
| `globalenerjimarketim` | [Global Enerji Marketim](https://www.globalenerjimarketim.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [globalenerjimarketim.md](docs/providers/globalenerjimarketim.md) |
| `gorsuelektronik` | [Görsu Elektronik](https://gorsuelektronik.com) | Maker shop | TR | T-Soft | Search page | None | Count, or in stock | [gorsuelektronik.md](docs/providers/gorsuelektronik.md) |
| `grafenmarket` | [Grafen Market](https://grafenmarket.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [grafenmarket.md](docs/providers/grafenmarket.md) |
| `gunesdukkan` | [Güneş Dükkan](https://www.gunesdukkan.com) | Distributor | TR | OpenCart | Search page | None | Not shown | [gunesdukkan.md](docs/providers/gunesdukkan.md) |
| `hatfonelektronik` | [Hatfon Elektronik](https://www.hatfon.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [hatfonelektronik.md](docs/providers/hatfonelektronik.md) |
| `ionbatech` | [ionbatech](https://market.ionbatech.com) | Distributor | TR | Qukasoft | Every search page | None | In stock only | [ionbatech.md](docs/providers/ionbatech.md) |
| `jetsolar` | [Jet Solar](https://www.jetsolar.com.tr) | Distributor | TR | softtr | Search page | None | Not shown | [jetsolar.md](docs/providers/jetsolar.md) |
| `karakoydepo` | [Karaköy Depo](https://www.karakoydepo.com) | Distributor | TR | Ticimax | Product list API | None | Count | [karakoydepo.md](docs/providers/karakoydepo.md) |
| `karakoyelektronik` | [Karaköy Elektronik](https://www.karakoyelektronik.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [karakoyelektronik.md](docs/providers/karakoyelektronik.md) |
| `kartalotomasyon` | [Kartal Otomasyon](https://www.kartalotomasyon.com.tr) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [kartalotomasyon.md](docs/providers/kartalotomasyon.md) |
| `komponentci` | [Komponentci](https://www.komponentci.net) | Distributor | TR | PlatinMarket | Search page | None | In stock only | [komponentci.md](docs/providers/komponentci.md) |
| `komponentstore` | [Komponent Store](https://www.komponentstore.com) | Distributor | TR | Own software | Search page | None | In stock only | [komponentstore.md](docs/providers/komponentstore.md) |
| `ledurunleri` | [LED Ürünleri](https://www.ledurunleri.com) | Distributor | TR | OpenCart | Search page | None | In stock only | [ledurunleri.md](docs/providers/ledurunleri.md) |
| `lityummarket` | [Lityum Market](https://www.lityummarket.com) | Distributor | TR | Qukasoft | Every search page | None | In stock only | [lityummarket.md](docs/providers/lityummarket.md) |
| `makerfabrika` | [Maker Fabrika](https://www.makerfabrika.com) | Maker shop | TR | Qukasoft | Every search page | None | In stock only | [makerfabrika.md](docs/providers/makerfabrika.md) |
| `meonotomasyon` | [Meon Robotik Otomasyon](https://www.meonotomasyon.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [meonotomasyon.md](docs/providers/meonotomasyon.md) |
| `merterelektronik` | [Merter Elektronik](https://www.merterelektronik.com) | Distributor | TR | Ticimax | Product list API | None | Count | [merterelektronik.md](docs/providers/merterelektronik.md) |
| `milenerjieticaret` | [Mil Enerji](https://www.milenerjieticaret.com) | Distributor | TR | Ticimax | Product list API | None | Count | [milenerjieticaret.md](docs/providers/milenerjieticaret.md) |
| `mkselektromarket` | [MKS Elektro Market](https://mkselektromarket.com) | Distributor | TR | OpenCart | Search page | None | In stock only | [mkselektromarket.md](docs/providers/mkselektromarket.md) |
| `modulelektronik` | [Modül Elektronik](https://www.modulelektronik.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [modulelektronik.md](docs/providers/modulelektronik.md) |
| `motorobit` | [Motorobit](https://www.motorobit.com) | Maker shop | TR | T-Soft | Search page | None | Count | [motorobit.md](docs/providers/motorobit.md) |
| `ozdisan` | [Özdisan](https://www.ozdisan.com) | Distributor | TR | Own software | Site endpoints | None | Count | [ozdisan.md](docs/providers/ozdisan.md) |
| `pildunyasi` | [Pil Dünyası](https://www.pildunyasi.net) | Distributor | TR | Qukasoft | Every search page | None | In stock only | [pildunyasi.md](docs/providers/pildunyasi.md) |
| `pilevreni` | [Pil Evreni](https://www.pilevreni.com) | Distributor | TR | Qukasoft | Every search page | None | In stock only | [pilevreni.md](docs/providers/pilevreni.md) |
| `pilpaketi` | [Pil Paketi](https://www.pilpaketi.com) | Distributor | TR | Qukasoft | Every search page | None | In stock only | [pilpaketi.md](docs/providers/pilpaketi.md) |
| `pilyurdu` | [Pil Yurdu](https://pilyurdu.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [pilyurdu.md](docs/providers/pilyurdu.md) |
| `powerenerji` | [Power Enerji](https://satis.powerenerji.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [powerenerji.md](docs/providers/powerenerji.md) |
| `pusula3d` | [Pusula3D](https://www.pusula3d.com) | Maker shop | TR | Qukasoft | Every search page | None | In stock only | [pusula3d.md](docs/providers/pusula3d.md) |
| `radikalsolar` | [Radikal Solar](https://market.radikalsolar.com) | Distributor | TR | Own software | Search page | None | In stock only | [radikalsolar.md](docs/providers/radikalsolar.md) |
| `robiduck` | [Robiduck](https://www.robiduck.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [robiduck.md](docs/providers/robiduck.md) |
| `robitshop` | [Robitshop](https://www.robitshop.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [robitshop.md](docs/providers/robitshop.md) |
| `robiz` | [Robiz](https://robiz.net) | Maker shop | TR | OpenCart | Shop's product file | None | In stock only | [robiz.md](docs/providers/robiz.md) |
| `robo90` | [Robo90](https://www.robo90.com) | Maker shop | TR | T-Soft | Search pages | None | Count | [robo90.md](docs/providers/robo90.md) |
| `robocombo` | [Robocombo](https://robocombo.com) | Maker shop | TR | ikas | Storefront API | None | Count | [robocombo.md](docs/providers/robocombo.md) |
| `robolinkmarket` | [Robolink Market](https://www.robolinkmarket.com) | Maker shop | TR | T-Soft | Search pages | None | Count | [robolinkmarket.md](docs/providers/robolinkmarket.md) |
| `robomil` | [Robomil](https://www.robomil.com.tr) | Maker shop | TR | softtr | Search page | None | In stock only | [robomil.md](docs/providers/robomil.md) |
| `robotdepom` | [RobotDepom](https://www.robotdepom.com) | Maker shop | TR | Qukasoft | Every search page | None | In stock only | [robotdepom.md](docs/providers/robotdepom.md) |
| `robotelektronik` | [Robot Elektronik](https://robotelektronik.com) | Maker shop | TR | WooCommerce | Store API | None | Count, or in stock | [robotelektronik.md](docs/providers/robotelektronik.md) |
| `robotikdepo` | [RobotikDepo](https://robotikdepo.com) | Maker shop | TR | T-Soft | Search page | None | Count | [robotikdepo.md](docs/providers/robotikdepo.md) |
| `robotikdevre` | [Robotik Devre](https://robotikdevre.com) | Maker shop | TR | WooCommerce | Store API | None | Count, or in stock | [robotikdevre.md](docs/providers/robotikdevre.md) |
| `robotikprogramlama` | [Robotik Programlama](https://www.robotikprogramlama.com) | Maker shop | TR | Own software | Search page | None | In stock only | [robotikprogramlama.md](docs/providers/robotikprogramlama.md) |
| `robotistan` | [Robotistan](https://www.robotistan.com) | Maker shop | TR | T-Soft | Search pages | None | Count | [robotistan.md](docs/providers/robotistan.md) |
| `robotnom` | [Robotnom](https://www.robotnom.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [robotnom.md](docs/providers/robotnom.md) |
| `robotronik` | [Robotronik](https://www.robotronik.com.tr) | Maker shop | TR | softtr | Search page | None | In stock only | [robotronik.md](docs/providers/robotronik.md) |
| `robotzade` | [Robotzade](https://www.robotzade.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [robotzade.md](docs/providers/robotzade.md) |
| `samm` | [Samm Market](https://market.samm.com) | Distributor | TR | ikas | Storefront API | None | Count | [samm.md](docs/providers/samm.md) |
| `sersateknoloji` | [Sersa Teknoloji](https://www.sersateknoloji.com) | Maker shop | TR | IdeaSoft | Suggestions + product pages | None | Count | [sersateknoloji.md](docs/providers/sersateknoloji.md) |
| `sineparelektronik` | [Sinepar Elektronik](https://www.sineparelektronik.com) | Maker shop | TR | Own software | Search page | None | Not shown | [sineparelektronik.md](docs/providers/sineparelektronik.md) |
| `solarakumarket` | [Solar Akü Market](https://solarakumarket.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [solarakumarket.md](docs/providers/solarakumarket.md) |
| `solaravm` | [SolarAVM](https://solaravm.com) | Distributor | TR | nopCommerce | Instant search API | None | Not shown | [solaravm.md](docs/providers/solaravm.md) |
| `solarburda` | [Solarburda](https://www.solarburda.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [solarburda.md](docs/providers/solarburda.md) |
| `solardepo` | [Solar Depo](https://www.solardepo.com) | Distributor | TR | Qukasoft | Every search page | None | Not shown | [solardepo.md](docs/providers/solardepo.md) |
| `solarenerjipazari` | [Solar Enerji Pazarı](https://www.solarenerjipazari.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [solarenerjipazari.md](docs/providers/solarenerjipazari.md) |
| `solarfirsat` | [SolarFırsat](https://www.solarfirsat.com) | Distributor | TR | PlatinMarket | Search page | None | In stock only | [solarfirsat.md](docs/providers/solarfirsat.md) |
| `solarmerkezi` | [Solar Merkezi](https://solarmerkezi.com) | Distributor | TR | Own software | Search page | None | In stock only | [solarmerkezi.md](docs/providers/solarmerkezi.md) |
| `solarpanelim` | [Solarpanelim](https://www.solarpanelim.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [solarpanelim.md](docs/providers/solarpanelim.md) |
| `solarsanalmarket` | [Solar Sanal Market](https://www.solarsanalmarket.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [solarsanalmarket.md](docs/providers/solarsanalmarket.md) |
| `solarsepet` | [Solar Sepet](https://solarsepet.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [solarsepet.md](docs/providers/solarsepet.md) |
| `solarseti` | [SolarSeti](https://www.solarseti.com) | Distributor | TR | OpenCart | Search page | None | Not shown | [solarseti.md](docs/providers/solarseti.md) |
| `solartedarik` | [Solar Tedarik](https://www.solartedarik.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [solartedarik.md](docs/providers/solartedarik.md) |
| `soyturksolar` | [Soytürk Solar](https://soyturksolar.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [soyturksolar.md](docs/providers/soyturksolar.md) |
| `spindlemotoru` | [Spindlemotoru.com](https://spindlemotoru.com) | Distributor | TR | OpenCart | Search page | None | In stock only | [spindlemotoru.md](docs/providers/spindlemotoru.md) |
| `sunlinemarket` | [Sunline Market](https://sunlinemarket.com) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [sunlinemarket.md](docs/providers/sunlinemarket.md) |
| `teknovasyonarge` | [Teknovasyon Arge](https://www.teknovasyonarge.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [teknovasyonarge.md](docs/providers/teknovasyonarge.md) |
| `tlsrobotik` | [TLS Robotik](https://www.tlsrobotik.com) | Maker shop | TR | Ticimax | Product list API | None | Count | [tlsrobotik.md](docs/providers/tlsrobotik.md) |
| `tuncenerji` | [Tunç Enerji](https://www.tuncenerji.com) | Distributor | TR | Qukasoft | Every search page | None | In stock only | [tuncenerji.md](docs/providers/tuncenerji.md) |
| `turkiyesolarmarket` | [Türkiye Solar Market](https://www.turkiyesolarmarket.com.tr) | Distributor | TR | estorepark | Search list + search pages | None | In stock only | [turkiyesolarmarket.md](docs/providers/turkiyesolarmarket.md) |
| `ulutaselektronik` | [Ulutaş Elektronik](https://www.ulutaselektronik.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [ulutaselektronik.md](docs/providers/ulutaselektronik.md) |
| `voltaj` | [Voltaj](https://www.voltaj.net) | Maker shop | TR | Qukasoft | Every search page | None | In stock only | [voltaj.md](docs/providers/voltaj.md) |
| `voltpilbatarya` | [Volt Pil Batarya](https://voltpilbatarya.com) | Distributor | TR | Ticimax | Product list API | None | Count | [voltpilbatarya.md](docs/providers/voltpilbatarya.md) |
| `watelotomasyon` | [Watel Otomasyon](https://watelotomasyon.com.tr) | Distributor | TR | WooCommerce | Store API | None | Count, or in stock | [watelotomasyon.md](docs/providers/watelotomasyon.md) |
| `yapibahce` | [Yapı Bahçe Enerji](https://www.yapibahce.com) | Distributor | TR | IdeaSoft | Suggestions + product pages | None | Count | [yapibahce.md](docs/providers/yapibahce.md) |

All of them answer one search together; `GET /providers` and the MCP tool `providers_list` show the same list with each provider's shipping, customs model and price basis.

A search gives names, prices and stock. To tell products apart, the MCP tool `get_product` and `GET /product?provider=&url=` read one product's description and technical data from its shop: size, voltage, pack contents, part number, datasheet link, and quantity prices where a shop shows them only there. It costs the shop a page, so it runs per product when asked, and the answer is kept for a day. Every provider has it.

### Coming

Mouser, DigiKey and LCSC are planned global providers. See the [project plan](docs/PLAN.md).

Your shop is missing? Open an issue, or add it: a shop on a supported platform is a provider of a few lines (see [src/platforms](src/platforms/README.md) and [src/providers/_template](src/providers/_template/index.ts)).

## Prices with and without VAT

Every price break carries both `unitPriceExVat` and `unitPriceIncVat`, and each offer says which VAT rate is behind them and whether the provider stated it (`vat.source: "provider"`) or the country's standard rate was assumed (`"standard-rate"`). A company that reclaims VAT compares prices without VAT; an individual buyer compares prices with VAT. The MCP server tells the model to use one of the two for every offer in a comparison and to say which.

## Run with Docker

```sh
cp .env.example .env            # optional: keys for providers that need them
docker compose up -d --build    # HTTP API on http://127.0.0.1:8792
```

MCP over stdio, for clients that start the server themselves (this repository's [.mcp.json](.mcp.json) does this):

```sh
docker compose run --rm -T mcp
```

The running HTTP server also speaks MCP over Streamable HTTP at `POST /mcp`.

## Run with Node

Node 22.9 or later. Any package manager works; the repository tracks pnpm's lockfile.

```sh
pnpm install && pnpm build && pnpm start     # or: npm install && npm run build && npm start
```

## Configuration

Everything is optional; set what you need in `.env` (start from [.env.example](.env.example)) or in your MCP client's configuration.

| Variable | Default | |
| --- | --- | --- |
| `PROVIDERS` | every provider | Provider ids to search, comma-separated. Unset: all of them |
| `DISABLED_PROVIDERS` | none | Provider ids to leave out, applied after `PROVIDERS` |
| `HOST` / `PORT` | `127.0.0.1` / `8792` | Where the HTTP server listens |
| `API_TOKEN` | none | Bearer token required on every request but `/health`; set it before exposing the server |
| `ALLOWED_HOSTS` | none | Extra host names answered without `API_TOKEN` |
| `LOG_LEVEL` | `info` | `silent`, `error`, `info` or `debug` |
| `CACHE_TTL_SECONDS` / `CACHE_MAX_ENTRIES` | `300` / `500` | Response cache; `0` turns it off |
| `GITHUB_TOKEN` | none | Lets the MCP `issue_report` tool file format-change reports |

### Choosing providers

A search asks every provider at once. To keep answers short and fast, or to search only the shops you buy from, list them in `PROVIDERS`. An unknown id stops the server at start, naming the known ones, so a typo cannot quietly drop a shop.

In `.env`, for both the HTTP server and MCP:

```sh
PROVIDERS=robotistan,direnc,samm,robocombo,ozdisan
```

For one MCP client only, pass it on the command line (Docker) or in `env` (Node):

```json
{
  "mcpServers": {
    "component-markets": {
      "command": "docker",
      "args": ["compose", "--progress", "quiet", "run", "--rm", "-T", "-e", "PROVIDERS=robotistan,direnc,samm,robocombo,ozdisan", "mcp"]
    }
  }
}
```

```json
{
  "mcpServers": {
    "component-markets": {
      "command": "node",
      "args": ["/path/to/component-markets-api/dist/mcp/stdio.js"],
      "env": { "PROVIDERS": "robotistan,direnc,samm,robocombo,ozdisan" }
    }
  }
}
```

A starting point, the providers whose sites rank in the [Tranco list](https://tranco-list.eu/list/947N2/1000000) of the most visited million domains (list 947N2, read 2026-11-10), most visited first. The other 86 are not in that list; that says nothing about their prices or stock.

```sh
# Components, development boards, maker parts
PROVIDERS=robotistan,robo90,ozdisan,direnc,karakoyelektronik,samm,merterelektronik,robolinkmarket,komponentci,motorobit,e-komponent,robocombo,robotzade,robiz,ulutaselektronik,voltaj,robotronik,hatfonelektronik
# Batteries, filament, solar
PROVIDERS=pilpaketi,filamentmarketim,voltpilbatarya,yapibahce,pilevreni
```

## HTTP API

| Endpoint | |
| --- | --- |
| `GET /` | Service version, endpoint directory, providers and cache statistics |
| `GET /health` | Liveness probe, never authenticated |
| `GET /providers` | Installed providers, whether each is configured, region, customs model, price basis |
| `GET /search?q=&providers=&limit=&inStock=` | Search across providers in parallel; `inStock=1` leaves out offers the shop says are sold out |
| `GET /product?provider=&url=` | One product's description and technical data, from a search result's address |
| `GET /cache`, `DELETE /cache` | Response cache statistics, and emptying it |
| `GET /openapi.json` | OpenAPI 3.1 description |
| `POST /log` | Relay an MCP server log entry. Send JSON with a nonempty `message` and optional `source` and `level` fields |
| `POST /mcp` | MCP over Streamable HTTP |

A provider that fails is listed with its error; the others still answer. Providers that need keys and have none are listed under `skipped` with the variables to set.

## MCP tools

| Tool | |
| --- | --- |
| `providers_list` | Providers, configuration, region and price basis |
| `part_search` | Search across providers; `inStockOnly: true` leaves out offers the shop says are sold out |
| `get_product` | One product's description and technical data, for the few offers being compared |
| `issue_report` | Only with `GITHUB_TOKEN`: files a format-change report, as a dry run first |

MCP answers are compact by default, sized for a model's context: each offer gives the seller, the name (which usually carries the key spec, such as "8GB"), the price with VAT, stock and address, plus flags that change what price or stock means; what holds for a whole shop (VAT basis, shipping terms) is stated once, and shops with no match are listed by id. `detail: "full"` returns every field (codes, brand, price breaks with and without VAT, other currencies). On 2026-11-10 a "raspberry pi 5" search over 108 providers was 47 KB compact against 321 KB full. The HTTP API answers in full by default and compact with `detail=compact`.

Compact search ranks offers across shops by exact product code, exact title and title with only a capacity suffix, in that order. Ties keep their existing order. The result limit applies to each provider before the offers are combined.

With `inStockOnly`, offers whose stock the shop does not state are kept, and each provider's `soldOutHidden` says how many it left out. Qukasoft shops are asked for their in-stock list directly, which reads fewer pages.

Some shops answer a search that finds nothing with unrelated products (their newest, or the same few on every query). When not one of a shop's offers mentions the query in its name, codes, brand or address, that shop's answer is left out, counted in `unmatchedHidden` and listed under `unmatched` in compact answers; a shop where even one offer mentions it is kept whole. `keepUnmatched: true` (HTTP `unmatched=1`) keeps every answer. Words that count are those with a letter that are not a number with a unit (`8gb`, `100w`), and numbers of three digits or more (`18650`); long words match without their last two letters, so Turkish endings still match.

## When a provider changes its format

Every adapter describes the raw response it reads with a schema. A product that no longer fits is left out and counted, the rest are returned, and the result carries a warning:

```json
{
  "code": "provider_schema_changed",
  "provider": "example",
  "subject": "search item",
  "message": "Type change: example sent a search item in a format this adapter does not expect, so 2 item(s) were left out. ...",
  "issues": ["[].prices.0.price: Invalid input: expected number, received string"],
  "skipped": 2,
  "reportIssueUrl": "https://github.com/ramazansancar/component-markets-api/issues/new?template=provider-change.yml&..."
}
```

The link opens a pre-filled issue. With `GITHUB_TOKEN` set, the MCP `issue_report` tool can file it for you: it always shows the issue first, files only when called again with `dryRun: false`, and points to an open issue with the same title instead of filing a duplicate. Only the provider, what was being read and the schema problems are sent - never your query or the provider's response.

`pnpm contract` runs each provider's sample query against the live provider and fails on any warning, so a format change can be caught before users meet it.

## Development

Checks run in Docker:

```sh
docker build --target check .                                # typecheck, lint, tests
docker compose -f docker-compose.dev.yml up dev              # HTTP API with reload
docker compose -f docker-compose.dev.yml run --rm test       # tests only
docker compose -f docker-compose.dev.yml run --rm contract   # live format check
```

To add a provider, copy [src/providers/_template](src/providers/_template/index.ts) and follow the steps at its top.

To report a wrong price or a failing shop, or to suggest a shop, open an issue with one of the [issue forms](.github/ISSUE_TEMPLATE).

The live provider contract workflow checks storefront responses each Monday. You can run it manually for the full registry or a single provider ID. Failures and any prefilled provider-change links appear in the run log. [Workflow](.github/workflows/provider-contract.yml)

[Contribution guide](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

User-visible changes are listed in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE)
