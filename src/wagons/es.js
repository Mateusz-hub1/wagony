// Wagon Es (węglarka dwuosiowa, wersja typowa wg karty UIC 571-1, typ 2 „niemiecki”) – pudło
// z uchylnymi ścianami czołowymi, ostoja dwuosiowa, podwozie i rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (Wikipedia „Open wagon”, tabela UIC 571-1 – zob. data/es.json):
//   rozstaw osi 5 400 mm, długość ze zderzakami 10 000 mm, długość ładunkowa min. 8 760 mm,
//   powierzchnia ładunkowa ok. 24 m², pojemność ok. 36 m³, tara maks. 12,5 t,
//   jedne drzwi na stronę o szerokości 1 800 mm.
// Wynikają z nich: szerokość wnętrza 24 / 8,76 ≈ 2,74 m (pół szerokości 1,37 m) i wysokość burt
// 36 / 24 = 1,5 m. Pozostałe wymiary (wysokość podłogi, wysokość drzwi, profile, położenie słupków,
// zderzaki, oś zderzaków) – SZACUNKOWE. Ściana czołowa uchylna (klapa) – wspólny moduł src/components/pudlo
// (wzorzec Eas). Hamulec ręczny: źródło milczy, więc z ziemi (koło przy belce krawędziowej).
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, bolts, rivets, weld, hatV, hatH } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, twoAxleFrameBuilders } from '../components/ostoja/index.js';
import { crossX } from '../components/ostoja/twoAxleFrame.js';
import { runningGearBuilders } from '../components/podwozie_dwuosiowe/index.js';
import { BEAM_OFF } from '../components/podwozie_dwuosiowe/config.js';
import { markingBuilders } from '../components/oznakowanie/index.js';
import { bodyBuilders } from '../components/pudlo/index.js';

export const LEN = 10.0;           // długość ze zderzakami [m]
export const AXLE_X = 2.7;          // pół rozstawu osi [m]
export const HALF_LEN = 4.38;      // lico belki czołowej: LEN / 2 − 0,62 (długość zderzaka SZACUNKOWA)
export const UF_TOP = 1.2;         // góra ostoi – SZACUNKOWE
export const BUF_Y = 1.03;         // oś zderzaków i haka – SZACUNKOWE (jak Eaos)
export const FLOOR_Y = 1.245;      // góra podłogi = góra ostoi + deski 45 mm (SZACUNKOWE)
export const IN_W = 1.37;          // pół szerokości wnętrza (24 m² / 8,76 m ≈ 2,74 m)
export const IN_L = 4.38;          // pół długości ładunkowej (8 760 / 2)
export const TOP_Y = FLOOR_Y + 1.5; // górna krawędź pudła (36 m³ / 24 m² = 1,5 m)
// Te cztery liczby muszą się zgadzać z param.sciana_uchylna w data/es.json (x_wew, w, y_dol, y_gora)
const END_X = IN_L - 0.12;          // koniec ściany bocznej = początek słupka narożnego ramy klapy
const DOOR_W = 1.8;                 // szerokość otworu drzwiowego (1 800 mm – Wikipedia, UIC 571-1)
const DOOR_OPEN_H = 1.4;            // wysokość otworu drzwiowego – SZACUNKOWE
const DOOR_H = DOOR_OPEN_H - 0.02;  // wysokość skrzydła
const CHORD = [FLOOR_Y + DOOR_OPEN_H, TOP_Y]; // pas górny: dół (= góra otworu drzwiowego) i góra
const SHEET = 0.005;                // grubość poszycia ścian bocznych – SZACUNKOWE
const FLOOR_T = 0.045;              // deski podłogi 45 mm – SZACUNKOWE (jak Eas)
const POST_STEP = 1.6;              // odstęp słupków pośrednich – SZACUNKOWE
// Ostoja dwuosiowa (src/components/ostoja/twoAxleFrame.js) – ostojnice nad widłami maźnicowymi,
// belka krawędziowa na wspornikach pod podłogą
const FRAME = { half: HALF_LEN, rozstaw: 2 * AXLE_X, UF_TOP, EDGE_Z: 1.4, BUF_Y, sill: true }; // EDGE_Z – SZACUNKOWE

const D0 = -DOOR_W / 2, D1 = DOOR_W / 2;          // krawędzie otworu drzwiowego (drzwi w środku wagonu)
const PANELS = [[-END_X, D0], [D1, END_X]];       // pola poszycia po obu stronach drzwi
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
function panelPosts([a, b]) {
  const n = Math.max(1, Math.round((b - a) / POST_STEP) - 1);
  const out = [];
  for (let i = 1; i <= n; i++) out.push(a + ((b - a) * i) / (n + 1));
  return out;
}
// Położenia poprzecznic (zwykłe + nad belkami hamulcowymi) – pod nimi leżą deski podłogi
const XB = AXLE_X - BEAM_OFF;
const CROSS_X = [...crossX({ rozstaw: 2 * AXLE_X }), XB, -XB].sort((a, b) => a - b);

// ======================= WAGON =======================

export function buildEs() {
  const g = part('es');
  slot(g, 'pudlo', { explode: [0, 1.4, 0] });
  slot(g, 'ostoja', { explode: [0, 0.7, 0] });
  slot(g, 'podwozie', {});
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.0, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.0, 0, 0] });
  slot(g, 'hamulec', { explode: [0, 0.1, 0] });
  // oznakowanie (napisy i znaki) – położenia znaków w data/es.json (wspólny moduł src/components/oznakowanie);
  // znaki na bokach – na polach poszycia między słupkami, na belce krawędziowej – znaki przy zestawach
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= PUDŁO =======================

export function buildBody() {
  const g = part('pudlo');
  slot(g, 'podloga', {});
  slot(g, 'sciana_boczna_1', { explode: [0, 0, 0.9] });
  slot(g, 'sciana_boczna_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.9] });
  // uchylne ściany czołowe – wspólny moduł (src/components/pudlo), wymiary w param.sciana_uchylna
  slot(g, 'sciana_czolowa_1', { explode: [0.9, 0, 0] });
  slot(g, 'sciana_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.9, 0, 0] });
  slot(g, 'pas_gorny_1', { explode: [0, 0.6, 0.5] });
  slot(g, 'pas_gorny_2', { rot: [0, Math.PI, 0], explode: [0, 0.6, -0.5] });
  return g;
}

// Podłoga drewniana: deski 45 mm ułożone wzdłuż wagonu na styk, przykręcone śrubami do poprzecznic;
// na krańcach stalowe kątowniki dociskające. Materiał, kierunek i szerokość desek – SZACUNKOWE.
export function buildFloor() {
  const g = part('podloga');
  const y0 = FLOOR_Y - FLOOR_T, yc = (y0 + FLOOR_Y) / 2;
  const n = 18;                                   // deski ok. 152 mm (SZACUNKOWE)
  const p = (2 * IN_W) / n;
  const boards = [[], []];
  for (let i = 0; i < n; i++) {
    const z = -IN_W + (i + 0.5) * p;
    boards[i % 3 === 1 ? 1 : 0].push(boxGeom(2 * IN_L - 0.01, FLOOR_T, p - 0.004, [0, yc, z], 0.004));
  }
  merged(boards[0], M.wood, { parent: g });
  merged(boards[1], M.woodWorn, { parent: g });
  // łby śrub mocujących deski do poprzecznic
  const heads = [];
  for (const x of CROSS_X) for (let i = 0; i < n; i++) heads.push({ pos: [x, FLOOR_Y, -IN_W + (i + 0.5) * p], dir: [0, 1, 0] });
  rivets(heads, 0.011, M.bolt, { parent: g });
  // kątowniki na końcach podłogi (pod klapami czołowymi)
  for (const s of [1, -1]) {
    boxFromTo(sorted(s * (IN_L - 0.08), s * (IN_L - 0.005)), [FLOOR_Y - 0.004, FLOOR_Y + 0.004], [-IN_W, IN_W], M.paintDark, { r: 0.002, parent: g });
  }
  return g;
}

// Ściana boczna (dla strony +z; druga jest obrócona o 180°). Kończy się przy słupku narożnym ramy klapy.
export function buildSideWall() {
  const g = part('sciana_boczna');
  const P = M.paintBody;
  const z0 = IN_W, z1 = IN_W + SHEET;     // lico zewnętrzne poszycia
  const yb = FLOOR_Y - 0.01, yt = CHORD[0];
  slot(g, 'drzwi_1', { pos: [0, FLOOR_Y, IN_W], explode: [0, 0, 0.6] });

  // poszycie: pola po obu stronach drzwi + pas nad drzwiami
  merged(PANELS.map(([a, b]) => boxGeom(b - a, TOP_Y - yb, SHEET, [(a + b) / 2, (yb + TOP_Y) / 2, (z0 + z1) / 2], 0.0015)), P, { parent: g });
  // słupki pośrednie (profil kapeluszowy, na zewnątrz poszycia)
  const posts = PANELS.flatMap(panelPosts);
  merged(posts.flatMap((x) => hatV(x, yb, yt, z1)), P, { parent: g });
  for (const x of posts) weld([x - 0.05, yb + 0.005, z1 + 0.004], [x + 0.05, yb + 0.005, z1 + 0.004], 0.004, { parent: g });
  // słupki drzwiowe (cięższe, zamknięte) po obu stronach otworu
  const doorPosts = [D0 - 0.06, D1 + 0.06];
  merged(doorPosts.map((x) => boxGeom(0.12, yt - yb, 0.09, [x, (yb + yt) / 2, z1 + 0.045], 0.008)), P, { parent: g });
  for (const x of doorPosts) for (const sx of [-1, 1]) {
    weld([x + sx * 0.062, yb + 0.02, z1 + 0.004], [x + sx * 0.062, yt - 0.02, z1 + 0.004], 0.004, { parent: g });
  }
  // listwa dolna (kątownik wzdłuż dolnej krawędzi pól ściany)
  merged(PANELS.map(([a, b]) => boxGeom(b - a, 0.07, 0.03, [(a + b) / 2, yb + 0.035, z1 + 0.015], 0.004)), P, { parent: g });
  // pierścienie na zewnątrz do mocowania siatek / plandek – położenie SZACUNKOWE
  for (const x of [-3.9, -1.5, 1.5, 3.9]) {
    box(0.05, 0.04, 0.05, M.steelRaw, { pos: [x, yb + 0.1, z1 + 0.055], r: 0.006, parent: g });
    const ring = new THREE.TorusGeometry(0.035, 0.007, 8, 20);
    mesh(ring, M.steelRaw, { pos: [x, yb + 0.07, z1 + 0.06], parent: g });
  }
  return g;
}

// Drzwi dwuskrzydłowe (para). Początek: środek otworu na wysokości podłogi, na licu poszycia.
export function buildDoors() {
  const g = part('drzwi');
  const q = DOOR_W / 4;
  slot(g, 'skrzydlo_1', { pos: [q, 0, 0], explode: [0.25, 0, 0.25], remove: [0.35, 0, 1.1] });
  slot(g, 'skrzydlo_2', { pos: [-q, 0, 0], explode: [-0.25, 0, 0.25], remove: [-0.35, 0, 1.1] });
  // zaczepy rygli w podłodze i w pasie górnym (wspólne dla pary)
  for (const y of [0.012, DOOR_H + 0.012]) box(0.08, 0.025, 0.06, M.steelRaw, { pos: [0, y, 0.07], r: 0.005, parent: g });
  return g;
}

// Skrzydło drzwi. param.strona = +1: zawiasy po stronie +x, −1: po stronie −x.
// Początek: środek dolnej krawędzi skrzydła na licu poszycia.
export function buildDoorLeaf(node) {
  const g = part('skrzydlo_drzwi');
  const s = node?.param?.strona ?? 1;
  const P = M.paintBody;
  const w = DOOR_W / 2 - 0.01, h = DOOR_H, t = 0.005;
  const y0 = 0.02;
  // blacha skrzydła
  boxFromTo([-w / 2, w / 2], [y0, y0 + h], [0, t], P, { r: 0.002, parent: g });
  // rama obwodowa i użebrowanie poziome (profile kapeluszowe)
  merged([
    ...hatV(-w / 2 + 0.04, y0, y0 + h, t, 0.08, 0.045),
    ...hatV(w / 2 - 0.04, y0, y0 + h, t, 0.08, 0.045),
    ...[0.08, 0.5, 0.9, h - 0.08].flatMap((y) => hatH(-w / 2 + 0.08, w / 2 - 0.08, y0 + y, t)),
  ], P, { parent: g });
  // zawiasy: 3 okucia na krawędzi zewnętrznej + sworznie
  const xh = s * (w / 2 + 0.03);
  for (const y of [0.22, 0.7, h - 0.22]) {
    box(0.22, 0.07, 0.014, M.steelRaw, { pos: [s * (w / 2 - 0.08), y0 + y, t + 0.052], r: 0.004, parent: g });
    cylinder(0.022, 0.1, M.steelRaw, { pos: [xh, y0 + y, t + 0.05], parent: g });
    cylinder(0.012, 0.13, M.steelMachined, { pos: [xh, y0 + y, t + 0.05], parent: g });
    bolts([-0.06, 0.02].map((dx) => ({ pos: [s * (w / 2 - 0.08) + s * dx, y0 + y, t + 0.059], dir: [0, 0, 1] })), 0.014, M.bolt, { parent: g });
  }
  // zamknięcie: pionowy rygiel przy krawędzi wewnętrznej z dźwignią
  const xl = -s * (w / 2 - 0.1);
  cylinder(0.016, h + 0.02, M.steelRaw, { pos: [xl, y0 + h / 2, t + 0.07], seg: 12, parent: g });
  for (const y of [0.15, 0.7, h - 0.15]) box(0.06, 0.05, 0.04, M.steelRaw, { pos: [xl, y0 + y, t + 0.05], r: 0.005, parent: g });
  box(0.04, 0.35, 0.025, M.steelRaw, { pos: [xl - s * 0.04, y0 + 0.85, t + 0.095], rot: [0, 0, s * 0.35], r: 0.006, parent: g });
  rivets([0.15, 0.7, h - 0.15].flatMap((y) => [[xl - 0.02, y0 + y - 0.035, t], [xl + 0.02, y0 + y - 0.035, t]]).map((pos) => ({ pos, dir: [0, 0, 1] })), 0.008, M.bolt, { parent: g });
  return g;
}

// Pas górny (dla strony +z; drugi obrócony o 180°): ciągły profil zamknięty od słupka do słupka
// narożnego ramy klapy nad otworem drzwiowym i polami ściany
export function buildTopChord() {
  const g = part('pas_gorny');
  const P = M.paintBody;
  const zr = [IN_W - 0.02, IN_W + 0.1];
  boxFromTo([-END_X, END_X], CHORD, zr, P, { r: 0.015, parent: g });
  weld([-END_X + 0.01, CHORD[0], IN_W + SHEET + 0.003], [END_X - 0.01, CHORD[0], IN_W + SHEET + 0.003], 0.005, { parent: g });
  for (const s of [1, -1]) box(0.008, CHORD[1] - CHORD[0] - 0.01, zr[1] - zr[0] - 0.01, P, { pos: [s * (END_X - 0.004), (CHORD[0] + CHORD[1]) / 2, (zr[0] + zr[1]) / 2], parent: g });
  return g;
}

// Wszystkie buildery, których potrzebuje Es (wagon + wspólne podzespoły)
export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...runningGearBuilders,
  ...markingBuilders,
  ...bodyBuilders,
  ...twoAxleFrameBuilders(FRAME, 'es'),
  es: buildEs,
  pudlo_es: buildBody,
  podloga_es: buildFloor,
  sciana_boczna_es: buildSideWall,
  drzwi_es: buildDoors,
  skrzydlo_drzwi_es: buildDoorLeaf,
  pas_gorny_es: buildTopChord,
};
