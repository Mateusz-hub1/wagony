// Wagon Habbiins (czteroosiowy wagon kryty ze ścianami przesuwnymi) – pudło (podłoga, ściany
// czołowe, słupy środkowe, dach, prowadnice przegród), ostoja i rozmieszczenie wspólnych
// podzespołów (wózki Y25, cięgła i zderzaki, hamulec zespolony, ściany przesuwne i przegrody
// z modułu src/components/oslony).
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (pole "zrodla" w data/habbiins.json):
//   Wascosa (Habbiillnss): długość ze zderzakami 23 264 mm, rozstaw czopów 17 724 mm.
//   Rail Cargo (Habbiins I): długość ładunkowa 22,00 m, szerokość ładunkowa 2,84 m, wysokość
//   ładunkowa 2,80 m, podłoga 1,20 m nad szyną, wysokość 4,265 m, 4 ściany przesuwne.
//   Transwaggon (Habbiins HB15, rysunek przekroju): skrajnia G1, szerokość nad ścianami 2 920 mm,
//   szerokość ładunkowa 2 840 mm do 2 042 mm nad podłogą, wyżej zwężająca się (1 838 mm na wysokości
//   2 749 mm) – górna część ścian przesuwnych jest zagięta do dachu.
//   DB Cargo (Habbiins 344): ściany dwuczęściowe z aluminium, prowadzone górą, na rolkach dołem;
//   pudło: dwie ściany czołowe, dach i dwa słupy środkowe; ostoja: ostojnice, belki czołowe i cztery
//   zamknięte skrzynie; podłoga: blacha żeberkowa przy czołach, sklejka 35 mm poza nimi, uchwyty
//   mocujące co 1 200 mm od ok. 500 mm od ścian czołowych; 6–8 przegród; bez hamulca postojowego.
// Pozostałe wymiary (profile, grubości blach, kształt dachu, położenie prowadnic) – SZACUNKOWE.
//
// Bryły ostoi (ostojnica, belka czołowa, belka skrętowa) – wspólny moduł
// src/components/ostoja/hopperFrame.js; belka środkowa i skrzynie – własne (podłoga leży niżej
// niż w wagonach lejowych).
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylGeom, rodGeom, weld, plateGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, hopperFrameBuilders } from '../components/ostoja/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 8.862;   // pół rozstawu czopów skrętu (17 724 / 2)
export const HALF_LEN = 11.012; // lico belki czołowej (23 264 / 2 − 0,62 m zderzaka)
export const BUF_Y = 1.06;      // oś zderzaków – SZACUNKOWE
const BUF_Z = 0.875;            // pół rozstawu osi zderzaków (1750 / 2, UIC 528)
export const FLOOR_Y = 1.2;     // góra podłogi nad główką szyny (Rail Cargo: 1,20 m)
const PLY_T = 0.035;            // grubość sklejki podłogi (DB Cargo: 35 mm)
const UF_TOP = FLOOR_Y - PLY_T; // góra ostoi
const UF_BOT = 0.92;            // spód ostojnic – SZACUNKOWE
const SOLE_Z = 1.3;             // zewnętrzna ściana ostojnicy – SZACUNKOWE (podłoga wystaje poza nią)
const IN_X = 10.99;             // lico wewnętrzne ścian czołowych (długość ładunkowa ok. 22,0 m)
const OUT_Z = 1.46;             // pół szerokości nad ścianami (Transwaggon HB15: 2 920 mm)
const WALL_Z = 1.435;           // wewnętrzna powierzchnia zamkniętych ścian przesuwnych (poszycie + przetłoczenia + zamek do 1,46)
const FLOOR_Z = 1.36;           // krawędź sklejki (dalej próg – półka prowadnicy ścian)
const WALL_Y0 = 1.3;            // spód ścian przesuwnych
// Przekrój pudła (z, y) po stronie +z – zewnętrzny obrys z rysunku Transwaggon HB15 (część pionowa
// do ok. 2,0 m nad podłogą, dalej dwa załamania do dachu); punkty pośrednie odczytane z rysunku – SZACUNKOWE
const SECTION = [[OUT_Z, FLOOR_Y], [OUT_Z, 3.2], [1.225, 3.63], [0.95, 3.96]];
// Dach stały: wąski pas nad środkiem (zewnętrzny obrys od okapu do grzbietu, wysokość 4,265 m – Rail Cargo)
const ROOF_OUT = [[0.945, 3.962], [0.42, 4.225], [0.38, 4.265], [0, 4.265]];
const ROOF_T = 0.004;
const ROOF_Z = ROOF_OUT[0][0];  // okap dachu
const ROOF_TOP = 4.265;         // wysokość nad szyną (Rail Cargo: 4,265 m)
const CROSS_X = [-6.2, -3.6, 3.6, 6.2]; // cztery skrzynie – położenia SZACUNKOWE
const RAIL_Z = 0.4;             // prowadnice przegród (rolki górne przegród) od osi – SZACUNKOWE
const RAIL_Y = FLOOR_Y + 2.74;  // oś rolek górnych przegród (góra przegrody 2,72 m nad podłogą)
export const HEAD_X = HALF_LEN - 0.2;

// Zewnętrzna i dolna powierzchnia dachu w punkcie z (|z| ≤ okap)
function roofOut(z) {
  const a = Math.abs(z);
  for (let i = 0; i < ROOF_OUT.length - 1; i++) {
    const [[z0, y0], [z1, y1]] = [ROOF_OUT[i], ROOF_OUT[i + 1]];
    if (a <= z0 && a >= z1) return y0 + ((y1 - y0) * (z0 - a)) / (z0 - z1);
  }
  return a > ROOF_Z ? ROOF_OUT[0][1] : ROOF_TOP;
}
const roofY = (z) => roofOut(z) - ROOF_T;
// Górna krawędź przekroju wnętrza pudła w punkcie z (ściana albo dach)
function sectionTop(z) {
  const a = Math.abs(z);
  if (a <= ROOF_Z) return roofY(a);
  for (let i = SECTION.length - 1; i > 0; i--) {
    const [[z0, y0], [z1, y1]] = [SECTION[i - 1], SECTION[i]];
    if (a <= z0 && a >= z1) return y1 + ((y0 - y1) * (a - z1)) / (z0 - z1);
  }
  return SECTION[1][1];
}
// Linia wewnętrznej powierzchni zamkniętych ścian przesuwnych (od podłogi do góry ściany) – jak
// param.sciana_przesuwna.profil w data/habbiins.json
const WALL_PATH = [[WALL_Z, FLOOR_Y], [WALL_Z, 3.19], [1.205, 3.615], [0.91, 3.94]];
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
// Blacha o obrysie w płaszczyźnie (z, y), wyciągnięta wzdłuż x od x0 do x1
const alongX = (u, v, w) => [w, v, u];

// ======================= WAGON =======================

export function buildHabbiins() {
  const g = part('habbiins');
  slot(g, 'pudlo', { explode: [0, 1.2, 0] });
  slot(g, 'ostoja', { explode: [0, 0.2, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  slot(g, 'hamulec', { explode: [0, -0.15, 0] });
  // prowadnice ścian: szyna jezdna dolna i prowadnica górna każdej strony
  slot(g, 'prowadnice_1', { explode: [0, 0, 0.9] });
  slot(g, 'prowadnice_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.9] });
  // cztery ściany przesuwne (po dwie na stronę); każda zamyka się do słupa środkowego
  const cx = 5.55;
  slot(g, 'sciana_przesuwna_1_1', { pos: [cx, WALL_Y0, WALL_Z], explode: [0, 0, 1.4], openMove: [0, 0, 0] });
  slot(g, 'sciana_przesuwna_1_2', { pos: [-cx, WALL_Y0, WALL_Z], explode: [0, 0, 1.4], openMove: [0, 0, 0] });
  slot(g, 'sciana_przesuwna_2_1', { pos: [cx, WALL_Y0, -WALL_Z], rot: [0, Math.PI, 0], explode: [0, 0, -1.4], openMove: [0, 0, 0] });
  slot(g, 'sciana_przesuwna_2_2', { pos: [-cx, WALL_Y0, -WALL_Z], rot: [0, Math.PI, 0], explode: [0, 0, -1.4], openMove: [0, 0, 0] });
  // sześć przegród ładunkowych zaparkowanych przy ścianach czołowych; „Otwórz” rozsuwa je w głąb
  // wagonu (przesuw w danych, niezależnie dla każdej – kolejność się nie zmienia)
  const parked = [-10.3, -10.0, -9.7, 9.7, 10.0, 10.3];
  const shift = [3.3, 6.0, 8.7, -8.7, -6.0, -3.3];
  parked.forEach((x, i) => slot(g, `przegroda_${i + 1}`, { pos: [x, FLOOR_Y, 0], explode: [0, 0.5 + 0.1 * (i % 3), 0], openMove: [shift[i], 0, 0] }));
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= PUDŁO =======================

export function buildBody() {
  const g = part('pudlo');
  slot(g, 'podloga', { explode: [0, 0.3, 0] });
  slot(g, 'sciana_czolowa_1', { explode: [0.9, 0.2, 0] });
  slot(g, 'sciana_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.9, 0.2, 0] });
  slot(g, 'slup_srodkowy_1', { explode: [0, 0, 0.6] });
  slot(g, 'slup_srodkowy_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.6] });
  slot(g, 'dach', { explode: [0, 1.0, 0] });
  slot(g, 'prowadnica_przegrod', { explode: [0, 0.6, 0] });
  return g;
}

// Podłoga: sklejka 35 mm na ostoi, przy czołach blacha żeberkowa, w sklejce zagłębione uchwyty
// mocujące (co 1 200 mm, pierwszy ok. 500 mm od ściany czołowej, dwa rzędy).
export function buildFloor() {
  const g = part('podloga');
  const x0 = -IN_X, x1 = IN_X, zw = FLOOR_Z;
  // płyty sklejki co ok. 2,5 m (szczeliny widoczne)
  const plies = [], n = 9, pitch = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    plies.push(boxGeom(pitch - 0.01, PLY_T, 2 * zw, [x0 + pitch * (i + 0.5), UF_TOP + PLY_T / 2, 0], 0.003));
  }
  merged(plies, M.wood, { parent: g });
  // blacha żeberkowa przy obu ścianach czołowych (SZACUNKOWO 1,5 m długości) – wierzch o 5 mm wyżej
  const ribs = [], plates = [];
  for (const s of [1, -1]) {
    const xa = s * (IN_X - 0.75);
    plates.push(boxGeom(1.5, 0.005, 2 * zw, [xa, FLOOR_Y + 0.0025, 0], 0.001));
    for (let x = xa - 0.7; x <= xa + 0.71; x += 0.09) for (let z = -zw + 0.12; z < zw - 0.1; z += 0.2) ribs.push(boxGeom(0.04, 0.003, 0.008, [x, FLOOR_Y + 0.0065, z]));
  }
  merged(plates, M.steelRaw, { parent: g });
  merged(ribs, M.steelRaw, { parent: g });
  // uchwyty mocujące w podłodze: płytka z pierścieniem, rząd po obu stronach osi
  const rings = [], caps = [];
  for (let x = -(IN_X - 0.5); x <= IN_X - 0.5 + 1e-6; x += 1.2) {
    for (const z of [-1.2, 1.2]) {
      caps.push(cylGeom(0.05, 0.006, { seg: 16 }).translate(x, FLOOR_Y + 0.0035, z));
      rings.push(rodGeom([x - 0.025, FLOOR_Y + 0.012, z], [x + 0.025, FLOOR_Y + 0.012, z], 0.007, 8));
    }
  }
  merged(caps, M.steelMachined, { parent: g });
  merged(rings, M.steelRaw, { parent: g });
  return g;
}

// Ściana czołowa (koniec +x; druga obrócona o 180°): blacha od podłogi do dachu, użebrowana
// profilami kapeluszowymi od zewnątrz.
export function buildEndWall() {
  const g = part('sciana_czolowa');
  const P = M.paintBody;
  const N = 24;
  // obrys: przekrój pudła (zewnętrzny) i spód dachu
  const pts = SECTION.map(([z, y]) => [z, y]);
  for (let i = 1; i <= N; i++) { const z = ROOF_Z - (2 * ROOF_Z * i) / N; pts.push([z, roofY(z)]); }
  for (const [z, y] of SECTION.slice().reverse()) pts.push([-z, y]);
  mesh(plateGeom(pts, IN_X, IN_X + 0.012, alongX), P, { parent: g });
  // użebrowanie zewnętrzne: pionowe profile i dwa pasy poziome
  const ribs = [];
  for (const z of [-1.1, -0.55, 0, 0.55, 1.1]) ribs.push(boxGeom(0.018, sectionTop(z) - 0.06 - (FLOOR_Y + 0.1), 0.08, [IN_X + 0.021, (sectionTop(z) - 0.06 + FLOOR_Y + 0.1) / 2, z], 0.004));
  for (const y of [2.0, 3.2]) ribs.push(boxGeom(0.018, 0.08, 2 * (OUT_Z - 0.08), [IN_X + 0.021, y, 0], 0.004));
  merged(ribs, P, { parent: g });
  weld([IN_X + 0.014, FLOOR_Y + 0.02, -OUT_Z + 0.02], [IN_X + 0.014, FLOOR_Y + 0.02, OUT_Z - 0.02], 0.005, { parent: g });
  return g;
}

// Słup środkowy (strona +z; drugi obrócony o 180°): profil zamknięty od podłogi do dachu,
// do niego zamykają się obie ściany przesuwne strony.
export function buildCenterPost() {
  const g = part('slup_srodkowy');
  const P = M.paintBody;
  // profil zamknięty wzdłuż przekroju ściany (pionowo, dalej zagięty do dachu), 9 cm do środka
  mesh(plateGeom(bandIn(WALL_PATH, 0.09), -0.1, 0.1, alongX), P, { parent: g });
  // nakładki pod zaczepy zamknięć ścian (dolna i górna, na części pionowej)
  merged([FLOOR_Y + 0.12, 3.0].map((y) => boxGeom(0.14, 0.1, 0.02, [0, y, WALL_Z + 0.01], 0.004)), M.paintDark, { parent: g });
  weld([-0.1, FLOOR_Y + 0.02, WALL_Z - 0.09], [0.1, FLOOR_Y + 0.02, WALL_Z - 0.09], 0.005, { parent: g });
  return g;
}
// Pas wzdłuż linii (z, y) od linii do środka wagonu o grubość t – obrys do plateGeom
function bandIn(path, t) {
  const a = [], b = [];
  path.forEach((p, i) => {
    const q0 = path[Math.max(0, i - 1)], q1 = path[Math.min(path.length - 1, i + 1)];
    const dz = q1[0] - q0[0], dy = q1[1] - q0[1], l = Math.hypot(dz, dy);
    a.push(p);
    b.push([p[0] - (dy / l) * t, p[1] + (dz / l) * t]);
  });
  return [...a, ...b.reverse()];
}

// Dach: łukowa powłoka z blachy z łukami poprzecznymi od spodu (nad przegrodami i prowadnicami).
export function buildRoof() {
  const g = part('dach');
  const P = M.paintBody;
  const Lx = IN_X + 0.012, t = ROOF_T;
  const outer = [...ROOF_OUT.map(([z, y]) => [z, y]), ...ROOF_OUT.slice(0, -1).reverse().map(([z, y]) => [-z, y])];
  const inner = outer.map(([z, y]) => [z, y - t]);
  mesh(plateGeom([...inner, ...outer.reverse()], -Lx, Lx, alongX), P, { parent: g });
  // łuki poprzeczne od spodu: co 1,3 m
  const arcs = [];
  for (let x = -10.4; x <= 10.41; x += 1.3) {
    const a = [], b = [];
    for (let i = 0; i <= 16; i++) {
      const z = -0.85 + (1.7 * i) / 16;
      a.push([z, roofY(z) - 0.05]);
      b.push([z, roofY(z)]);
    }
    arcs.push(plateGeom([...a, ...b.reverse()], x - 0.006, x + 0.006, alongX));
  }
  merged(arcs, P, { parent: g });
  // okapy: listwy wzdłuż krawędzi dachu, od spodu
  for (const s of [1, -1]) boxFromTo([-Lx, Lx], [ROOF_OUT[0][1] - t - 0.012, ROOF_OUT[0][1] - t], sorted(s * (ROOF_Z - 0.04), s * (ROOF_Z - 0.005)), P, { r: 0.003, parent: g });
  weld([-Lx + 0.1, ROOF_TOP + 0.002, 0.3], [Lx - 0.1, ROOF_TOP + 0.002, 0.3], 0.004, { parent: g });
  return g;
}

// Prowadnica przegród: dwie szyny ceowe pod dachem (po jednej na stronę) na wieszakach;
// w szynach jadą rolki górne przegród (param.przegroda: szerokosc, wysokosc).
export function buildPartitionRail() {
  const g = part('prowadnica_przegrod');
  const zr = RAIL_Z, y = RAIL_Y; // oś rolek przegrody
  const parts = [];
  for (const s of [1, -1]) {
    parts.push(boxGeom(2 * IN_X - 0.1, 0.012, 0.12, [0, y + 0.066, s * zr], 0.002));            // półka górna
    for (const dz of [-0.05, 0.05]) parts.push(boxGeom(2 * IN_X - 0.1, 0.07, 0.008, [0, y + 0.025, s * (zr + dz)], 0.002)); // ścianki
    for (let x = -10.2; x < 10.3; x += 1.3) parts.push(boxGeom(0.03, roofY(zr + 0.015) - (y + 0.072), 0.03, [x + 0.65, (roofY(zr + 0.015) + y + 0.072) / 2, s * zr], 0.003)); // wieszaki
  }
  merged(parts, M.paintDark, { parent: g });
  return g;
}

// ======================= OSTOJA =======================
const CORNERS = { 1: [1, 1], 2: [1, -1], 3: [-1, 1], 4: [-1, -1] };

export function buildUnderframe() {
  const g = part('ostoja');
  slot(g, 'ostojnica_1', { explode: [0, 0, 0.6] });
  slot(g, 'ostojnica_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.6] });
  slot(g, 'belka_czolowa_1', { explode: [0.7, 0, 0] });
  slot(g, 'belka_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.7, 0, 0] });
  slot(g, 'belka_skretowa_1', { pos: [PIVOT_X, 0, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_skretowa_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_srodkowa', { explode: [0, -0.3, 0] });
  slot(g, 'skrzynie_poprzeczne', { explode: [0, -0.15, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Belka środkowa: dwa ceowniki wzdłuż osi na całej długości (na końcach mieszczą urządzenie cięgłowe)
export function buildCenterSill() {
  const g = part('belka_srodkowa');
  const P = M.paintBody;
  const y0 = 0.95, y1 = UF_TOP, t = 0.01, fl = 0.08;
  for (const s of [1, -1]) {
    boxFromTo([-HEAD_X, HEAD_X], [y0, y1], sorted(s * 0.13, s * (0.13 + t)), P, { r: 0.003, parent: g });
    boxFromTo([-HEAD_X, HEAD_X], [y0, y0 + t], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
    boxFromTo([-HEAD_X, HEAD_X], [y1 - t, y1], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
  }
  const ties = [];
  for (let x = -HEAD_X + 0.9; x < HEAD_X - 0.5; x += 1.5) ties.push(boxGeom(0.08, 0.01, 0.26, [x, y0 - 0.005, 0]));
  merged(ties, P, { parent: g });
  return g;
}

// Cztery zamknięte skrzynie w poprzek wagonu między ostojnicami (DB Cargo): kształtowniki
// skrzynkowe z blachami nośnymi pod podłogą; położenia wzdłuż wagonu SZACUNKOWE.
export function buildCrossBoxes() {
  const g = part('skrzynie_poprzeczne');
  const P = M.paintBody;
  const z1 = SOLE_Z - 0.012, y0 = 0.95, t = 0.008, w = 0.3;
  const geoms = [];
  for (const x of CROSS_X) {
    geoms.push(boxGeom(w, t, 2 * z1, [x, y0 + t / 2, 0], 0.002));
    geoms.push(boxGeom(w, t, 2 * z1, [x, UF_TOP - t / 2, 0], 0.002));
    for (const dx of [-w / 2 + t / 2, w / 2 - t / 2]) geoms.push(boxGeom(t, UF_TOP - y0 - 2 * t, 2 * z1, [x + dx, (y0 + UF_TOP) / 2, 0], 0.002));
  }
  merged(geoms, P, { parent: g });
  for (const x of CROSS_X) for (const s of [1, -1]) weld([x - 0.16, y0 + 0.02, s * (z1 - 0.004)], [x - 0.16, UF_TOP - 0.02, s * (z1 - 0.004)], 0.005, { parent: g });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...coverBuilders,
  ...markingBuilders,
  ...hopperFrameBuilders({ half: HALF_LEN, pivot: PIVOT_X, sillFrom: 0, SOLE_Z, UF_TOP, UF_BOT, BUF_Y, BUF_Z }, 'habbiins'),
  habbiins: buildHabbiins,
  pudlo_habbiins: buildBody,
  podloga_habbiins: buildFloor,
  sciana_czolowa_habbiins: buildEndWall,
  slup_srodkowy_habbiins: buildCenterPost,
  dach_habbiins: buildRoof,
  prowadnica_przegrod_habbiins: buildPartitionRail,
  ostoja_habbiins: buildUnderframe,
  belka_srodkowa_habbiins: buildCenterSill,
  skrzynie_poprzeczne_habbiins: buildCrossBoxes,
};
