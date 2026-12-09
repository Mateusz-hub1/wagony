// Wagon Hccrrs – SZKIELET etapu 18 (do rozbudowy przez agenta serii: ostoje członów, ściany
// boczne, dach, hamulec, oznakowanie, opisy).
// Kryta dwupoziomowa jednostka do przewozu samochodów: dwa człony połączone sprzęgiem stałym
// (drążkiem), każdy na dwóch wózkach. WERSJA TYPOWA NA Y25: oryginał (DB Cargo Hccrrs 332) ma wózki
// z kołami Ø760 mm – w atlasie wszystkie wagony są na wózkach Y25 (decyzja Mateusza, 9.12.2026).
// Układ wagonu: x wzdłuż (0 = środek jednostki, między członami), y w górę (0 = główka szyny), z w poprzek.
// Układ członu: x = 0 w środku członu, +x = czoło ze zderzakami i drzwiami czołowymi, −x = drążek
// sprzęgowy (człon 2 obrócony o 180°).
//
// Wymiary ze źródeł (pole "zrodla" w data/hccrrs.json), DB Cargo Hccrrs 332 (rysunek): długość ze
// zderzakami 27 400 mm, czop 1 880 mm od lica belki czołowej, rozstaw czopów członu 9 000 mm, czopy
// wewnętrzne 4 400 mm, odstęp lic belek członów 640 mm, pokład dolny 850 mm nad główką szyny między
// wózkami i 1 160 mm nad wózkami, wysokości ładunkowe 1 655 / 1 675 mm, wysokość 4 291 mm (G1),
// szerokość 3 083 mm. Pozostałe – SZACUNKOWE.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { deckBuilders } from '../components/poklad/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const END_X = 13.08;        // lico belki czołowej (27 400 / 2 − 0,62 m zderzaka)
export const GAP = 0.32;           // pół odstępu lic belek członów (640 / 2)
export const HALF_LEN = (END_X - GAP) / 2;   // pół długości członu: 6,38 m
export const U = GAP + HALF_LEN;             // środek członu od środka jednostki: 6,70 m
export const PIVOT = 4.5;          // czopy w członie: ±4,5 m (rozstaw 9 000 mm; 11 200 i 2 200 od środka)
const BUF_Y = 1.06;                // oś zderzaków i drążka – SZACUNKOWE

export function buildHccrrs() {
  const g = part('hccrrs');
  slot(g, 'czlon_1', { pos: [U, 0, 0], explode: [1.6, 1.0, 0] });
  slot(g, 'czlon_2', { pos: [-U, 0, 0], rot: [0, Math.PI, 0], explode: [-1.6, 1.0, 0] });
  slot(g, 'sprzeg', { pos: [0, BUF_Y, 0], explode: [0, -0.8, 0] });
  slot(g, 'wozek_1', { pos: [U + PIVOT, 0, 0], explode: [2.2, 0, 0] });
  slot(g, 'wozek_2', { pos: [U - PIVOT, 0, 0], rot: [0, Math.PI, 0], explode: [0, 0, 2.2] });
  slot(g, 'wozek_3', { pos: [-(U - PIVOT), 0, 0], explode: [0, 0, -2.2] });
  slot(g, 'wozek_4', { pos: [-(U + PIVOT), 0, 0], rot: [0, Math.PI, 0], explode: [-2.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [END_X, BUF_Y, 0], explode: [3.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-END_X, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-3.2, 0, 0] });
  return g;
}

// Człon (szkielet): pokłady, słupy, najazd przy drążku, drzwi czołowe z portalem (wspólne moduły etapu 18)
export function buildMember() {
  const g = part('czlon');
  slot(g, 'poklad_dolny', { explode: [0, -0.4, 0] });
  slot(g, 'poklad_gorny', { explode: [0, 0.9, 0] });
  slot(g, 'slupy', { explode: [0, 0.5, 0] });
  // najazd pokładu dolnego przy końcu −x (do drugiego członu) – zbudowany podniesiony, „Otwórz” opuszcza
  slot(g, 'najazd', { pos: [-HALF_LEN + 0.02, 1.16, 0], rot: [0, Math.PI, 0], explode: [-0.4, 0.3, 0], removeRot: [0, 0, -Math.PI / 2] });
  slot(g, 'portal', { pos: [HALF_LEN - 0.02, 0, 0], explode: [0.5, 0, 0] });
  slot(g, 'drzwi', { pos: [HALF_LEN - 0.02, 0, 0], explode: [1.0, 0, 0] });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...coverBuilders,
  ...deckBuilders,
  ...markingBuilders,
  hccrrs: buildHccrrs,
  czlon_hccrrs: buildMember,
};
