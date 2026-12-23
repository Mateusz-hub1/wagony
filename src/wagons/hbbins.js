// Wagon Hbbins (dwuosiowy wagon kryty ze ścianami przesuwnymi, do palet; wersja Rail Cargo Hbbins I 2470) –
// pudło (podłoga, ściany czołowe, słup środkowy, dach, prowadnice przegród), ostoja dwuosiowa i
// rozmieszczenie wspólnych podzespołów (podwozie dwuosiowe, cięgła i zderzaki, hamulec zespolony,
// ściany przesuwne i przegrody z modułu src/components/oslony).
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (pole "zrodla" w data/hbbins.json):
//   Rail Cargo (karta Hbbins I 2470, 2025): rozstaw osi 9,00 m, długość ze zderzakami 15,50 m, tara 15,5 t,
//   długość ładunkowa 14,24 m, szerokość ładunkowa 2,90 m, wysokość ładunkowa 2,80 m, podłoga 1 200 mm
//   (drewniana, grubość 30 mm), wysokość całkowita 4 265 mm, 40 miejsc paletowych, 6 przegród (rysunek),
//   po dwie ściany przesuwne na stronę, najmniejszy promień łuku 35 m; rysunek: zderzaki 620 mm, koła Ø920,
//   szerokość 2 900 mm, część pionowa ścian do 2 100 mm nad podłogą, dalej zwężenie do dachu (UIC 505-1 Ea).
// Przekrój górny i dach – przyjęte jak w Habbiins (ta sama wysokość całkowita 4,265 m i ładunkowa 2,80 m).
// Pozostałe wymiary (profile, grubości blach, położenie prowadnic) – SZACUNKOWE.
//
// Ostoja: wspólny moduł src/components/ostoja/twoAxleFrame.js (ostojnice nad widłami maźnicowymi,
// belka krawędziowa na wspornikach – pod prowadnicą jezdną ścian).
import { M, part, slot, mesh, boxFromTo, merged, boxGeom, weld, plateGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, twoAxleFrameBuilders } from '../components/ostoja/index.js';
import { runningGearBuilders } from '../components/podwozie_dwuosiowe/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const LEN = 15.5;            // długość ze zderzakami [m]
export const AXLE_X = 4.5;          // pół rozstawu osi [m]
export const HALF_LEN = 7.13;       // lico belki czołowej: LEN / 2 − 0,62 (zderzaki 620 mm – rysunek karty)
export const BUF_Y = 1.03;          // oś zderzaków i haka – SZACUNKOWE (jak Eaos)
export const FLOOR_Y = 1.2;         // góra podłogi nad główką szyny (Rail Cargo: 1 200 mm)
const PLY_T = 0.03;                 // grubość podłogi drewnianej (Rail Cargo: 30 mm)
export const UF_TOP = FLOOR_Y - PLY_T; // góra ostoi
const EDGE_Z = 1.35;                // zewnętrzna belka krawędziowa ostoi – SZACUNKOWE (prowadnica jezdna ścian wystaje poza nią)
const IN_X = 7.12;                  // lico wewnętrzne ścian czołowych (długość ładunkowa 14,24 m)
const OUT_Z = 1.45;                 // pół szerokości nad ścianami (2 900 mm)
const WALL_Z = 1.425;               // wewnętrzna powierzchnia zamkniętych ścian przesuwnych (poszycie + przetłoczenia + zamek do 1,45)
const FLOOR_Z = 1.36;               // krawędź podłogi (dalej półka prowadnicy ścian)
const WALL_Y0 = 1.3;                // spód ścian przesuwnych
// Przekrój pudła (z, y) po stronie +z – zewnętrzny obrys: część pionowa do 2 100 mm nad podłogą (rysunek karty), dalej zwężenie
// do dachu; punkty pośrednie jak w Habbiins (ta sama wysokość całkowita i ładunkowa) – SZACUNKOWE
const SECTION = [[OUT_Z, FLOOR_Y], [OUT_Z, 3.3], [1.222, 3.725], [0.945, 3.955]];

// Dach stały: wąski pas nad środkiem (zewnętrzny obrys od okapu do grzbietu, wysokość 4,265 m – Rail Cargo)
const ROOF_OUT = [[0.945, 3.962], [0.42, 4.225], [0.38, 4.265], [0, 4.265]];
const ROOF_T = 0.004;
const ROOF_Z = ROOF_OUT[0][0];  // okap dachu
const ROOF_TOP = 4.265;         // wysokość nad szyną (Rail Cargo: 4,265 m)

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
// param.sciana_przesuwna.profil w data/hbbins.json
const WALL_PATH = [[WALL_Z, FLOOR_Y], [WALL_Z, 3.29], [1.195, 3.715], [0.9, 3.94]];
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
// Blacha o obrysie w płaszczyźnie (z, y), wyciągnięta wzdłuż x od x0 do x1
const alongX = (u, v, w) => [w, v, u];

// ======================= WAGON =======================

export function buildHbbins() {
  const g = part('hbbins');
  slot(g, 'pudlo', { explode: [0, 1.2, 0] });
  slot(g, 'ostoja', { explode: [0, 0.2, 0] });
  slot(g, 'podwozie', {});
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.2, 0, 0] });
  slot(g, 'hamulec', { explode: [0, -0.15, 0] });
  // prowadnice ścian: szyna jezdna dolna i prowadnica górna każdej strony
  slot(g, 'prowadnice_1', { explode: [0, 0, 0.9] });
  slot(g, 'prowadnice_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.9] });
  // cztery ściany przesuwne (po dwie na stronę, rysunek karty); każda zamyka się do słupa środkowego
  const cx = 3.615;
  slot(g, 'sciana_przesuwna_1_1', { pos: [cx, WALL_Y0, WALL_Z], explode: [0, 0, 1.4], openMove: [0, 0, 0] });
  slot(g, 'sciana_przesuwna_1_2', { pos: [-cx, WALL_Y0, WALL_Z], explode: [0, 0, 1.4], openMove: [0, 0, 0] });
  slot(g, 'sciana_przesuwna_2_1', { pos: [cx, WALL_Y0, -WALL_Z], rot: [0, Math.PI, 0], explode: [0, 0, -1.4], openMove: [0, 0, 0] });
  slot(g, 'sciana_przesuwna_2_2', { pos: [-cx, WALL_Y0, -WALL_Z], rot: [0, Math.PI, 0], explode: [0, 0, -1.4], openMove: [0, 0, 0] });
  // sześć przegród ładunkowych (rysunek karty: „6 Trennwände”) zaparkowanych przy ścianie czołowej −x;
  // „Otwórz” rozsuwa je w głąb wagonu równomiernie (przesuw w danych, kolejność się nie zmienia)
  const parked = [-7.0, -6.7, -6.4, -6.1, -5.8, -5.5];
  const shift = [0.8, 3.0, 5.2, 7.4, 9.6, 11.8];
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

// Podłoga drewniana grubości 30 mm (Rail Cargo): deski ułożone w poprzek wagonu na ostoi, szczeliny
// między deskami widoczne; przy ścianach czołowych i drzwiach bez dodatkowych blach (źródło ich nie opisuje).
export function buildFloor() {
  const g = part('podloga');
  const zw = FLOOR_Z, pitch = 0.14, n = Math.floor((2 * IN_X) / pitch);
  const boards = [];
  for (let i = 0; i < n; i++) boards.push(boxGeom(pitch - 0.004, PLY_T, 2 * zw, [-IN_X + pitch * (i + 0.5) + (2 * IN_X - n * pitch) / 2, UF_TOP + PLY_T / 2, 0], 0.002));
  merged(boards, M.wood, { parent: g });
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
  for (let x = -IN_X + 0.4; x <= IN_X - 0.39; x += 1.3) {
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

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...runningGearBuilders,
  ...coverBuilders,
  ...markingBuilders,
  ...twoAxleFrameBuilders({ half: HALF_LEN, rozstaw: 2 * AXLE_X, UF_TOP, EDGE_Z, BUF_Y, sill: true }, 'hbbins'),
  hbbins: buildHbbins,
  pudlo_hbbins: buildBody,
  podloga_hbbins: buildFloor,
  sciana_czolowa_hbbins: buildEndWall,
  slup_srodkowy_hbbins: buildCenterPost,
  dach_hbbins: buildRoof,
};
