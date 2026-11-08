import { altanelektronikProvider } from "./altanelektronik/index.js";
import { arkotekelektronikProvider } from "./arkotekelektronik/index.js";
import { cakirelektronikProvider } from "./cakirelektronik/index.js";
import { devremarktProvider } from "./devremarkt/index.js";
import { direncProvider } from "./direnc/index.js";
import { domirobotProvider } from "./domirobot/index.js";
import { eKomponentProvider } from "./e-komponent/index.js";
import { elektrodepoProvider } from "./elektrodepo/index.js";
import { elektrovadiProvider } from "./elektrovadi/index.js";
import { entegreciProvider } from "./entegreci/index.js";
import { entegredunyasiProvider } from "./entegredunyasi/index.js";
import { f1depoProvider } from "./f1depo/index.js";
import { gorsuelektronikProvider } from "./gorsuelektronik/index.js";
import { hatfonelektronikProvider } from "./hatfonelektronik/index.js";
import { karakoyelektronikProvider } from "./karakoyelektronik/index.js";
import { kartalotomasyonProvider } from "./kartalotomasyon/index.js";
import { komponentciProvider } from "./komponentci/index.js";
import { komponentstoreProvider } from "./komponentstore/index.js";
import { motorobitProvider } from "./motorobit/index.js";
import { ozdisanProvider } from "./ozdisan/index.js";
import { robo90Provider } from "./robo90/index.js";
import { robocomboProvider } from "./robocombo/index.js";
import { robolinkmarketProvider } from "./robolinkmarket/index.js";
import { robotikdepoProvider } from "./robotikdepo/index.js";
import { robotikdevreProvider } from "./robotikdevre/index.js";
import { robotistanProvider } from "./robotistan/index.js";
import { robotzadeProvider } from "./robotzade/index.js";
import { sammProvider } from "./samm/index.js";
import { sersateknolojiProvider } from "./sersateknoloji/index.js";
import { ulutaselektronikProvider } from "./ulutaselektronik/index.js";
import type { ProviderModule } from "./types.js";

/**
 * Every provider this project ships, in the order results are listed.
 *
 * Adding one is one line here plus its folder; see src/providers/_template.
 * `_template` itself is deliberately not listed.
 */
export const PROVIDERS: readonly ProviderModule[] = [
  ozdisanProvider,
  robotistanProvider,
  direncProvider,
  robolinkmarketProvider,
  motorobitProvider,
  eKomponentProvider,
  robo90Provider,
  robotikdepoProvider,
  gorsuelektronikProvider,
  arkotekelektronikProvider,
  hatfonelektronikProvider,
  robotzadeProvider,
  elektrodepoProvider,
  cakirelektronikProvider,
  entegredunyasiProvider,
  kartalotomasyonProvider,
  altanelektronikProvider,
  elektrovadiProvider,
  f1depoProvider,
  ulutaselektronikProvider,
  komponentstoreProvider,
  karakoyelektronikProvider,
  sersateknolojiProvider,
  sammProvider,
  robocomboProvider,
  entegreciProvider,
  robotikdevreProvider,
  komponentciProvider,
  domirobotProvider,
  devremarktProvider,
];

/** Minimum spacing between requests to each host, collected from the providers. */
export const hostIntervalsOf = (modules: readonly ProviderModule[]): Record<string, number> =>
  Object.assign({}, ...modules.map((module) => module.hostIntervals ?? {}));
