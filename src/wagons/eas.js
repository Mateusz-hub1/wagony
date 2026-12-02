// Wagon Eas (węglarka czteroosiowa z uchylnymi ścianami czołowymi – klapami) – pudło, ostoja
// i rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (Srbija Kargo Eas-z 595/596, DB Cargo Eas 066 i Eas 073 – zob. data/eas.json):
//   długość ze zderzakami 14 040 mm, rozstaw czopów skrętu 9 000 mm, rozstaw skrajnych osi 10 800 mm,
//   długość ładunkowa 12 800 mm, szerokość ładunkowa 2 760 mm, wysokość burt 2 000 mm,
//   podłoga 1 190–1 230 mm nad główką szyny (przyjęto 1 200 mm),
//   otwór drzwiowy 1 800 × 1 900 mm (dwie pary drzwi dwuskrzydłowych na stronę),
//   podłoga z desek 45 mm (Eas 066; wersje „x” – stalowa), ściany 6 mm u dołu i 4 mm u góry (Eas 073),
//   ściany czołowe jako klapy w dwóch łożyskach u góry (wspólny moduł src/components/pudlo),
//   hamulec postojowy obsługiwany z ziemi z obu stron wagonu (Eas 066; tylko część wagonów).
// Pozostałe wymiary (profile, położenie drzwi, słupki, granica blach 6/4 mm) – SZACUNKOWE.
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rod, bolts, rivets, weld, hatV, hatH } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { BUFFER_LEN } from '../components/ciegla_zderzaki/buffer.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { cfg, layout } from '../components/hamulec/config.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';
import { bodyBuilders } from '../components/pudlo/index.js';

export const PIVOT_X = 4.5;                    // pół rozstawu czopów skrętu (9 000 / 2)
export const HALF_LEN = 14.04 / 2 - BUFFER_LEN; // lico belki czołowej = 6,40 (długość zderzaka SZACUNKOWA)
export const FLOOR_Y = 1.2;                    // góra podłogi (1 190–1 230 mm)
export const IN_W = 1.38;                      // pół szerokości wnętrza (2 760 / 2)
export const IN_L = 6.4;                       // wewnętrzna powierzchnia klapy czołowej (12 800 / 2)
export const TOP_Y = FLOOR_Y + 2.0;            // górna krawędź pudła (wysokość burt 2 000 mm)
// Te cztery liczby muszą się zgadzać z param.sciana_uchylna w data/eas.json (x_wew, w, y_dol, y_gora)
const END_X = IN_L - 0.12;                     // koniec ściany bocznej = początek słupka narożnego ramy klapy
const CHORD = [3.1, TOP_Y];                    // pas górny: dół (= góra otworu drzwiowego) i góra – dół SZACUNKOWY
const DOOR_X = 2.0;                            // środek drzwi od środka wagonu (SZACUNKOWE)
const DOOR_W = 1.8;                            // szerokość otworu drzwiowego (1 800 mm)
const DOOR_OPEN_H = 1.9;                       // wysokość otworu drzwiowego (1 900 mm)
const DOOR_H = DOOR_OPEN_H - 0.02;             // wysokość skrzydła
const SHEET = 0.006;                           // poszycie ścian bocznych: 6 mm u dołu…
const SHEET_TOP = 0.004;                       // …i 4 mm u góry (DB Cargo Eas 073)
const SHEET_SPLIT = FLOOR_Y + 0.8;             // granica blachy 6 / 4 mm (SZACUNKOWE)
const FLOOR_T = 0.045;                         // deski podłogi 45 mm (DB Cargo Eas 066)

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);

// Pola poszycia ściany bocznej (między otworami drzwiowymi) i słupki pośrednie
const D0 = DOOR_X - DOOR_W / 2, D1 = DOOR_X + DOOR_W / 2;
const PANELS = [[-END_X, -D1], [-D0, D0], [D1, END_X]];
function panelPosts([a, b]) {
  const n = Math.max(1, Math.round((b - a) / 0.95) - 1); // co ok. 0,95 m (SZACUNKOWE)
  const out = [];
  for (let i = 1; i <= n; i++) out.push(a + ((b - a) * i) / (n + 1));
  return out;
}

// ======================= WAGON =======================

export function buildEas() {
  const g = part('eas');
  slot(g, 'pudlo', { explode: [0, 1.6, 0] });
  slot(g, 'ostoja', { explode: [0, 0.7, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  // urządzenia cięgłowo-zderzakowe na obu końcach (na licu belki czołowej, w osi zderzaków)
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // hamulec zespolony – budowany w układzie wagonu (parametry w data/eas.json)
  slot(g, 'hamulec', { explode: [0, 0.1, 0] });
  // oznakowanie (napisy i znaki) – położenia znaków w data/eas.json (wspólny moduł src/components/oznakowanie)
  //   znaki na bokach: na płaskich polach poszycia między słupkami (pola liczone z PANELS / panelPosts),
  //   znak kontrolny na klapie czołowej (między żebrami), znak hamulca ręcznego obok kół przy ostojnicy;
  //   położenia SZACUNKOWE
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

// Podłoga drewniana: deski 45 mm ułożone wzdłuż wagonu na styk (DB Cargo Eas 066),
// przykręcone śrubami do poprzecznic; na krańcach stalowe kątowniki dociskające.
// Kierunek i szerokość desek – SZACUNKOWE.
export function buildFloor() {
  const g = part('podloga');
  const y0 = FLOOR_Y - FLOOR_T, yc = (y0 + FLOOR_Y) / 2;
  const n = 18;                                   // deski ok. 150 mm (SZACUNKOWE)
  const p = (2 * IN_W) / n;
  const boards = [[], []];
  for (let i = 0; i < n; i++) {
    const z = -IN_W + (i + 0.5) * p;
    boards[i % 3 === 1 ? 1 : 0].push(boxGeom(2 * IN_L - 0.01, FLOOR_T, p - 0.004, [0, yc, z], 0.004));
  }
  merged(boards[0], M.wood, { parent: g });
  merged(boards[1], M.woodWorn, { parent: g });
  // łby śrub mocujących deski do poprzecznic (położenia jak w poprzecznicach ostoi)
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
  const doorTop = FLOOR_Y + DOOR_OPEN_H;
  slot(g, 'drzwi_1', { pos: [DOOR_X, FLOOR_Y, IN_W], explode: [0, 0, 0.6] });
  slot(g, 'drzwi_2', { pos: [-DOOR_X, FLOOR_Y, IN_W], explode: [0, 0, 0.6] });

  // poszycie: dolny pas z blachy 6 mm, górny 4 mm (lico zewnętrzne równe)
  const sheets = [];
  for (const [a, b] of PANELS) {
    sheets.push(boxGeom(b - a, SHEET_SPLIT - yb, SHEET, [(a + b) / 2, (yb + SHEET_SPLIT) / 2, (z0 + z1) / 2], 0.0015));
    sheets.push(boxGeom(b - a, yt - SHEET_SPLIT, SHEET_TOP, [(a + b) / 2, (SHEET_SPLIT + yt) / 2, z1 - SHEET_TOP / 2], 0.0015));
  }
  if (doorTop < yt) for (const s of [1, -1]) sheets.push(boxGeom(DOOR_W, yt - doorTop, SHEET_TOP, [s * DOOR_X, (doorTop + yt) / 2, z1 - SHEET_TOP / 2], 0.0015));
  merged(sheets, P, { parent: g });
  // spoina styku blach 6 / 4 mm
  for (const [a, b] of PANELS) weld([a + 0.01, SHEET_SPLIT, z1 + 0.002], [b - 0.01, SHEET_SPLIT, z1 + 0.002], 0.003, { parent: g });

  // słupki pośrednie (profil kapeluszowy, na zewnątrz poszycia)
  const posts = PANELS.flatMap(panelPosts);
  merged(posts.flatMap((x) => hatV(x, yb, yt, z1)), P, { parent: g });
  for (const x of posts) weld([x - 0.05, yb + 0.005, z1 + 0.004], [x + 0.05, yb + 0.005, z1 + 0.004], 0.004, { parent: g });

  // słupki drzwiowe (cięższe, zamknięte) po obu stronach każdego otworu
  const doorPosts = [-D1 - 0.06, -D0 + 0.06, D0 - 0.06, D1 + 0.06];
  merged(doorPosts.map((x) => boxGeom(0.12, yt - yb, 0.09, [x, (yb + yt) / 2, z1 + 0.045], 0.008)), P, { parent: g });
  for (const x of doorPosts) for (const sx of [-1, 1]) {
    weld([x + sx * 0.062, yb + 0.02, z1 + 0.004], [x + sx * 0.062, yt - 0.02, z1 + 0.004], 0.004, { parent: g });
  }
  // listwa dolna (kątownik wzdłuż dolnej krawędzi pól ściany)
  merged(PANELS.map(([a, b]) => boxGeom(b - a, 0.07, 0.03, [(a + b) / 2, yb + 0.035, z1 + 0.015], 0.004)), P, { parent: g });
  // pierścienie na zewnątrz do mocowania siatek / plandek (DB Cargo Eas 066, 073) – położenie SZACUNKOWE
  for (const x of [-5.6, -4.4, -0.6, 0.6, 4.4, 5.6]) {
    box(0.05, 0.04, 0.05, M.steelRaw, { pos: [x, yb + 0.02, z1 + 0.055], r: 0.006, parent: g });
    const ring = new THREE.TorusGeometry(0.035, 0.007, 8, 20);
    mesh(ring, M.steelRaw, { pos: [x, yb - 0.025, z1 + 0.06], parent: g });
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
    ...[0.08, 0.7, 1.3, h - 0.08].flatMap((y) => hatH(-w / 2 + 0.08, w / 2 - 0.08, y0 + y, t)),
  ], P, { parent: g });
  // zawiasy: 3 okucia na krawędzi zewnętrznej + sworznie
  const xh = s * (w / 2 + 0.03);
  for (const y of [0.25, 1.0, h - 0.25]) {
    box(0.22, 0.07, 0.014, M.steelRaw, { pos: [s * (w / 2 - 0.08), y0 + y, t + 0.052], r: 0.004, parent: g });
    cylinder(0.022, 0.1, M.steelRaw, { pos: [xh, y0 + y, t + 0.05], parent: g });
    cylinder(0.012, 0.13, M.steelMachined, { pos: [xh, y0 + y, t + 0.05], parent: g });
    bolts([-0.06, 0.02].map((dx) => ({ pos: [s * (w / 2 - 0.08) + s * dx, y0 + y, t + 0.059], dir: [0, 0, 1] })), 0.014, M.bolt, { parent: g });
  }
  // zamknięcie: pionowy rygiel przy krawędzi wewnętrznej z dźwignią
  const xl = -s * (w / 2 - 0.1);
  cylinder(0.016, h + 0.02, M.steelRaw, { pos: [xl, y0 + h / 2, t + 0.07], seg: 12, parent: g });
  for (const y of [0.15, 0.9, h - 0.15]) box(0.06, 0.05, 0.04, M.steelRaw, { pos: [xl, y0 + y, t + 0.05], r: 0.005, parent: g });
  box(0.04, 0.35, 0.025, M.steelRaw, { pos: [xl - s * 0.04, y0 + 1.05, t + 0.095], rot: [0, 0, s * 0.35], r: 0.006, parent: g });
  rivets([0.15, 0.9, h - 0.15].flatMap((y) => [[xl - 0.02, y0 + y - 0.035, t], [xl + 0.02, y0 + y - 0.035, t]]).map((pos) => ({ pos, dir: [0, 0, 1] })), 0.008, M.bolt, { parent: g });
  return g;
}

// Pas górny (dla strony +z; drugi obrócony o 180°): ciągły profil zamknięty od słupka do słupka
// narożnego ramy klapy, haki pod spodem do lin / plandek (liczba i położenie SZACUNKOWE)
export function buildTopChord() {
  const g = part('pas_gorny');
  const P = M.paintBody;
  const zr = [IN_W - 0.02, IN_W + 0.1];
  boxFromTo([-END_X, END_X], CHORD, zr, P, { r: 0.015, parent: g });
  weld([-END_X + 0.01, CHORD[0], IN_W + SHEET + 0.003], [END_X - 0.01, CHORD[0], IN_W + SHEET + 0.003], 0.005, { parent: g });
  for (const s of [1, -1]) box(0.008, CHORD[1] - CHORD[0] - 0.01, zr[1] - zr[0] - 0.01, P, { pos: [s * (END_X - 0.004), (CHORD[0] + CHORD[1]) / 2, (zr[0] + zr[1]) / 2], parent: g });
  return g;
}

// ======================= OSTOJA =======================
// Wysokości ostoi (SZACUNKOWE): spód ostojnicy 0,90 m, góra = spód desek podłogi.
const UF_TOP = FLOOR_Y - FLOOR_T;
const SOLE_Z = IN_W;          // zewnętrzna ściana ostojnicy pod poszyciem ściany bocznej
const SOLE_Y = 0.9;           // spód ostojnicy (SZACUNKOWE)
export const HEAD_X = HALF_LEN - 0.2; // wewnętrzna krawędź belki czołowej
export const BUF_Y = 1.03;    // oś zderzaków i haka nad główką szyny (SZACUNKOWE; UIC 528: maks. 1065 mm wagon próżny)
export const BUF_Z = 0.875;   // pół rozstawu osi zderzaków (1750 / 2, UIC 528)
const CROSS_X = [-5.45, -3.3, -2.0, -0.7, 0.7, 2.0, 3.3, 5.45]; // poprzecznice (SZACUNKOWE, jak Eaos – pod nimi wieszaki przewodu głównego)
const CORNERS = { 1: [1, 1], 2: [1, -1], 3: [-1, 1], 4: [-1, -1] }; // nr narożnika → [sx, sz]

export function buildUnderframe() {
  const g = part('ostoja');
  slot(g, 'ostojnica_1', { explode: [0, 0, 0.6] });
  slot(g, 'ostojnica_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.6] });
  slot(g, 'belka_czolowa_1', { explode: [0.7, 0, 0] });
  slot(g, 'belka_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.7, 0, 0] });
  slot(g, 'belka_skretowa_1', { pos: [PIVOT_X, 0, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_skretowa_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_srodkowa', { explode: [0, -0.25, 0] });
  slot(g, 'poprzecznice', { explode: [0, 0.3, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Ostojnica (dla strony +z): ceownik – środnik pionowy + półki skierowane do środka
export function buildSoleBar() {
  const g = part('ostojnica');
  const P = M.paintBody;
  const y0 = SOLE_Y, t = 0.012, fl = 0.1;
  boxFromTo([-HEAD_X, HEAD_X], [y0, UF_TOP], [SOLE_Z - t, SOLE_Z], P, { r: 0.004, parent: g });
  boxFromTo([-HEAD_X, HEAD_X], [y0, y0 + t], [SOLE_Z - fl, SOLE_Z], P, { r: 0.004, parent: g });
  boxFromTo([-HEAD_X, HEAD_X], [UF_TOP - t, UF_TOP], [SOLE_Z - fl, SOLE_Z], P, { r: 0.004, parent: g });
  // żebra (przepony) wewnątrz ceownika – co ok. 1 m
  const ribs = [];
  for (let x = -HEAD_X + 0.5; x < HEAD_X - 0.3; x += 1.0) ribs.push(boxGeom(0.01, UF_TOP - y0 - 2 * t, fl - t, [x, (y0 + UF_TOP) / 2, SOLE_Z - t - (fl - t) / 2]));
  merged(ribs, P, { parent: g });
  weld([-HEAD_X, UF_TOP - 0.004, SOLE_Z - fl - 0.003], [HEAD_X, UF_TOP - 0.004, SOLE_Z - fl - 0.003], 0.005, { parent: g });
  // uchwyty do podnoszenia wagonu przy belkach skrętowych (SZACUNKOWE)
  for (const sx of [1, -1]) box(0.3, 0.06, 0.04, M.paintDark, { pos: [sx * (PIVOT_X + 0.3), y0 + 0.03, SOLE_Z + 0.02], r: 0.006, parent: g });
  // tabliczki napisów na ostojnicy (miejsca na oznakowanie – SZACUNKOWE)
  for (const sx of [1, -1]) box(0.9, 0.16, 0.004, M.paintDark, { pos: [sx * 1.0, (y0 + UF_TOP) / 2, SOLE_Z + 0.002], r: 0.001, parent: g });
  return g;
}

// Belka czołowa (dla końca +x): blacha czołowa z półkami, nakładki pod zderzaki, otwór haka.
// Nad nią wisi klapa czołowa – nic nie wystaje ponad górną półkę.
export function buildHeadstock() {
  const g = part('belka_czolowa');
  const P = M.paintBody;
  const y0 = 0.84, t = 0.012, xf = HALF_LEN - 0.012;
  const zr = [-(SOLE_Z + 0.04), SOLE_Z + 0.04];
  boxFromTo([xf - t, xf], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });            // blacha czołowa
  boxFromTo([HEAD_X, xf - t], [UF_TOP - t, UF_TOP], zr, P, { r: 0.004, parent: g }); // półka górna
  boxFromTo([HEAD_X, xf - t], [y0, y0 + t], zr, P, { r: 0.004, parent: g });         // półka dolna
  boxFromTo([HEAD_X, HEAD_X + t], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });     // ścianka tylna
  for (const s of [1, -1]) {
    // nakładki wzmacniające pod zderzaki
    boxFromTo([xf, HALF_LEN], [BUF_Y - 0.19, Math.min(BUF_Y + 0.19, UF_TOP)], [s * BUF_Z - 0.2, s * BUF_Z + 0.2], P, { r: 0.004, parent: g });
    merged([-0.12, 0.12].map((dz) => boxGeom(0.18, UF_TOP - y0 - 2 * t, 0.01, [(HEAD_X + xf) / 2, (y0 + UF_TOP) / 2, s * BUF_Z + dz])), P, { parent: g });
  }
  // rama otworu haka cięgłowego
  const hy = [BUF_Y - 0.1, BUF_Y + 0.1], hz = 0.08;
  merged([
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[1] + 0.015, 0]),
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, BUF_Y, hz + 0.015]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, BUF_Y, -hz - 0.015]),
  ], P, { parent: g });
  box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, BUF_Y, 0], r: 0.002, parent: g });
  for (const s of [1, -1]) weld([HEAD_X, y0 + 0.01, s * (SOLE_Z - 0.006)], [HEAD_X, UF_TOP - 0.01, s * (SOLE_Z - 0.006)], 0.006, { parent: g });
  weld([xf + 0.002, UF_TOP - 0.004, zr[0] + 0.02], [xf + 0.002, UF_TOP - 0.004, zr[1] - 0.02], 0.004, { parent: g });
  return g;
}

// Belka skrętowa: belka skrzynkowa w poprzek wagonu, nad wózkiem. Początek: oś czopa skrętu.
// Spód płaski w środku (czop, przeciwślizgi) – ta sama wysokość co w Eaos (ten sam wózek Y25).
export function buildBolster() {
  const g = part('belka_skretowa');
  const P = M.paintBody;
  slot(g, 'czop_skretu', { pos: [0, 0.865, 0], explode: [0, -0.35, 0] });
  const zc = 0.95, ze = SOLE_Z - 0.012, yb = 0.95, ye = 1.06, t = 0.012, hw = 0.18;
  const prism = (pts, depth, x0) => {
    const sh = new THREE.Shape();
    sh.moveTo(...pts[0]);
    for (const q of pts.slice(1)) sh.lineTo(...q);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
    geo.rotateY(Math.PI / 2); // kształt w płaszczyźnie ZY, grubość wzdłuż X
    geo.translate(x0, 0, 0);
    return geo;
  };
  // środniki (pełny obrys belki) + pas dolny (płaski środek, skosy) + pas górny
  const outline = [[-ze, UF_TOP], [ze, UF_TOP], [ze, ye], [zc, yb], [-zc, yb], [-ze, ye]];
  merged([
    prism(outline, t, -hw), prism(outline, t, hw - t),
    prism([[-zc, yb], [zc, yb], [zc, yb + t], [-zc, yb + t]], 2 * hw, -hw),
    prism([[zc, yb], [ze, ye], [ze, ye + t], [zc, yb + t]], 2 * hw, -hw),
    prism([[-zc, yb + t], [-ze, ye + t], [-ze, ye], [-zc, yb]], 2 * hw, -hw),
    boxGeom(2 * hw, t, 2 * ze, [0, UF_TOP - t / 2, 0]),
  ].map((q) => (q.index ? q.toNonIndexed() : q)), P, { parent: g });
  // przeciwślizgi nad ślizgami bocznymi wózka
  for (const z of [0.82, -0.82]) {
    box(0.2, 0.13, 0.12, M.paintBody, { pos: [0, 0.88, z], r: 0.008, parent: g });
    box(0.18, 0.012, 0.1, M.steelMachined, { pos: [0, 0.809, z], r: 0.002, parent: g });
    bolts([-0.07, 0.07].map((dx) => ({ pos: [dx, 0.946, z + 0.065], dir: [0, 0, 1] })), 0.016, M.bolt, { parent: g });
  }
  merged([-0.5, 0.5].flatMap((z) => [-1, 1].map((sx) => boxGeom(0.012, UF_TOP - yb - 0.02, 0.08, [sx * 0.192, (yb + UF_TOP) / 2, z]))), P, { parent: g });
  for (const s of [1, -1]) for (const dx of [-0.186, 0.186]) weld([dx, ye, s * (ze - 0.004)], [dx, UF_TOP - 0.01, s * (ze - 0.004)], 0.006, { parent: g });
  return g;
}

// Belka środkowa: dwa ceowniki wzdłuż osi wagonu (wewnątrz – urządzenie cięgłowe)
export function buildCenterSill() {
  const g = part('belka_srodkowa');
  const P = M.paintBody;
  const y0 = 0.96, t = 0.01, fl = 0.08;
  for (const s of [1, -1]) {
    boxFromTo([-HEAD_X, HEAD_X], [y0, UF_TOP], sorted(s * 0.13, s * (0.13 + t)), P, { r: 0.003, parent: g });
    boxFromTo([-HEAD_X, HEAD_X], [y0, y0 + t], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
  }
  const ties = [];
  for (let x = -HEAD_X + 0.9; x < HEAD_X - 0.5; x += 1.5) ties.push(boxGeom(0.08, 0.01, 0.26, [x, y0 - 0.005, 0]));
  merged(ties, P, { parent: g });
  return g;
}

// Poprzecznice: dwuteowniki między belką środkową a ostojnicami; na nich leżą deski podłogi
export function buildCrossBearers() {
  const g = part('poprzecznice');
  const geoms = [];
  const y0 = 1.05;
  for (const x of CROSS_X) for (const s of [1, -1]) {
    const zc = s * (0.14 + SOLE_Z - 0.012) / 2, len = SOLE_Z - 0.012 - 0.14;
    geoms.push(boxGeom(0.008, UF_TOP - y0, len, [x, (y0 + UF_TOP) / 2, zc]));   // środnik
    geoms.push(boxGeom(0.1, 0.01, len, [x, y0 + 0.005, zc]));                   // półka dolna
    geoms.push(boxGeom(0.1, 0.01, len, [x, UF_TOP - 0.005, zc]));               // półka górna (pod deskami)
  }
  // podłużnice pod deskami między poprzecznicami (SZACUNKOWE)
  for (const z of [-0.75, 0.75]) geoms.push(boxGeom(2 * HEAD_X - 0.4, 0.06, 0.06, [0, UF_TOP - 0.03, z]));
  merged(geoms, M.paintBody, { parent: g });
  return g;
}

// ======================= HAMULEC POSTOJOWY =======================
// Eas: hamulec postojowy obsługiwany z ziemi z obu stron wagonu (DB Cargo Eas 066; Srbija Kargo
// Eas-z – koło na ostojnicy obok wózka). Ściana czołowa jest klapą, więc koła nie ma na czole –
// zamiast wspólnego buildera (koło na ścianie czołowej) budujemy tu wersję boczną:
// dwa koła na wspornikach przy ostojnicach, wałek poprzeczny pod ostoją, dźwignia i cięgło
// do dźwigni stałej hamulca. Położenia i wymiary – SZACUNKOWE.
const HB_X = -2.75;   // położenie wzdłuż wagonu (między drzwiami nr 2 a wózkiem nr 2)
const HB_Y = 0.95;    // oś koła
const HB_SHAFT_Y = 0.84; // wałek poprzeczny pod spodem ostojnic

export function buildSideHandBrake(node) {
  const g = part('hamulec_reczny');
  const lay = layout(cfg(node));
  const R = 0.2, zw = SOLE_Z + 0.13, zg = SOLE_Z + 0.06;
  for (const s of [1, -1]) {
    // koło ręczne w płaszczyźnie ściany bocznej (oś w poprzek wagonu)
    mesh(new THREE.TorusGeometry(R, 0.014, 10, 48), M.paintDark, { pos: [HB_X, HB_Y, s * zw], parent: g });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      rod([HB_X, HB_Y, s * zw], [HB_X + Math.cos(a) * R, HB_Y + Math.sin(a) * R, s * zw], 0.01, M.paintDark, { seg: 8, parent: g });
    }
    cylinder(0.035, 0.06, M.paintDark, { axis: 'z', pos: [HB_X, HB_Y, s * zw], parent: g });
    // przekładnia kątowa i wspornik przykręcony do lica ostojnicy
    box(0.12, 0.14, 0.08, M.paintDark, { pos: [HB_X, HB_Y, s * (zg + 0.01)], r: 0.012, parent: g });
    boxFromTo([HB_X - 0.1, HB_X + 0.1], [HB_Y - 0.03, HB_Y + 0.15], sorted(s * SOLE_Z, s * (SOLE_Z + 0.012)), M.paintDark, { r: 0.003, parent: g });
    bolts([-0.07, 0.07].map((dx) => ({ pos: [HB_X + dx, HB_Y + 0.1, s * (SOLE_Z + 0.012)], dir: [0, 0, s] })), 0.016, M.bolt, { parent: g });
    // wałek pionowy z przekładni w dół do wałka poprzecznego
    rod([HB_X, HB_Y - 0.07, s * zg], [HB_X, HB_SHAFT_Y, s * zg], 0.018, M.steelRaw, { seg: 12, parent: g });
    box(0.07, 0.07, 0.07, M.paintDark, { pos: [HB_X, HB_SHAFT_Y, s * zg], r: 0.01, parent: g });
  }
  // wałek poprzeczny pod ostoją (łączy oba koła)
  rod([HB_X, HB_SHAFT_Y, -zg], [HB_X, HB_SHAFT_Y, zg], 0.02, M.steelRaw, { seg: 12, parent: g });
  // dźwignia na wałku i cięgło do dźwigni stałej hamulca
  const zl = lay.hb.leverZ;
  const p0 = [HB_X + 0.04, HB_SHAFT_Y - 0.12, zl];
  box(0.05, 0.16, 0.025, M.paintDark, { pos: [HB_X + 0.02, HB_SHAFT_Y - 0.06, zl], rot: [0, 0, -0.3], r: 0.005, parent: g });
  rod(p0, [lay.lever2X, lay.leverY, zl], 0.013, M.steelRaw, { seg: 10, parent: g });
  mesh(new THREE.SphereGeometry(0.02, 10, 8), M.steelRaw, { pos: p0, parent: g });
  return g;
}

// Wszystkie buildery, których potrzebuje Eas (wagon + wspólne podzespoły)
export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...markingBuilders,
  ...bodyBuilders,
  hamulec_reczny: buildSideHandBrake, // wersja z kołami po bokach (zamiast koła na ścianie czołowej)
  eas: buildEas,
  pudlo_eas: buildBody,
  podloga_eas: buildFloor,
  sciana_boczna_eas: buildSideWall,
  drzwi_eas: buildDoors,
  skrzydlo_drzwi_eas: buildDoorLeaf,
  pas_gorny_eas: buildTopChord,
  ostoja_eas: buildUnderframe,
  ostojnica_eas: buildSoleBar,
  belka_czolowa_eas: buildHeadstock,
  belka_skretowa_eas: buildBolster,
  belka_srodkowa_eas: buildCenterSill,
  poprzecznice_eas: buildCrossBearers,
};
