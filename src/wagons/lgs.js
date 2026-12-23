// Wagon Lgs (dwuosiowy wagon do kontenerów, bez podłogi) – ostoja dwuosiowa, konsole i składane zaczepy
// kontenerowe oraz rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/lgs.json):
//   DB Cargo – katalog wagonów, Lgs 580: długość ładunkowa 12 500 mm, wysokość pomostu ładunkowego
//   1 200 mm nad główką szyny, składane zaczepy: 12 (opis ogólny) albo 16 (informacja dodatkowa),
//   warianty załadunku 2 × 20', 1 × 20–26', 1 × 30–31', 1 × 40', zawieszenie dwuogniwowe.
//   Katalog NIE podaje rozstawu osi ani długości wagonu – przyjęto jak w Kbs o tej samej długości
//   ładunkowej (8 000 mm / 13 860 mm) – SZACUNKOWE, w opisie wagonu: „wymiary orientacyjne”.
//   William Cook Intermodal – broszura (tabela wymiarów kontenerów ISO): rozstaw naroży wzdłuż
//   (środki otworów) 20' – 5 853 mm, 30' – 8 918 mm, 40' – 11 985 mm; długości 6 058 / 9 125 / 12 192 mm.
// Zaczepy: 16 sztuk (8 stanowisk po 2 strony) = 12 + 4 środkowe dla 2 × 20'. Stanowiska: naroża 40'
// i skrajne naroża 2 × 20' (±5,9925 m), naroża 30' (±4,459 m), naroża 20' na środku (±2,9265 m)
// i wewnętrzne naroża 2 × 20' (±0,1405 m – jak w Sgnss: odstęp kontenerów 76 mm + naroże 102,5 mm).
// Rozmieszczenie wzdłuż – wyliczone z ISO, nie z rysunku wagonu (patrz do_sprawdzenia w data/lgs.json).
// Rozstaw poprzeczny naroży 2 259 mm – SZACUNKOWE (z ISO 1161, jak w Sgs).
// Pozostałe wymiary (profile, konsole zaczepów, położenie koła hamulca ręcznego) – SZACUNKOWE.
import { M, part, slot, merged, boxGeom, weld } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, twoAxleFrameBuilders } from '../components/ostoja/index.js';
import { runningGearBuilders } from '../components/podwozie_dwuosiowe/index.js';
import { LEG_Z } from '../components/podwozie_dwuosiowe/config.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const LEN = 13.86;           // długość ze zderzakami [m] – SZACUNKOWE (brak w źródle, jak Kbs o tej samej długości ładunkowej)
export const AXLE_X = 4.0;          // pół rozstawu osi [m] – SZACUNKOWE (brak w źródle, jak Kbs o tej samej długości ładunkowej)
export const HALF_LEN = 6.31;       // lico belki czołowej: LEN / 2 − 0,62 (długość zderzaka SZACUNKOWA)
export const UF_TOP = 1.175;        // góra ostoi – SZACUNKOWE; płyta oporowa zaczepu (25 mm) leży na niej: pomost 1 200 mm
export const DECK_Y = 1.2;          // wysokość pomostu ładunkowego (DB Cargo: 1 200 mm)
export const BUF_Y = 1.03;          // oś zderzaków i haka – SZACUNKOWE (jak Eaos)
// Ostoja dwuosiowa: bez belki krawędziowej (wąska rama – zaczepy siedzą na konsolach)
const FRAME = { half: HALF_LEN, rozstaw: 2 * AXLE_X, UF_TOP, EDGE_Z: null, BUF_Y, sill: true };

// Zaczepy kontenerowe (ISO 668 / 1161 – wymiary w nagłówku)
const SPIG_Z = 2.259 / 2;           // pół rozstawu poprzecznego naroży – SZACUNKOWE
const X_40 = 11.985 / 2;            // naroża 40' (i skrajne naroża 2 × 20')
const X_30 = 8.918 / 2;             // naroża 30'
const X_20 = 5.853 / 2;             // naroża 20' na środku
const GAP = 12.192 - 2 * 6.058;     // odstęp dwóch 20' w miejscu 40' (76 mm)
const C20 = (6.058 - 5.853) / 2;    // od końca kontenera 20' do środka otworu naroża
const X_MID = GAP / 2 + C20;        // wewnętrzne naroża 2 × 20' (wsporniki obok siebie, ok. 1 cm przerwy)
export const STATIONS = [X_40, X_30, X_20, X_MID, -X_MID, -X_20, -X_30, -X_40]; // od końca 1 do końca 2
const WEB_Z = LEG_Z + 0.006;        // zewnętrzna ściana środnika ostojnicy
const CONSOLE = { y0: 0.975, y1: 1.04, zEnd: 1.27, half: 0.1 };  // konsola pod wspornikiem zaczepu – SZACUNKOWE

export function buildLgs() {
  const g = part('lgs');
  slot(g, 'ostoja', { explode: [0, 0.5, 0] });
  slot(g, 'zaczepy', { explode: [0, 1.6, 0] });
  slot(g, 'podwozie', {});
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.0, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.0, 0, 0] });
  slot(g, 'hamulec', { explode: [0, -0.15, 0] });
  // oznakowanie – położenia w data/lgs.json (znaki na środniku ostojnic)
  slot(g, 'oznakowanie', {});
  return g;
}

// Grupa zaczepów: konsole + 16 składanych zaczepów (gniazda dla wspólnych zaczepów z components/ladunek.json).
// Numeracja: od końca 1 do końca 2, nieparzyste – strona 1 (+z), parzyste – strona 2 (−z).
export function buildSpigots() {
  const g = part('zaczepy');
  slot(g, 'konsole_zaczepow', { explode: [0, -0.3, 0] });
  STATIONS.forEach((x, i) => {
    slot(g, `zaczep_${2 * i + 1}`, { pos: [x, DECK_Y, SPIG_Z], explode: [0, 0.3, 0.35] });
    slot(g, `zaczep_${2 * i + 2}`, { pos: [x, DECK_Y, -SPIG_Z], rot: [0, Math.PI, 0], explode: [0, 0.3, -0.35] });
  });
  return g;
}

// Konsole zaczepów: krótkie belki skrzynkowe przyspawane do zewnętrznej ściany środnika ostojnicy,
// na których stoi wspornik zaczepu (zaczep leży poza ostojnicą – rozstaw naroży kontenera 2 259 mm).
export function buildConsoles() {
  const g = part('konsole_zaczepow');
  const geoms = [], welds = [];
  const { y0, y1, zEnd, half } = CONSOLE;
  for (const x of STATIONS) for (const s of [1, -1]) {
    const za = WEB_Z, zb = zEnd, zc = s * (za + zb) / 2;
    geoms.push(boxGeom(2 * half, y1 - y0, zb - za, [x, (y0 + y1) / 2, zc], 0.004));
    // żebro (węzłówka) pod belką – podparcie przy środniku
    geoms.push(boxGeom(0.012, 0.09, 0.16, [x, y0 - 0.045, s * (za + 0.08)]));
    welds.push([x - half, y1 - 0.004, s * (za + 0.003)], [x + half, y1 - 0.004, s * (za + 0.003)]);
  }
  merged(geoms, M.paintBody, { parent: g });
  for (let k = 0; k < welds.length; k += 2) weld(welds[k], welds[k + 1], 0.005, { parent: g });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...runningGearBuilders,
  ...cargoBuilders,
  ...markingBuilders,
  ...twoAxleFrameBuilders(FRAME, 'lgs'),
  lgs: buildLgs,
  zaczepy_lgs: buildSpigots,
  konsole_zaczepow_lgs: buildConsoles,
};
