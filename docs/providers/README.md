# Provider guides

One file per provider, named after its id (`<id>.md`): how it is accessed, what keys it needs and where to get them, rate limits, what its prices include (VAT, duties) and where it ships from and to. Every statement about the provider's API links to the provider's own documentation with the date it was checked.

The tests refuse a registered provider without its guide.

## Supported

Run `pnpm providers:docs` to refresh the table from the provider registry. Access and Stock come from `meta.documentation` in each provider's `index.ts`.

<!-- BEGIN PROVIDER TABLE -->

| Id | Provider | Kind | Platform | Storefronts | Access | Stock | Capabilities | Configuration variables | Guide |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `acilkomponent` | [Acil Komponent](https://www.acilkomponent.com) | Distributor | OpenCart | TR (USD) | Search page | In stock only | `search`, `details` | None | [Guide](acilkomponent.md) |
| `akimla` | [Akımla](https://www.akimla.com) | Maker shop | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](akimla.md) |
| `aldemirsolarmarket` | [Aldemir Solar Market](https://www.aldemirsolarmarket.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](aldemirsolarmarket.md) |
| `alpgenrobotics` | [ALPGEN Robotics](https://www.alpgenrobotics.com) | Maker shop | Qukasoft | TR (TRY) | Every search page | Not shown | `search`, `details` | None | [Guide](alpgenrobotics.md) |
| `altanelektronik` | [Altan Elektronik](https://www.altanelektronik.net) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](altanelektronik.md) |
| `anka-online` | [Anka Online](https://www.anka-online.com) | Distributor | Ticimax | TR (TRY) | Product list API | Count | `search`, `details` | None | [Guide](anka-online.md) |
| `ankarabataryapil` | [Ankara Batarya Pil](https://ankarabataryapil.com) | Distributor | OpenCart | TR (TRY) | Search page | Not shown | `search`, `details` | None | [Guide](ankarabataryapil.md) |
| `ankarobot` | [Ankarobot](https://www.ankarobot.com) | Maker shop | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](ankarobot.md) |
| `arkotekelektronik` | [Arkotek Elektronik](https://arkotekelektronik.com) | Distributor | T-Soft | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](arkotekelektronik.md) |
| `atakale` | [Atakale](https://www.atakale.com) | Distributor | OpenCart | TR (TRY) | Search page | Not shown | `search`, `details` | None | [Guide](atakale.md) |
| `bbcelektronik` | [BBC Elektronik](https://bbcelektronik.com) | Distributor | AKINSOFT | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](bbcelektronik.md) |
| `cakirelektronik` | [Çakır Elektronik](https://www.cakirelektronik.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](cakirelektronik.md) |
| `cksenerji` | [CKS Enerji](https://cksenerji.com) | Distributor | OpenCart | TR (TRY) | Search page | Not shown | `search`, `details` | None | [Guide](cksenerji.md) |
| `cysolarmarket` | [CY Solar Market](https://cysolarmarket.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](cysolarmarket.md) |
| `deneystore` | [Deneystore](https://www.deneystore.com) | Maker shop | PlatinMarket | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](deneystore.md) |
| `devremarketi` | [Devre Marketi](https://devremarketi.com) | Maker shop | WooCommerce | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](devremarketi.md) |
| `devremarkt` | [Devremarkt](https://www.devremarkt.com) | Maker shop | Own software | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](devremarkt.md) |
| `direnc` | [Direnç.net](https://www.direnc.net) | Maker shop | T-Soft | TR (TRY) | Search pages | Count, or in stock | `search`, `details` | None | [Guide](direnc.md) |
| `domirobot` | [Domirobot](https://www.domirobot.com) | Maker shop | PlatinMarket | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](domirobot.md) |
| `e-komponent` | [e-komponent](https://www.e-komponent.com) | Distributor | T-Soft | TR (TRY) | Search pages | In stock only | `search`, `details` | None | [Guide](e-komponent.md) |
| `e2onlinemarket` | [E2 Online Market](https://www.e2onlinemarket.com) | Distributor | Ticimax | TR (TRY) | Product list API | Count | `search`, `details` | None | [Guide](e2onlinemarket.md) |
| `ekomobilsolar` | [Ekomobil Solar](https://www.ekomobilsolar.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](ekomobilsolar.md) |
| `ekonomiksolar` | [Ekonomik Solar](https://www.ekonomiksolar.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](ekonomiksolar.md) |
| `elektrix` | [Elektrix](https://www.elektrix.com) | Distributor | T-Soft | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](elektrix.md) |
| `elektrodepo` | [Elektrodepo](https://www.elektrodepo.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](elektrodepo.md) |
| `elektronikport` | [Elektronikport](https://www.elektronikport.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](elektronikport.md) |
| `elektrovadi` | [Elektrovadi](https://www.elektrovadi.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](elektrovadi.md) |
| `emosmarketing` | [Emos Marketing](https://www.emosmarketing.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](emosmarketing.md) |
| `enerjiburada` | [Enerji Burada](https://www.enerjiburada.com) | Distributor | OpenCart | TR (TRY) | Search page | Not shown | `search`, `details` | None | [Guide](enerjiburada.md) |
| `enerjimar` | [Enerjimar](https://enerjimar.com) | Distributor | akıllıticaret | TR (TRY) | Search page | Count | `search`, `details` | None | [Guide](enerjimar.md) |
| `enerjipaneli` | [Enerji Paneli](https://www.enerjipaneli.com) | Distributor | PlatinMarket | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](enerjipaneli.md) |
| `entegreci` | [Entegreci](https://www.entegreci.com) | Distributor | WooCommerce | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](entegreci.md) |
| `entegredunyasi` | [Entegre Dünyası](https://www.entegredunyasi.com.tr) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](entegredunyasi.md) |
| `f1depo` | [F1Depo](https://www.f1depo.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](f1depo.md) |
| `faznotralgotur` | [Faz Nötr](https://www.faznotralgotur.net) | Distributor | OpenCart | TR (TRY) | Search page | Not shown | `search`, `details` | None | [Guide](faznotralgotur.md) |
| `filamentmarketim` | [Filament Marketim](https://www.filamentmarketim.com) | Maker shop | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](filamentmarketim.md) |
| `gezegensolar` | [Gezegen Solar](https://www.gezegensolar.com) | Distributor | Own software | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](gezegensolar.md) |
| `globalenerjimarketim` | [Global Enerji Marketim](https://www.globalenerjimarketim.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](globalenerjimarketim.md) |
| `gorsuelektronik` | [Görsu Elektronik](https://gorsuelektronik.com) | Maker shop | T-Soft | TR (TRY) | Search pages | Count, or in stock | `search`, `details` | None | [Guide](gorsuelektronik.md) |
| `grafenmarket` | [Grafen Market](https://grafenmarket.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](grafenmarket.md) |
| `gunesdukkan` | [Güneş Dükkan](https://www.gunesdukkan.com) | Distributor | OpenCart | TR (TRY) | Search page | Not shown | `search`, `details` | None | [Guide](gunesdukkan.md) |
| `hatfonelektronik` | [Hatfon Elektronik](https://www.hatfon.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](hatfonelektronik.md) |
| `ionbatech` | [ionbatech](https://market.ionbatech.com) | Distributor | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](ionbatech.md) |
| `jetsolar` | [Jet Solar](https://www.jetsolar.com.tr) | Distributor | softtr | TR (TRY) | Search page | Not shown | `search`, `details` | None | [Guide](jetsolar.md) |
| `karakoydepo` | [Karaköy Depo](https://www.karakoydepo.com) | Distributor | Ticimax | TR (TRY) | Product list API | Count | `search`, `details` | None | [Guide](karakoydepo.md) |
| `karakoyelektronik` | [Karaköy Elektronik](https://www.karakoyelektronik.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](karakoyelektronik.md) |
| `kartalotomasyon` | [Kartal Otomasyon](https://www.kartalotomasyon.com.tr) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](kartalotomasyon.md) |
| `komponentci` | [Komponentci](https://www.komponentci.net) | Distributor | PlatinMarket | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](komponentci.md) |
| `komponentstore` | [Komponent Store](https://www.komponentstore.com) | Distributor | Own software | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](komponentstore.md) |
| `ledurunleri` | [LED Ürünleri](https://www.ledurunleri.com) | Distributor | OpenCart | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](ledurunleri.md) |
| `lityummarket` | [Lityum Market](https://www.lityummarket.com) | Distributor | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](lityummarket.md) |
| `makerfabrika` | [Maker Fabrika](https://www.makerfabrika.com) | Maker shop | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](makerfabrika.md) |
| `meonotomasyon` | [Meon Robotik Otomasyon](https://www.meonotomasyon.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](meonotomasyon.md) |
| `merterelektronik` | [Merter Elektronik](https://www.merterelektronik.com) | Distributor | Ticimax | TR (TRY) | Product list API | Count | `search`, `details` | None | [Guide](merterelektronik.md) |
| `milenerjieticaret` | [Mil Enerji](https://www.milenerjieticaret.com) | Distributor | Ticimax | TR (TRY) | Product list API | Count | `search`, `details` | None | [Guide](milenerjieticaret.md) |
| `mkselektromarket` | [MKS Elektro Market](https://mkselektromarket.com) | Distributor | OpenCart | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](mkselektromarket.md) |
| `modulelektronik` | [Modül Elektronik](https://www.modulelektronik.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](modulelektronik.md) |
| `motorobit` | [Motorobit](https://www.motorobit.com) | Maker shop | T-Soft | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](motorobit.md) |
| `ozdisan` | [Özdisan](https://www.ozdisan.com) | Distributor | Own software | TR (TRY) | Category search + product tables | Count | `search`, `byMpn` (planned), `bySku` (planned), `details` | None | [Guide](ozdisan.md) |
| `pildunyasi` | [Pil Dünyası](https://www.pildunyasi.net) | Distributor | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](pildunyasi.md) |
| `pilevreni` | [Pil Evreni](https://www.pilevreni.com) | Distributor | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](pilevreni.md) |
| `pilpaketi` | [Pil Paketi](https://www.pilpaketi.com) | Distributor | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](pilpaketi.md) |
| `pilyurdu` | [Pil Yurdu](https://pilyurdu.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](pilyurdu.md) |
| `powerenerji` | [Power Enerji](https://satis.powerenerji.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](powerenerji.md) |
| `pusula3d` | [Pusula3D](https://www.pusula3d.com) | Maker shop | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](pusula3d.md) |
| `radikalsolar` | [Radikal Solar](https://market.radikalsolar.com) | Distributor | Own software | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](radikalsolar.md) |
| `robiduck` | [Robiduck](https://www.robiduck.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](robiduck.md) |
| `robitshop` | [Robitshop](https://www.robitshop.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](robitshop.md) |
| `robiz` | [Robiz](https://robiz.net) | Maker shop | OpenCart | TR (TRY) | Shop's product file | In stock only | `search`, `details` | None | [Guide](robiz.md) |
| `robo90` | [Robo90](https://www.robo90.com) | Maker shop | T-Soft | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](robo90.md) |
| `robocombo` | [Robocombo](https://robocombo.com) | Maker shop | ikas | TR (TRY) | Storefront API | Count | `search`, `details` | None | [Guide](robocombo.md) |
| `robolinkmarket` | [Robolink Market](https://www.robolinkmarket.com) | Maker shop | T-Soft | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](robolinkmarket.md) |
| `robomil` | [Robomil](https://www.robomil.com.tr) | Maker shop | softtr | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](robomil.md) |
| `robotdepom` | [RobotDepom](https://www.robotdepom.com) | Maker shop | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](robotdepom.md) |
| `robotelektronik` | [Robot Elektronik](https://robotelektronik.com) | Maker shop | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](robotelektronik.md) |
| `robotikdepo` | [RobotikDepo](https://robotikdepo.com) | Maker shop | T-Soft | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](robotikdepo.md) |
| `robotikdevre` | [Robotik Devre](https://robotikdevre.com) | Maker shop | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](robotikdevre.md) |
| `robotikprogramlama` | [Robotik Programlama](https://www.robotikprogramlama.com) | Maker shop | Own software | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](robotikprogramlama.md) |
| `robotistan` | [Robotistan](https://www.robotistan.com) | Maker shop | T-Soft | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](robotistan.md) |
| `robotnom` | [Robotnom](https://www.robotnom.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](robotnom.md) |
| `robotronik` | [Robotronik](https://www.robotronik.com.tr) | Maker shop | softtr | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](robotronik.md) |
| `robotzade` | [Robotzade](https://www.robotzade.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](robotzade.md) |
| `samm` | [Samm Market](https://market.samm.com) | Distributor | T-Soft | TR (TRY) | Search pages | Count | `search`, `details` | None | [Guide](samm.md) |
| `sersateknoloji` | [Sersa Teknoloji](https://www.sersateknoloji.com) | Maker shop | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](sersateknoloji.md) |
| `sineparelektronik` | [Sinepar Elektronik](https://www.sineparelektronik.com) | Maker shop | Own software | TR (TRY) | Search page | Not shown | `search`, `details` | None | [Guide](sineparelektronik.md) |
| `solarakumarket` | [Solar Akü Market](https://solarakumarket.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](solarakumarket.md) |
| `solaravm` | [SolarAVM](https://solaravm.com) | Distributor | nopCommerce | TR (TRY) | Instant search API | Not shown | `search`, `details` | None | [Guide](solaravm.md) |
| `solarburda` | [SolarBurda](https://solarburda.com.tr) | Distributor | Own software | TR (TRY) | Public JSON catalogue | Availability or inquiry | `search`, `details` | None | [Guide](solarburda.md) |
| `solardepo` | [Solar Depo](https://www.solardepo.com) | Distributor | Qukasoft | TR (TRY) | Every search page | Not shown | `search`, `details` | None | [Guide](solardepo.md) |
| `solarenerjipazari` | [Solar Enerji Pazarı](https://www.solarenerjipazari.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](solarenerjipazari.md) |
| `solarfirsat` | [SolarFırsat](https://www.solarfirsat.com) | Distributor | PlatinMarket | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](solarfirsat.md) |
| `solarmerkezi` | [Solar Merkezi](https://solarmerkezi.com) | Distributor | Own software | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](solarmerkezi.md) |
| `solarpanelim` | [Solarpanelim](https://www.solarpanelim.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](solarpanelim.md) |
| `solarsanalmarket` | [Solar Sanal Market](https://www.solarsanalmarket.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](solarsanalmarket.md) |
| `solarsepet` | [Solar Sepet](https://solarsepet.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](solarsepet.md) |
| `solarseti` | [SolarSeti](https://www.solarseti.com) | Distributor | OpenCart | TR (USD) | Search page | Not shown | `search`, `details` | None | [Guide](solarseti.md) |
| `solartedarik` | [Solar Tedarik](https://www.solartedarik.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](solartedarik.md) |
| `soyturksolar` | [Soytürk Solar](https://soyturksolar.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](soyturksolar.md) |
| `spindlemotoru` | [Spindlemotoru.com](https://spindlemotoru.com) | Distributor | OpenCart | TR (TRY) | Search page | In stock only | `search`, `details` | None | [Guide](spindlemotoru.md) |
| `sunlinemarket` | [Sunline Market](https://sunlinemarket.com) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](sunlinemarket.md) |
| `teknovasyonarge` | [Teknovasyon Arge](https://www.teknovasyonarge.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](teknovasyonarge.md) |
| `tlsrobotik` | [TLS Robotik](https://www.tlsrobotik.com) | Maker shop | Ticimax | TR (TRY) | Product list API | Count | `search`, `details` | None | [Guide](tlsrobotik.md) |
| `tuncenerji` | [Tunç Enerji](https://tuncenerji.com) | Distributor | Cube Entegre | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](tuncenerji.md) |
| `turkiyesolarmarket` | [Türkiye Solar Market](https://www.turkiyesolarmarket.com.tr) | Distributor | estorepark | TR (TRY) | Search list + search pages | In stock only | `search`, `details` | None | [Guide](turkiyesolarmarket.md) |
| `ulutaselektronik` | [Ulutaş Elektronik](https://www.ulutaselektronik.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](ulutaselektronik.md) |
| `voltaj` | [Voltaj](https://www.voltaj.net) | Maker shop | Qukasoft | TR (TRY) | Every search page | In stock only | `search`, `details` | None | [Guide](voltaj.md) |
| `voltpilbatarya` | [Volt Pil Batarya](https://voltpilbatarya.com) | Distributor | Ticimax | TR (TRY) | Product list API | Count | `search`, `details` | None | [Guide](voltpilbatarya.md) |
| `watelotomasyon` | [Watel Otomasyon](https://watelotomasyon.com.tr) | Distributor | WooCommerce | TR (TRY) | Store API | Count, or in stock | `search`, `details` | None | [Guide](watelotomasyon.md) |
| `yapibahce` | [Yapı Bahçe Enerji](https://www.yapibahce.com) | Distributor | IdeaSoft | TR (TRY) | Suggestions + product pages | Count | `search`, `details` | None | [Guide](yapibahce.md) |

<!-- END PROVIDER TABLE -->

All of them answer one search together; `GET /providers` and the MCP tool `providers_list` show the same list with each provider's shipping, customs model and price basis.

A search gives names, prices and stock. To tell products apart, the MCP tool `get_product` and `GET /product?provider=&url=` read one product's description and technical data from its shop: size, voltage, pack contents, part number, datasheet link, and quantity prices where a shop shows them only there. It costs the shop a page, so it runs per product when asked, and the answer is kept for a day. Every provider has it.
