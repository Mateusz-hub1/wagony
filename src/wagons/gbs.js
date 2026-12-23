// Wagon Gbs (dwuosiowy wagon kryty z drzwiami przesuwnymi, wersja typowa wg karty UIC 571-1 typ 1 długi).
// Pudło: podłoga drewniana, dwie ściany boczne z otworami drzwi i klap, dwie ściany czołowe, dach
// stały łukowy; drzwi przesuwne (po jednej na stronę), prowadnice drzwi i osiem klap wentylacyjnych
// to wspólne części z src/components/oslony. Ostoja dwuosiowa, podwozie, hamulec i cięgła – wspólne moduły.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (pole "zrodla" w data/gbs.json):
//   Wikipedia „Covered goods wagon” (UIC 571-1, typ 1 długi; wg Behrends, Güterwagen-Archiv, t. 2):
//   rozstaw osi 8,00 m, długość ze zderzakami 14,02 m, długość ładunkowa min. 12,70 m, powierzchnia
//   ok. 33 m², pojemność ok. 88 m³, drzwi przesuwne 2,50 × 2,15 m (wysokość niepewna), 8 klap
//   wentylacyjnych, dach stały.
// Pozostałe wymiary (grubości blach, profile, kształt dachu, szerokość i wysokość pudła, położenie
// klap) – SZACUNKOWE; szerokość pudła i profil dachu zgodne z obrysem wagonów krytych UIC.
import { THREE, M, part, slot, mesh, box, merged, boxGeom, hatV, weld, plateGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, twoAxleFrameBuilders } from '../components/ostoja/index.js';
import { runningGearBuilders } from '../components/podwozie_dwuosiowe/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const LEN = 14.02;           // długość ze zderzakami [m]
export const AXLE_X = 4.0;          // pół rozstawu osi [m]
export const HALF_LEN = 6.39;       // lico belki czołowej: LEN / 2 − 0,62 (długość zderzaka SZACUNKOWA)
export const UF_TOP = 1.2;          // góra ostoi – SZACUNKOWE
export const BUF_Y = 1.03;          // oś zderzaków i haka – SZACUNKOWE (jak Eaos)
const PLANK_T = 0.036;              // grubość desek podłogi – SZACUNKOWE
export const FLOOR_Y = UF_TOP + PLANK_T; // wierzch podłogi
const IN_X = 6.35;                  // lico wewnętrzne ścian czołowych (długość ładunkowa 12,70 m – źródło)
const WALL_O = 1.4;                 // zewnętrzna powierzchnia ścian bocznych (pół szerokości, nad belką krawędziową) – SZACUNKOWE
const WALL_T = 0.004;               // grubość blachy ścian – SZACUNKOWE
const RIB_D = 0.05;                 // głębokość słupków wewnątrz ściany
const WALL_TOP = 3.955;             // górna krawędź ścian bocznych – SZACUNKOWE
const WALL_IN = WALL_O - WALL_T;    // wewnętrzna powierzchnia blachy ściany
// Dach stały: wewnętrzna powierzchnia – parabola od okapu (WALL_TOP przy WALL_O) do grzbietu
const CROWN = 4.14;                 // spód dachu w osi – SZACUNKOWE (wysokość całkowita ok. 4,15 m)
const ROOF_K = (CROWN - 3.9589) / (WALL_O * WALL_O);
const roofIn = (z) => CROWN - ROOF_K * z * z;
const ROOF_T = 0.004;
const ROOF_Z = 1.43;                // pół szerokości dachu z okapami
// Drzwi przesuwne (źródło: 2,50 × 2,15 m) i klapy
export const DOOR_W = 2.5, DOOR_H = 2.15;
const DOOR_HALF = DOOR_W / 2;
const FLAP_W = 0.6, FLAP_H = 0.4;   // klapa – SZACUNKOWE (wspólny moduł: domyślnie 0,6 × 0,4)
const FLAP_TOP = 3.78;              // oś zawiasów klap – SZACUNKOWE
// Klapy strony +z (x); strona −z – ten sam układ obrócony o 180° wokół pionu (drzwi odsuwają się w przeciwną stronę)
export const FLAP_X = [-5.2, -3.6, 4.8, 5.7];
// Ostoja dwuosiowa (src/components/ostoja/twoAxleFrame.js) – ostojnice nad widłami maźnicowymi
const FRAME = { half: HALF_LEN, rozstaw: 2 * AXLE_X, UF_TOP, EDGE_Z: WALL_O, BUF_Y, sill: true }; // EDGE_Z – SZACUNKOWE

const alongX = (u, v, w) => [w, v, u]; // obrys w płaszczyźnie (z, y), wyciągnięty wzdłuż x

// Prostokąty (x0, x1, y0, y1) pasa ściany z wyciętymi otworami [x0, x1, y0, y1]
function panelsWithHoles(x0, x1, y0, y1, holes) {
  const xs = [x0, x1, ...holes.flatMap((h) => [h[0], h[1]])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const [xa, xb] = [xs[i], xs[i + 1]];
    if (xb - xa < 1e-6) continue;
    const cut = holes.filter((h) => h[0] <= xa + 1e-9 && h[1] >= xb - 1e-9).map((h) => [h[2], h[3]]).sort((a, b) => a[0] - b[0]);
    let y = y0;
    for (const [ca, cb] of cut) { if (ca > y) out.push([xa, xb, y, ca]); y = Math.max(y, cb); }
    if (y < y1) out.push([xa, xb, y, y1]);
  }
  return out;
}

// ======================= WAGON =======================

export function buildGbs() {
  const g = part('gbs');
  slot(g, 'pudlo', { explode: [0, 1.3, 0] });
  slot(g, 'ostoja', { explode: [0, 0.7, 0] });
  slot(g, 'podwozie', {});
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.0, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.0, 0, 0] });
  slot(g, 'hamulec', { explode: [0, 0.1, 0] });
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= PUDŁO =======================

export function buildBody() {
  const g = part('pudlo');
  slot(g, 'podloga', { explode: [0, 0.3, 0] });
  slot(g, 'sciana_boczna_1', { explode: [0, 0.1, 0.8] });
  slot(g, 'sciana_boczna_2', { rot: [0, Math.PI, 0], explode: [0, 0.1, -0.8] });
  slot(g, 'sciana_czolowa_1', { explode: [0.9, 0.2, 0] });
  slot(g, 'sciana_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.9, 0.2, 0] });
  slot(g, 'dach', { explode: [0, 1.0, 0] });
  // drzwi przesuwne i ich prowadnice: początek w środku dolnej krawędzi otworu, na zewnętrznej powierzchni ściany
  slot(g, 'prowadnice_drzwi_1', { pos: [0, FLOOR_Y, WALL_O], explode: [0, 0.3, 1.0] });
  slot(g, 'prowadnice_drzwi_2', { pos: [0, FLOOR_Y, -WALL_O], rot: [0, Math.PI, 0], explode: [0, 0.3, -1.0] });
  slot(g, 'drzwi_1', { pos: [0, FLOOR_Y, WALL_O], explode: [0, 0, 1.4], openMove: [DOOR_W, 0, 0] });
  slot(g, 'drzwi_2', { pos: [0, FLOOR_Y, -WALL_O], rot: [0, Math.PI, 0], explode: [0, 0, -1.4], openMove: [DOOR_W, 0, 0] });
  // klapy wentylacyjne: 4 na stronę (1–4 strona +z, 5–8 strona −z), „Otwórz” odchyla klapę dołem na zewnątrz
  FLAP_X.forEach((x, i) => {
    slot(g, `klapa_${i + 1}`, { pos: [x, FLAP_TOP, WALL_O], explode: [0, 0.2, 0.6], removeRot: [-1.0, 0, 0] });
    slot(g, `klapa_${i + 5}`, { pos: [-x, FLAP_TOP, -WALL_O], rot: [0, Math.PI, 0], explode: [0, 0.2, -0.6], removeRot: [-1.0, 0, 0] });
  });
  return g;
}

// Podłoga: deski ułożone w poprzek wagonu na ostoi, progi blaszane w otworach drzwi
export function buildFloor() {
  const g = part('podloga');
  const zw = WALL_IN, pitch = 0.14, n = Math.floor((2 * IN_X) / pitch);
  const boards = [];
  for (let i = 0; i < n; i++) boards.push(boxGeom(pitch - 0.004, PLANK_T, 2 * zw, [-IN_X + pitch * (i + 0.5) + (2 * IN_X - n * pitch) / 2, UF_TOP + PLANK_T / 2, 0], 0.002));
  merged(boards, M.wood, { parent: g });
  // próg blaszany w otworze drzwi: wierzch 5 mm nad deskami, po obu stronach
  const sills = [];
  for (const s of [1, -1]) sills.push(boxGeom(DOOR_W + 0.2, 0.005, 0.12, [0, FLOOR_Y + 0.0025, s * (zw - 0.06)], 0.001));
  merged(sills, M.steelRaw, { parent: g });
  return g;
}

// Ściana boczna (strona +z; druga obrócona o 180°): blacha z otworem drzwiowym i otworami klap,
// słupki kapeluszowe od wewnątrz, ościeżnica drzwi, pas górny. Zewnętrzna powierzchnia gładka –
// po niej jadą drzwi przesuwne.
export function buildSideWall() {
  const g = part('sciana_boczna');
  const P = M.paintBody;
  const y0 = UF_TOP, y1 = WALL_TOP;
  // otwory: drzwi (do góry otworu) i klapy (oś zawiasów FLAP_TOP, otwór o 2 cm mniejszy od klapy)
  const holes = [[-DOOR_HALF, DOOR_HALF, y0, FLOOR_Y + DOOR_H]];
  for (const x of FLAP_X) holes.push([x - FLAP_W / 2 + 0.02, x + FLAP_W / 2 - 0.02, FLAP_TOP - FLAP_H + 0.02, FLAP_TOP - 0.02]);
  const sheet = panelsWithHoles(-IN_X, IN_X, y0, y1, holes);
  merged(sheet.map(([xa, xb, ya, yb]) => boxGeom(xb - xa, yb - ya, WALL_T, [(xa + xb) / 2, (ya + yb) / 2, WALL_O - WALL_T / 2], 0.0008)), P, { parent: g });
  // słupki wewnętrzne co ok. 0,9 m (z pominięciem otworów)
  const free = (x) => holes.every((h) => x < h[0] - 0.1 || x > h[1] + 0.1);
  const ribs = [];
  for (let x = -IN_X + 0.35; x < IN_X - 0.2; x += 0.9) if (free(x)) ribs.push(...hatV(x, y0 + 0.01, y1 - 0.07, WALL_IN - RIB_D, 0.09, RIB_D, 0.004).map((q) => q.translate(0, 0, 0)));
  // ościeżnica drzwi: słupki po obu stronach i nadproże od wewnątrz
  for (const s of [1, -1]) ribs.push(boxGeom(0.1, DOOR_H, 0.06, [s * (DOOR_HALF + 0.05), FLOOR_Y + DOOR_H / 2, WALL_IN - 0.03], 0.004));
  ribs.push(boxGeom(DOOR_W + 0.2, 0.1, 0.06, [0, FLOOR_Y + DOOR_H + 0.05, WALL_IN - 0.03], 0.004));
  // pas górny (kątownik wzdłuż górnej krawędzi) i pas środkowy między słupkami
  ribs.push(boxGeom(2 * IN_X, 0.005, 0.1, [0, y1 - 0.0025, WALL_IN - 0.05], 0.001));
  ribs.push(boxGeom(2 * IN_X, 0.07, 0.005, [0, y1 - 0.035, WALL_IN - 0.0975 + 0.0025], 0.001));
  merged(ribs, P, { parent: g });
  // wzmocnienie dolne: listwa przy podłodze
  merged([boxGeom(2 * IN_X, 0.06, 0.008, [0, y0 + 0.03, WALL_IN - 0.012], 0.002)], M.paintDark, { parent: g });
  weld([-IN_X + 0.05, y0 + 0.01, WALL_IN - 0.002], [IN_X - 0.05, y0 + 0.01, WALL_IN - 0.002], 0.004, { parent: g });
  return g;
}

// Ściana czołowa (koniec +x; druga obrócona o 180°): blacha od podłogi do dachu (górą po łuku),
// użebrowana profilami kapeluszowymi od zewnątrz, z wspornikami latarń sygnałowych.
export function buildEndWall() {
  const g = part('sciana_czolowa');
  const P = M.paintBody;
  const N = 20, pts = [[-WALL_IN, FLOOR_Y - PLANK_T], [WALL_IN, FLOOR_Y - PLANK_T]];
  for (let i = 0; i <= N; i++) { const z = WALL_IN - (2 * WALL_IN * i) / N; pts.push([z, roofIn(z)]); }
  mesh(plateGeom(pts, IN_X, IN_X + WALL_T, alongX), P, { parent: g });
  // użebrowanie zewnętrzne: słupki co 0,55 m i dwa pasy poziome
  const ribs = [];
  for (const z of [-1.1, -0.55, 0, 0.55, 1.1]) ribs.push(...hatV(0, FLOOR_Y + 0.1, roofIn(z) - 0.06, 0, 0.08, 0.04, 0.004).map((q) => { q.rotateY(Math.PI / 2); q.translate(IN_X + WALL_T, 0, z); return q; }));
  for (const y of [2.0, 3.2]) ribs.push(boxGeom(0.04, 0.08, 2 * (WALL_IN - 0.08), [IN_X + WALL_T + 0.02, y, 0], 0.004));
  merged(ribs, P, { parent: g });
  // wsporniki latarń sygnałowych (po obu stronach, nad belką czołową)
  merged([-1, 1].map((s) => boxGeom(0.05, 0.05, 0.07, [IN_X + WALL_T + 0.025, 1.85, s * 1.2], 0.005)), M.paintDark, { parent: g });
  weld([IN_X + WALL_T + 0.002, FLOOR_Y + 0.02, -WALL_IN + 0.02], [IN_X + WALL_T + 0.002, FLOOR_Y + 0.02, WALL_IN - 0.02], 0.005, { parent: g });
  return g;
}

// Dach stały: łukowa blacha z okapami, łuki poprzeczne od spodu, rynienki krawędziowe
export function buildRoof() {
  const g = part('dach');
  const P = M.paintBody;
  const Lx = HALF_LEN, N = 28;
  const outer = [], inner = [];
  for (let i = 0; i <= N; i++) {
    const z = -ROOF_Z + (2 * ROOF_Z * i) / N;
    inner.push([z, roofIn(z)]);
    outer.push([z, roofIn(z) + ROOF_T]);
  }
  mesh(plateGeom([...inner, ...outer.reverse()], -Lx, Lx, alongX), P, { parent: g });
  // łuki poprzeczne od spodu co 1,3 m (nie sięgają blachy górnych kątowników ścian)
  const arcs = [];
  for (let x = -IN_X + 0.4; x <= IN_X - 0.39; x += 1.3) {
    const a = [], b = [];
    for (let i = 0; i <= 14; i++) {
      const z = -1.28 + (2.56 * i) / 14;
      a.push([z, roofIn(z) - 0.045]);
      b.push([z, roofIn(z)]);
    }
    arcs.push(plateGeom([...a, ...b.reverse()], x - 0.006, x + 0.006, alongX));
  }
  merged(arcs, P, { parent: g });
  // zagięte okapy (kroplownik) wzdłuż obu krawędzi
  for (const s of [1, -1]) {
    box(2 * Lx, 0.03, 0.004, P, { pos: [0, roofIn(ROOF_Z) - 0.012, s * (ROOF_Z - 0.002)], r: 0.001, parent: g });
  }
  weld([-Lx + 0.1, CROWN + ROOF_T + 0.002, 0.3], [Lx - 0.1, CROWN + ROOF_T + 0.002, 0.3], 0.004, { parent: g });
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
  ...twoAxleFrameBuilders(FRAME, 'gbs'),
  gbs: buildGbs,
  pudlo_gbs: buildBody,
  podloga_gbs: buildFloor,
  sciana_boczna_gbs: buildSideWall,
  sciana_czolowa_gbs: buildEndWall,
  dach_gbs: buildRoof,
};
