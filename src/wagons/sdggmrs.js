// Wagon Sdggmrs (T3000 / T3000e): sześcioosiowy wagon przegubowy kieszeniowy do naczep (oraz kontenerów
// i nadwozi wymiennych): dwa człony na trzech wózkach Y25, środkowy wózek pod przegubem.
// Ten plik buduje ostoje członów (bryły ostojnic, belki czołowej i skrętowej – wspólny moduł
// src/components/ostoja/pocketFrame.js), belkę przegubową, końcowe odcinki belki środkowej, poprzecznice,
// konsole zaczepów kontenerowych, elementy zgniatane, pomost i drabinkę przegubu oraz rozmieszcza
// wspólne podzespoły (kieszeń i podpora siodłowa, wózki, przegub, hamulec, cięgła i zderzaki, oznakowanie).
// Układ wagonu: x wzdłuż (0 = oś przegubu, czop wózka środkowego), y w górę (0 = główka szyny), z w poprzek.
// Układ członu: x = 0 w środku członu, koniec +x = czoło ze zderzakami, −x = przegub (człon 2 obrócony).
//
// Wymiary ze źródeł (pole "zrodla" w data/sdggmrs.json):
//   DB Cargo (Sdggmrs(s) 738): długość ładunkowa 2 × 16 185 mm, wysokość ładunkowa 1 155 mm, poziom kół
//   naczepy 270 mm, wysokości podpory 880 / 980 / 1 130 mm, masa własna 34 800 kg, 120 km/h.
//   VTG (karta T3000, wg indeksu wyszukiwarki): długość ze zderzakami 34 200 mm, rozstaw czopów
//   2 × 14 200 mm, wózki Y25 (skrajne obniżone Y25 Ls(s)i1, koła 920 mm), kieszeń 2 700 mm,
//   długość użytkowa kieszeni 10 490 mm. Wikipedia (de): szerokość kieszeni 2 700 mm, 34 200 mm.
//   ISO 668 / ISO 1161 (wymiary kontenerów): rozstaw naroży w poprzek 2 259 mm; rozstawy otworów
//   naroży 20' 5 853 mm, 30' 8 919 mm, 40' 11 985 mm, 2 × 20' w jednej linii z 40' (drugi rząd
//   11 985 − 5 853 = 6 132 mm), 45' – SZACUNKOWE 13 511 mm (13 716 − 205).
// Pozostałe (położenie kieszeni i podpory wzdłuż członu, przekroje ostoi, belki, konsole zaczepów,
// rozmieszczenie osprzętu hamulca, pomost i drabinka przegubu) – SZACUNKOWE.
import { M, part, slot, box, boxFromTo, merged, boxGeom, weld } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, pocketFrameBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { articulationBuilders } from '../components/przegub/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

// ---------- Wymiary ze źródeł ----------
export const PIVOT_X = 14.2;       // czop wózka skrajnego od osi przegubu (VTG: 2 × 14 200 mm)
export const END_X = 16.48;        // lico belki czołowej (34 200 / 2 − 0,62 m zderzaka)
const SPIG_Y = 1.155;              // płyta oporowa zaczepu = wysokość ładunkowa (DB Cargo: 1 155 mm)
const SPIG_Z = 2.259 / 2;          // połowa rozstawu naroży kontenera (ISO 1161)
const POCKET_L = 10.49 / 2;        // pół długości użytkowej kieszeni (VTG)

// ---------- Wymiary SZACUNKOWE ----------
const BUF_Y = 1.06;                // oś zderzaków
const GAP = 0.355;                 // pół przerwy między członami – jak Sggmrss
export const HALF_LEN = (END_X - GAP) / 2;      // pół długości ostoi członu
export const U = GAP + HALF_LEN;                 // środek członu od osi przegubu
export const PIVOT_OUT = PIVOT_X - U;            // czop wózka skrajnego od środka członu
const UF_TOP = 1.135;              // góra ostoi (płyty zaczepów 20 mm wyżej – wysokość ładunkowa 1 155 mm)
const SOLE_Z = 1.55;               // zewnętrzna ściana ostojnicy (kieszeń 2,7 m + dwie ostojnice po 0,2 m)
const SOLE_W = 0.2;                // szerokość skrzynki ostojnicy
const SOLE_IN = SOLE_Z - SOLE_W;   // wewnętrzna ściana ostojnicy
const Y_END = 0.95;                // spód ostojnicy nad wózkami (jak górna krawędź ramy wózka)
const MOUNT_Y = 0.98;              // spód poprzecznic końcowych (tu wiszą elementy hamulca)
const HEAD_X = HALF_LEN - 0.2;     // wewnętrzna ściana belki końcowej
export const POCKET_C = 7.1 - U;   // środek kieszeni w członie (kieszeń między wózkami)
export const TRESTLE_X = PIVOT_OUT - 0.5; // podpora siodłowa przy wózku skrajnym – położenie do sprawdzenia
const ART_BOTTOM = 0.99;           // spód belki przegubowej (pod nią przechodzi przewód główny)
export const ART_Y = 1.04;         // środek łożyska przegubu (czop części żeńskiej w gnieździe wózka)
const TRESTLE_Y = 1.0;             // wierzch poprzecznicy pod podporą (param podpora.y_mocowania)

// Obniżenia pasa górnego ostojnic (chwyty dźwigu) – między rzędami zaczepów
const CHWYTY = [-1.2, 3.6];

// ---------- Zaczepy kontenerowe ----------
// Rzędy zaczepów licząc od rzędu przy czole: 20' (5 853), drugi 20' w układzie 2 × 20' (6 132),
// 30' (8 919), 40' (11 985), 45' (13 511); pierwszy rząd przy czole i rząd 45' są stałe, reszta składana.
const SPAN_45 = 13.511;
const ROW_D = [0, 5.853, 6.132, 8.919, 11.985, SPAN_45];
const ROW_START = HALF_LEN - (2 * HALF_LEN - SPAN_45) / 2;
export const ZACZEPY_X = ROW_D.map((d) => ROW_START - d);
const isFixed = (x) => Math.abs(x) > ROW_START - 0.2;
const BRACKET_H = 0.12;            // param wysokosc_wspornika zaczepów (w data/sdggmrs.json)
const CONSOLE_Z = [1.0, SOLE_IN];  // konsola zaczepu: od wspornika do wewnętrznej ściany ostojnicy

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);

// ======================= WAGON =======================

export function buildSdggmrs() {
  const g = part('sdggmrs');
  slot(g, 'czlon_1', { pos: [U, 0, 0], explode: [1.6, 1.0, 0] });
  slot(g, 'czlon_2', { pos: [-U, 0, 0], rot: [0, Math.PI, 0], explode: [-1.6, 1.0, 0] });
  slot(g, 'przegub', { pos: [0, ART_Y, 0], explode: [0, 1.6, 0] });
  slot(g, 'pomost_przegubu', { explode: [0, 1.2, 0] });
  slot(g, 'drabinka_przegubu', { explode: [0, 0.4, -0.8] });
  // wózki skrajne obrócone tak, żeby dźwignia hamulca wózka wskazywała koniec członu z osprzętem hamulca
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [2.2, 0, 0] });
  slot(g, 'wozek_2', { pos: [0, 0, 0], rot: [0, Math.PI, 0], explode: [0, 0, 2.2] });
  slot(g, 'wozek_3', { pos: [-PIVOT_X, 0, 0], explode: [-2.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [END_X, BUF_Y, 0], explode: [3.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-END_X, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-3.2, 0, 0] });
  // oznakowanie całego wagonu (jeden numer EVN) – położenia w układzie wagonu w data/sdggmrs.json
  slot(g, 'oznakowanie', {});
  return g;
}

// Człon: ostoja, kieszeń na koła naczepy, podpora siodłowa, zaczepy kontenerowe i hamulec zespolony
export function buildMember() {
  const g = part('czlon');
  slot(g, 'ostoja', { explode: [0, 0.4, 0] });
  slot(g, 'kieszen', { pos: [POCKET_C, 0, 0], explode: [0, -0.6, 0] });
  slot(g, 'podpora', { pos: [TRESTLE_X, 0, 0], explode: [0, 0.8, 0] });
  slot(g, 'zaczepy', { explode: [0, 1.4, 0] });
  slot(g, 'hamulec', { explode: [0, -0.5, 0] });
  return g;
}

// ======================= OSTOJA CZŁONU =======================
const CORNERS = { 1: [1, 1], 2: [1, -1] }; // narożniki przy czole: nr → [sx, sz]

export function buildUnderframe() {
  const g = part('ostoja');
  slot(g, 'ostojnica_1', { explode: [0, 0, 0.7] });
  slot(g, 'ostojnica_2', { explode: [0, 0, -0.7] }); // strona −z: param.strona −1 (lustro, bez obrotu)
  slot(g, 'belka_czolowa', { explode: [0.8, 0, 0] });
  slot(g, 'belka_przegubowa', { explode: [-0.8, 0, 0] });
  slot(g, 'belka_skretowa', { pos: [PIVOT_OUT, 0, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_srodkowa', { explode: [0, -0.3, 0] });
  slot(g, 'poprzecznice', { explode: [0, 0.35, 0] });
  slot(g, 'konsole_zaczepow', { explode: [0, 0.6, 0] });
  slot(g, 'elementy_zgniatane', { explode: [0.5, 0.5, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Belka przegubowa (koniec −x): skrzynka płytsza od dołu (pod nią przechodzi przewód główny), między
// ostojnicami; na licu nakładka pod ramię przegubu (płyta czołowa części męskiej / żeńskiej)
export function buildArticulationBeam() {
  const g = part('belka_przegubowa');
  const P = M.paintBody, t = 0.012, y0 = ART_BOTTOM, zb = SOLE_IN - 0.001;
  const xf = -HALF_LEN, xh = -HEAD_X;
  boxFromTo([xf, xf + t], [y0, UF_TOP], [-zb, zb], P, { r: 0.004, parent: g });            // blacha czołowa
  boxFromTo([xf + t, xh], [UF_TOP - t, UF_TOP], [-zb, zb], P, { r: 0.004, parent: g });      // półka górna
  boxFromTo([xf + t, xh], [y0, y0 + t], [-zb, zb], P, { r: 0.004, parent: g });              // półka dolna
  boxFromTo([xh, xh + t], [y0, UF_TOP], [-zb, zb], P, { r: 0.004, parent: g });              // ścianka wewnętrzna
  // żebra w skrzynce
  merged([-0.6, -0.3, 0.3, 0.6].map((z) => boxGeom(HALF_LEN - HEAD_X - t, UF_TOP - y0 - 2 * t, 0.01, [(xf + t + xh) / 2, (y0 + UF_TOP) / 2, z])), P, { parent: g });
  // nakładka pod ramię przegubu na licu (wewnątrz skrzynki, za blachą czołową)
  box(0.016, UF_TOP - y0 - 2 * t, 0.5, P, { pos: [xf + t + 0.008, (y0 + UF_TOP) / 2, 0], r: 0.004, parent: g });
  for (const s of [1, -1]) {
    weld([xf + 0.004, y0 + 0.01, s * 0.25], [xf + 0.004, UF_TOP - 0.01, s * 0.25], 0.006, { parent: g });
    weld([xh, y0 + 0.01, s * (zb - 0.006)], [xh, UF_TOP - 0.01, s * (zb - 0.006)], 0.006, { parent: g });
  }
  return g;
}

// Belka środkowa: dwa ceowniki wzdłuż osi, tylko w strefach końcowych (przy czole – urządzenie
// cięgłowe z haczykiem; przy przegubie – ramię przegubu). Między nimi leży kieszeń.
export function buildCenterSill() {
  const g = part('belka_srodkowa');
  const P = M.paintBody;
  const y0 = MOUNT_Y, y1 = UF_TOP, t = 0.01, fl = 0.08;
  const segs = [[PIVOT_OUT + 0.4, HEAD_X], [-HEAD_X, -(PIVOT_OUT + 1.45)]]; // x od–do w członie
  for (const [a, b] of segs) {
    for (const s of [1, -1]) {
      boxFromTo([a, b], [y0, y1], sorted(s * 0.13, s * (0.13 + t)), P, { r: 0.003, parent: g });
      boxFromTo([a, b], [y0, y0 + t], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
      boxFromTo([a, b], [y1 - t, y1], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
    }
    const ties = [];
    for (let x = a + 0.4; x < b - 0.3; x += 0.9) ties.push(boxGeom(0.08, 0.01, 0.26, [x, y0 - 0.005, 0]));
    if (ties.length) merged(ties, P, { parent: g });
  }
  return g;
}

// Poprzecznice końcowe: dwuteowniki między belką środkową a ostojnicami; do ich półek dolnych
// mocowane są wsporniki osprzętu hamulca. Pod podporą siodłową – płaska poprzecznica (stoi na niej kozioł).
const CROSS_X = [7.45, 6.45, 4.8, -7.5];
const TRESTLE_BEAM = [TRESTLE_X - 0.22, TRESTLE_X + 0.22];
export function buildCrossBearers() {
  const g = part('poprzecznice');
  const geoms = [];
  const z0 = 0.21, z1 = SOLE_IN - 0.001;
  for (const x of CROSS_X) for (const s of [1, -1]) {
    const zc = s * (z0 + z1) / 2, len = z1 - z0;
    geoms.push(boxGeom(0.008, UF_TOP - MOUNT_Y - 0.024, len, [x, (UF_TOP + MOUNT_Y) / 2, zc]));
    geoms.push(boxGeom(0.1, 0.012, len, [x, UF_TOP - 0.006, zc], 0.003));
    geoms.push(boxGeom(0.24, 0.012, len, [x, MOUNT_Y + 0.006, zc], 0.003));
  }
  merged(geoms, M.paintBody, { parent: g });
  // poprzecznica pod podporą: blacha na całą szerokość między ostojnicami z przepustem na kieszeń nie ma –
  // jest płytka (spód 0,95, wierzch = poziom mocowania podpory)
  boxFromTo(TRESTLE_BEAM, [Y_END, TRESTLE_Y], [-(SOLE_IN - 0.001), SOLE_IN - 0.001], M.paintBody, { r: 0.004, parent: g });
  return g;
}

// Konsole zaczepów kontenerowych: wsporniki wychodzące do wewnątrz z ostojnic, na nich stoją
// wsporniki zaczepów (naroża kontenerów są wewnątrz rozstawu ostojnic). Dla każdego rzędu dwie konsole.
export function buildSpigotConsoles() {
  const g = part('konsole_zaczepow');
  const geoms = [], fl = [];
  const [za, zb] = CONSOLE_Z;
  for (const x of ZACZEPY_X) {
    const yt = SPIG_Y - (isFixed(x) ? 0.02 : 0.06) - BRACKET_H; // spód wspornika zaczepu = góra konsoli
    const yb = yt - (isFixed(x) ? 0.05 : 0.08); // przy wózku płytsza – wózek sięga do y = 0,95
    for (const s of [1, -1]) {
      const zc = s * (za + zb) / 2, len = zb - za;
      geoms.push(boxGeom(0.2, 0.012, len, [x, yt - 0.006, zc], 0.003));         // pas górny
      geoms.push(boxGeom(0.2, 0.012, len, [x, yb + 0.006, zc], 0.003));         // pas dolny
      geoms.push(boxGeom(0.008, yt - yb - 0.024, len, [x, (yt + yb) / 2, zc])); // środnik
      fl.push(boxGeom(0.2, yt - yb, 0.012, [x, (yt + yb) / 2, s * (za + 0.006)], 0.003)); // czoło
    }
  }
  merged([...geoms, ...fl], M.paintBody, { parent: g });
  for (const x of ZACZEPY_X) for (const s of [1, -1]) {
    const yt = SPIG_Y - (isFixed(x) ? 0.02 : 0.06) - BRACKET_H, yb = yt - (isFixed(x) ? 0.05 : 0.08);
    for (const dx of [-0.1, 0.1]) weld([x + dx, yb, s * (SOLE_IN - 0.002)], [x + dx, yt, s * (SOLE_IN - 0.002)], 0.005, { parent: g });
  }
  return g;
}

// Elementy zgniatane na czołach (T3000e): dwie skrzynki odkształcalne za belką czołową
export function buildCrushTubes() {
  const g = part('elementy_zgniatane');
  const P = M.paintDark;
  for (const s of [1, -1]) {
    const x0 = 7.6, x1 = HEAD_X - 0.002;
    boxFromTo([x0, x1], [1.0, 1.12], sorted(s * 0.5, s * 0.62), P, { r: 0.004, parent: g });
    // fałdy (inicjatory zgniotu) na ściankach
    const ribs = [];
    for (let x = x0 + 0.08; x < x1 - 0.05; x += 0.09) ribs.push(boxGeom(0.008, 0.124, 0.124, [x, 1.06, s * 0.56]));
    merged(ribs, M.paintDarkRound, { parent: g });
    boxFromTo([x1 - 0.004, x1], [0.99, 1.13], sorted(s * 0.46, s * 0.66), M.steelRaw, { r: 0.003, parent: g });
  }
  return g;
}

// ======================= PRZEGUB: POMOST I DRABINKA =======================

// Pomost (krata) nad przerwą między członami: dwie kraty po bokach ramienia przegubu
export function buildArticulationWalkway() {
  const g = part('pomost_przegubu');
  const y = UF_TOP + 0.012, h = 0.02;
  const frame = [], bars = [];
  for (const s of [1, -1]) {
    const z0 = 0.3, z1 = 1.0, zc = s * (z0 + z1) / 2;
    frame.push(boxGeom(2 * (GAP + 0.07), h, 0.025, [0, y, s * z0], 0.003));
    frame.push(boxGeom(2 * (GAP + 0.07), h, 0.025, [0, y, s * z1], 0.003));
    for (const x of [-(GAP + 0.07) + 0.01, GAP + 0.07 - 0.01]) frame.push(boxGeom(0.02, h, z1 - z0, [x, y, zc], 0.003));
    for (let x = -GAP; x <= GAP + 0.001; x += 0.06) bars.push(boxGeom(0.012, h - 0.004, z1 - z0 - 0.04, [x, y, zc]));
  }
  merged(frame, M.paintDark, { parent: g });
  merged(bars, M.steelRaw, { parent: g });
  return g;
}

// Drabinka przy przegubie: dwa pionowe boki i szczeble na zewnętrznej ścianie ostojnicy członu 1 (strona −z)
export function buildArticulationLadder() {
  const g = part('drabinka_przegubu');
  const P = M.paintDark, zl = -(SOLE_Z + 0.1);
  const xs = [GAP + 0.14, GAP + 0.46], y0 = 0.5, y1 = 1.3;
  const geoms = [];
  for (const x of xs) geoms.push(boxGeom(0.03, y1 - y0, 0.012, [x, (y0 + y1) / 2, zl], 0.003));
  merged(geoms, P, { parent: g });
  const rungs = [];
  for (let y = y0 + 0.08; y < y1 - 0.05; y += 0.25) rungs.push(boxGeom(xs[1] - xs[0], 0.025, 0.025, [(xs[0] + xs[1]) / 2, y, zl], 0.004));
  merged(rungs, M.steelRaw, { parent: g });
  // wsporniki do ostojnicy (dwa, pod półką dolną i przy pasie górnym)
  const brk = [];
  for (const x of xs) for (const y of [1.0, 1.12]) brk.push(boxGeom(0.03, 0.025, 0.1, [x, y, -(SOLE_Z + 0.05)], 0.003));
  merged(brk, P, { parent: g });
  return g;
}

// ======================= ZACZEPY KONTENEROWE =======================

// Gniazda dla wspólnych zaczepów (components/ladunek.json). Numeracja w członie: od czoła (koniec 1)
// do przegubu (koniec 2), nieparzyste – strona 1 (+z), parzyste – strona 2 (−z).
export function buildSpigots() {
  const g = part('zaczepy');
  ZACZEPY_X.forEach((x, i) => {
    slot(g, `zaczep_${2 * i + 1}`, { pos: [x, SPIG_Y, SPIG_Z], explode: [0, 0.3, 0.35] });
    slot(g, `zaczep_${2 * i + 2}`, { pos: [x, SPIG_Y, -SPIG_Z], rot: [0, Math.PI, 0], explode: [0, 0.3, -0.35] });
  });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...articulationBuilders,
  ...markingBuilders,
  // bryły ostojnic, belki czołowej i skrętowej – wspólny moduł wagonów kieszeniowych
  ...pocketFrameBuilders({
    x0: -HALF_LEN, x1: HEAD_X, kieszen: [POCKET_C - POCKET_L - 0.4, POCKET_C + POCKET_L + 0.4],
    half: HALF_LEN, pivot: PIVOT_OUT, SOLE_Z, szer: SOLE_W, y_gora: UF_TOP, y_konce: Y_END,
    UF_TOP, BUF_Y, chwyty: CHWYTY,
  }, 'sdggmrs'),
  sdggmrs: buildSdggmrs,
  czlon_sdggmrs: buildMember,
  ostoja_sdggmrs: buildUnderframe,
  belka_przegubowa_sdggmrs: buildArticulationBeam,
  belka_srodkowa_sdggmrs: buildCenterSill,
  poprzecznice_sdggmrs: buildCrossBearers,
  konsole_zaczepow_sdggmrs: buildSpigotConsoles,
  elementy_zgniatane_sdggmrs: buildCrushTubes,
  pomost_przegubu_sdggmrs: buildArticulationWalkway,
  drabinka_przegubu_sdggmrs: buildArticulationLadder,
  zaczepy_sdggmrs: buildSpigots,
};
