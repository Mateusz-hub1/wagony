// Wagon Sdggmrs (T3000) – SZKIELET etapu 18 (do rozbudowy przez agenta serii: ostoje członów,
// belki przegubowe, zaczepy kontenerowe, hamulec, oznakowanie, opisy).
// Sześcioosiowy wagon przegubowy kieszeniowy do naczep (oraz kontenerów i nadwozi wymiennych):
// dwa człony na trzech wózkach Y25, środkowy wózek pod przegubem.
// Układ wagonu: x wzdłuż (0 = oś przegubu, czop wózka środkowego), y w górę (0 = główka szyny), z w poprzek.
// Układ członu: x = 0 w środku członu, koniec +x = czoło ze zderzakami, −x = przegub (człon 2 obrócony).
//
// Wymiary ze źródeł (pole "zrodla" w data/sdggmrs.json):
//   DB Cargo (Sdggmrs(s) 738): długość ładunkowa 2 × 16 185 mm, wysokość ładunkowa 1 155 mm, poziom kół
//   naczepy 270 mm, wysokości podpory 880 / 980 / 1 130 mm, masa własna 34 800 kg, 120 km/h.
//   VTG (karta T3000, wg indeksu wyszukiwarki): długość ze zderzakami 34 200 mm, rozstaw czopów
//   2 × 14 200 mm, wózki Y25 (skrajne obniżone Y25 Ls(s)i1, koła 920 mm), kieszeń 2 700 mm,
//   długość użytkowa kieszeni 10 490 mm. Wikipedia (de): szerokość kieszeni 2 700 mm, 34 200 mm.
// Pozostałe (położenie kieszeni i podpory wzdłuż członu, przekroje ostoi) – SZACUNKOWE.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, pocketFrameBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { articulationBuilders } from '../components/przegub/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 14.2;       // czop wózka skrajnego od osi przegubu (VTG: 2 × 14 200 mm)
export const END_X = 16.48;        // lico belki czołowej (34 200 / 2 − 0,62 m zderzaka)
const BUF_Y = 1.06;                // oś zderzaków – SZACUNKOWE
const GAP = 0.355;                 // pół przerwy między członami – SZACUNKOWE (jak Sggmrss)
export const HALF_LEN = (END_X - GAP) / 2;      // pół długości ostoi członu
export const U = GAP + HALF_LEN;                 // środek członu od osi przegubu
export const PIVOT_OUT = PIVOT_X - U;            // czop wózka skrajnego od środka członu
const UF_TOP = 1.135;              // góra ostoi (płyty zaczepów 20 mm wyżej – wysokość ładunkowa 1 155 mm)
export const POCKET_C = 7.1 - U;   // środek kieszeni w członie (kieszeń między wózkami) – SZACUNKOWE
export const TRESTLE_X = PIVOT_OUT - 0.5; // podpora siodłowa przy wózku skrajnym – SZACUNKOWE (do sprawdzenia)

export function buildSdggmrs() {
  const g = part('sdggmrs');
  slot(g, 'czlon_1', { pos: [U, 0, 0], explode: [1.6, 1.0, 0] });
  slot(g, 'czlon_2', { pos: [-U, 0, 0], rot: [0, Math.PI, 0], explode: [-1.6, 1.0, 0] });
  slot(g, 'przegub', { pos: [0, 1.04, 0], explode: [0, 1.6, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [2.2, 0, 0] });
  slot(g, 'wozek_2', { pos: [0, 0, 0], rot: [0, Math.PI, 0], explode: [0, 0, 2.2] });
  slot(g, 'wozek_3', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-2.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [END_X, BUF_Y, 0], explode: [3.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-END_X, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-3.2, 0, 0] });
  return g;
}

// Człon: ostoja, kieszeń na koła naczepy i podpora siodłowa (wspólne moduły etapu 18)
export function buildMember() {
  const g = part('czlon');
  slot(g, 'ostoja', { explode: [0, 0.4, 0] });
  slot(g, 'kieszen', { pos: [POCKET_C, 0, 0], explode: [0, -0.6, 0] });
  slot(g, 'podpora', { pos: [TRESTLE_X, 0, 0], explode: [0, 0.8, 0] });
  return g;
}

// Ostoja członu (szkielet): ostojnice skrzynkowe z głęboką częścią wzdłuż kieszeni, belka czołowa,
// belka skrętowa nad wózkiem skrajnym (bryły z src/components/ostoja/pocketFrame.js)
export function buildUnderframe() {
  const g = part('ostoja');
  slot(g, 'ostojnica_1', { explode: [0, 0, 0.7] });
  slot(g, 'ostojnica_2', { explode: [0, 0, -0.7] }); // strona −z: param.strona −1 (lustro, bez obrotu)
  slot(g, 'belka_czolowa', { explode: [0.8, 0, 0] });
  slot(g, 'belka_skretowa', { pos: [PIVOT_OUT, 0, 0], explode: [0, -0.45, 0] });
  return g;
}

const POCKET_L = 10.49 / 2;
export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...articulationBuilders,
  ...markingBuilders,
  ...pocketFrameBuilders({
    x0: -HALF_LEN, x1: HALF_LEN - 0.2, kieszen: [POCKET_C - POCKET_L - 0.4, POCKET_C + POCKET_L + 0.4],
    half: HALF_LEN, pivot: PIVOT_OUT, sillFrom: PIVOT_OUT - 1.0, SOLE_Z: 1.55, szer: 0.2, y_gora: UF_TOP,
    UF_TOP, BUF_Y, chwyty: [POCKET_C - 4.0, POCKET_C + 4.0],
  }, 'sdggmrs'),
  sdggmrs: buildSdggmrs,
  czlon_sdggmrs: buildMember,
  ostoja_sdggmrs: buildUnderframe,
};
