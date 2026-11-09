import { acilkomponentProvider } from "./acilkomponent/index.js";
import { akimlaProvider } from "./akimla/index.js";
import { alpgenroboticsProvider } from "./alpgenrobotics/index.js";
import { altanelektronikProvider } from "./altanelektronik/index.js";
import { ankaOnlineProvider } from "./anka-online/index.js";
import { arkotekelektronikProvider } from "./arkotekelektronik/index.js";
import { cakirelektronikProvider } from "./cakirelektronik/index.js";
import { deneystoreProvider } from "./deneystore/index.js";
import { devremarketiProvider } from "./devremarketi/index.js";
import { devremarktProvider } from "./devremarkt/index.js";
import { direncProvider } from "./direnc/index.js";
import { domirobotProvider } from "./domirobot/index.js";
import { eKomponentProvider } from "./e-komponent/index.js";
import { e2onlinemarketProvider } from "./e2onlinemarket/index.js";
import { elektrixProvider } from "./elektrix/index.js";
import { elektrodepoProvider } from "./elektrodepo/index.js";
import { elektronikportProvider } from "./elektronikport/index.js";
import { elektrovadiProvider } from "./elektrovadi/index.js";
import { emosmarketingProvider } from "./emosmarketing/index.js";
import { enerjipaneliProvider } from "./enerjipaneli/index.js";
import { entegreciProvider } from "./entegreci/index.js";
import { entegredunyasiProvider } from "./entegredunyasi/index.js";
import { f1depoProvider } from "./f1depo/index.js";
import { faznotralgoturProvider } from "./faznotralgotur/index.js";
import { gorsuelektronikProvider } from "./gorsuelektronik/index.js";
import { hatfonelektronikProvider } from "./hatfonelektronik/index.js";
import { karakoydepoProvider } from "./karakoydepo/index.js";
import { karakoyelektronikProvider } from "./karakoyelektronik/index.js";
import { kartalotomasyonProvider } from "./kartalotomasyon/index.js";
import { komponentciProvider } from "./komponentci/index.js";
import { komponentstoreProvider } from "./komponentstore/index.js";
import { ledurunleriProvider } from "./ledurunleri/index.js";
import { meonotomasyonProvider } from "./meonotomasyon/index.js";
import { merterelektronikProvider } from "./merterelektronik/index.js";
import { modulelektronikProvider } from "./modulelektronik/index.js";
import { motorobitProvider } from "./motorobit/index.js";
import { ozdisanProvider } from "./ozdisan/index.js";
import { robiduckProvider } from "./robiduck/index.js";
import { robitshopProvider } from "./robitshop/index.js";
import { robizProvider } from "./robiz/index.js";
import { robo90Provider } from "./robo90/index.js";
import { robocomboProvider } from "./robocombo/index.js";
import { robolinkmarketProvider } from "./robolinkmarket/index.js";
import { robotelektronikProvider } from "./robotelektronik/index.js";
import { robotikdepoProvider } from "./robotikdepo/index.js";
import { robotikdevreProvider } from "./robotikdevre/index.js";
import { robotistanProvider } from "./robotistan/index.js";
import { robotnomProvider } from "./robotnom/index.js";
import { robotzadeProvider } from "./robotzade/index.js";
import { sammProvider } from "./samm/index.js";
import { sersateknolojiProvider } from "./sersateknoloji/index.js";
import { tlsrobotikProvider } from "./tlsrobotik/index.js";
import { ulutaselektronikProvider } from "./ulutaselektronik/index.js";
import { watelotomasyonProvider } from "./watelotomasyon/index.js";
import type { ProviderModule } from "./types.js";

/**
 * Every provider this project ships, in alphabetical order of id, which is also the order results are listed in.
 *
 * Adding one is one line here plus its folder; see src/providers/_template.
 * `_template` itself is deliberately not listed.
 */
export const PROVIDERS: readonly ProviderModule[] = [
  acilkomponentProvider,
  akimlaProvider,
  alpgenroboticsProvider,
  altanelektronikProvider,
  ankaOnlineProvider,
  arkotekelektronikProvider,
  cakirelektronikProvider,
  deneystoreProvider,
  devremarketiProvider,
  devremarktProvider,
  direncProvider,
  domirobotProvider,
  eKomponentProvider,
  e2onlinemarketProvider,
  elektrixProvider,
  elektrodepoProvider,
  elektronikportProvider,
  elektrovadiProvider,
  emosmarketingProvider,
  enerjipaneliProvider,
  entegreciProvider,
  entegredunyasiProvider,
  f1depoProvider,
  faznotralgoturProvider,
  gorsuelektronikProvider,
  hatfonelektronikProvider,
  karakoydepoProvider,
  karakoyelektronikProvider,
  kartalotomasyonProvider,
  komponentciProvider,
  komponentstoreProvider,
  ledurunleriProvider,
  meonotomasyonProvider,
  merterelektronikProvider,
  modulelektronikProvider,
  motorobitProvider,
  ozdisanProvider,
  robiduckProvider,
  robitshopProvider,
  robizProvider,
  robo90Provider,
  robocomboProvider,
  robolinkmarketProvider,
  robotelektronikProvider,
  robotikdepoProvider,
  robotikdevreProvider,
  robotistanProvider,
  robotnomProvider,
  robotzadeProvider,
  sammProvider,
  sersateknolojiProvider,
  tlsrobotikProvider,
  ulutaselektronikProvider,
  watelotomasyonProvider,
];

/** Minimum spacing between requests to each host, collected from the providers. */
export const hostIntervalsOf = (modules: readonly ProviderModule[]): Record<string, number> =>
  Object.assign({}, ...modules.map((module) => module.hostIntervals ?? {}));
