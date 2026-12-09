// Wagon Shimmns (czteroosiowy wagon do kręgów blachy: 5 koryt poprzecznych i 3 teleskopowe pokrywy)
// – ostoja, belki boczne z prowadnicami pokryw, ściany czołowe, kłonice przestawne, pomosty
// i rozmieszczenie wspólnych podzespołów (wózki Y25, cięgła i zderzaki, hamulec zespolony,
// osłona przesuwna, koryta na kręgi). Układ: x wzdłuż wagonu (0 = środek), y w górę
// (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/shimmns.json):
//   Tatravagónka – karta Shimmns: długość ze zderzakami 12 040 mm (620 + 10 800 + 620), rozstaw
//   czopów skrętu 7 000 mm, wysokość 4 272 mm, szerokość 3 008 mm, oś zderzaków 1 040–1 060 mm,
//   koło Ø920 mm, wózki Y25 Ls1-K, 5 koryt (średnice kręgów: 1 i 5 – 1 000 / 2 200 mm,
//   2 i 4 – 800 / 1 650 mm, 3 – 1 000 / 2 650 mm), szerokość ładunku między słupkami 2 042 mm.
//   DB Cargo – Shimmns 708: 3 stalowe pokrywy teleskopowe, 5 koryt (poprzeczniki siodłowe
//   przyspawane do dźwigarów bocznych, blachy koryt 6 mm), stałe ściany czołowe z profili giętych
//   i blachy, 12 przestawnych ramion, KE-GP z 1 cylindrem Ø406 mm.
//   zugrentals – karta Shimmns: odstępy między korytami 2 220 i 1 912,5 mm.
// Pozostałe wymiary (profile, wysokość ostoi, szerokości koryt, belki boczne, ściany czołowe,
// kłonice) – SZACUNKOWE, do sprawdzenia na wagonie.
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, weld, plateGeom, beamGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 3.5;    // pół rozstawu czopów skrętu (7 000 / 2)
export const HALF_LEN = 5.4;   // lico belki czołowej: (12 040 − 2 × 620) / 2 – długość zderzaka SZACUNKOWA
export const BUF_Y = 1.05;     // oś zderzaków (źródło: 1 040–1 060 mm)
const BUF_Z = 0.875;           // pół rozstawu osi zderzaków (1 750 / 2, UIC 528)

// Ostoja (SZACUNKOWE): ostojnica rybia, zewnętrzna ściana środnika z = 1,40, góra 1,16
const SOLE_Z = 1.4;
const SOLE_T = 0.012;
const SOLE_FL = [1.28, 1.4];   // półka górna – na niej leży belka boczna
const UF_TOP = 1.16;
const SOLE_END = 0.92;         // spód ostojnicy przy końcach (nad wózkami)
const SOLE_MID = 0.62;         // spód ostojnicy w środku
const BELLY_X = [2.1, 3.0];
const CROSS_BOT = 0.95;        // spód poprzeczników i belki środkowej (wsporniki hamulca)
export const HEAD_X = HALF_LEN - 0.2;
// poprzeczniki (siodłowe wg DB – tu uproszczone belki dwuteowe) pod korytami i kłonicami, na końcach pod ścianami
const CROSS_X = [0, 0.95, -0.95, 1.9, -1.9, 3.02, -3.02, 4.15, -4.15, 4.87, -4.87];

// Koryta: rozstaw wg zugrentals (2 220 i 1 912,5 mm), środek koryta 3 w x = 0
const TROUGH_X = [4.1325, 1.9125, 0, -1.9125, -4.1325];
const TROUGH_Y = 1.22;         // dno koryta (żebra schodzą 0,06 m niżej, na poprzeczniki) – SZACUNKOWE

// Nadwozie: ściany czołowe stoją przy końcach ostoi, między nimi koryta pod pokrywami
const WALL_IN = 4.84;          // lico wewnętrzne ściany czołowej – SZACUNKOWE (pomosty 0,5 m za ścianami)
const WALL_T = 0.003;
export const RAIL_TOP = 1.45;  // góra prowadnic najniższego poziomu pokryw – SZACUNKOWE
const BEAM_Z = [1.38, 1.505];  // belka boczna: od podestu do zewnętrznej krawędzi prowadnicy poziomu 1
const STRIP_Z = [0.996, 1.38]; // podest boczny: od końca koryt (kłonice: 2 042 mm) do belki bocznej
const STRIP_T = 0.012;
const POCKET_Y = UF_TOP + STRIP_T + 0.3; // górna krawędź kieszeni kłonicy (kieszeń wisi 0,3 m niżej)
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
const sym = (xs) => [...xs, ...xs.map((x) => -x)];
const STAKE_X = sym([4.55, 3.0225, 0.956]); // 6 kłonic na stronę, razem 12 (DB: 12 przestawnych ramion) – położenia SZACUNKOWE
const soleBot = (x) => {
  const a = Math.abs(x);
  if (a <= BELLY_X[0]) return SOLE_MID;
  if (a >= BELLY_X[1]) return SOLE_END;
  return SOLE_MID + ((a - BELLY_X[0]) / (BELLY_X[1] - BELLY_X[0])) * (SOLE_END - SOLE_MID);
};

// Płaska blacha o obrysie [[x, y], ...] w płaszczyźnie xy, grubość od z0 do z1
function plateXY(outline, z0, z1) {
  const sh = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false });
  g.translate(0, 0, z0);
  return g;
}

// ======================= WAGON =======================

export function buildShimmns() {
  const g = part('shimmns');
  slot(g, 'nadwozie', { explode: [0, 0.5, 0] });
  slot(g, 'ostoja', { explode: [0, 0.1, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // pięć koryt poprzecznych (wspólny moduł) – wymiary w data/shimmns.json
  TROUGH_X.forEach((x, i) => slot(g, `koryto_${i + 1}`, { pos: [x, TROUGH_Y, 0], explode: [0, 0.45, 0] }));
  // kłonice przestawne (6 na stronę)
  slot(g, 'klonice_1', { explode: [0, 0.3, 0.8] });
  slot(g, 'klonice_2', { rot: [0, Math.PI, 0], explode: [0, 0.3, -0.8] });
  // trzy pokrywy teleskopowe – gniazdo na wysokości góry prowadnic
  slot(g, 'oslona', { pos: [0, RAIL_TOP, 0], explode: [0, 1.6, 0] });
  slot(g, 'hamulec', { explode: [0, -0.15, 0] });
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= NADWOZIE =======================

export function buildBody() {
  const g = part('nadwozie');
  slot(g, 'podest_boczny_1', { explode: [0, 0.3, 0.5] });
  slot(g, 'podest_boczny_2', { rot: [0, Math.PI, 0], explode: [0, 0.3, -0.5] });
  slot(g, 'belka_boczna_1', { explode: [0, 0.4, 0.9] });
  slot(g, 'belka_boczna_2', { rot: [0, Math.PI, 0], explode: [0, 0.4, -0.9] });
  slot(g, 'sciana_czolowa_1', { explode: [0.8, 0.2, 0] });
  slot(g, 'sciana_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.8, 0.2, 0] });
  return g;
}

// Podest boczny (strona +z): blacha ryflowana między końcem koryt a belką boczną; na nim stoją
// kieszenie kłonic
export function buildSideDeck() {
  const g = part('podest_boczny');
  const x = WALL_IN - 0.01, [z0, z1] = STRIP_Z;
  boxFromTo([-x, x], [UF_TOP, UF_TOP + STRIP_T], [z0, z1], M.paintBody, { r: 0.003, parent: g });
  // ryflowanie (paski poprzeczne)
  const ribs = [];
  for (let xx = -x + 0.1; xx < x - 0.05; xx += 0.1) ribs.push(boxGeom(0.03, 0.004, 0.2, [xx, UF_TOP + STRIP_T + 0.002, (z0 + z1) / 2 + ((xx * 7) % 0.1)]));
  merged(ribs, M.paintBody, { parent: g });
  return g;
}

// Belka boczna (strona +z; druga obrócona o 180°): profil schodkowy pod prowadnicami pokryw obu
// poziomów (poziom 1 – prowadnica o 0,05 m niżej i dalej na zewnątrz) – SZACUNKOWE
export function buildSideBeam() {
  const g = part('belka_boczna');
  const P = M.paintBody, x = WALL_IN - 0.005, [z0, z1] = BEAM_Z;
  const zm = z0 + 0.061; // koniec wyższej części (pod prowadnicą poziomu 0; 2 mm odstępu od prowadnicy poziomu 1)
  boxFromTo([-x, x], [UF_TOP, RAIL_TOP - 0.08], [z0, zm], P, { r: 0.004, parent: g });
  boxFromTo([-x, x], [UF_TOP, RAIL_TOP - 0.13], [zm, z1], P, { r: 0.004, parent: g });
  // żebra pionowe od zewnątrz co 0,8 m
  const ribs = [];
  for (let xx = -x + 0.4; xx < x - 0.2; xx += 0.8) ribs.push(boxGeom(0.012, RAIL_TOP - 0.13 - UF_TOP - 0.02, 0.02, [xx, (UF_TOP + RAIL_TOP - 0.13) / 2, z1 + 0.01]));
  merged(ribs, P, { parent: g });
  weld([-x, UF_TOP + 0.004, z0 + 0.002], [x, UF_TOP + 0.004, z0 + 0.002], 0.005, { parent: g });
  return g;
}

// Obrys ściany czołowej w płaszczyźnie (z, y): pionowe boki i łuk zgodny z pokrywą skrajną (poziom 1)
function wallProfile() {
  const a = 1.46, yw = RAIL_TOP + 0.09 + 0.9, top = 4.272 - 0.03; // top: wysokość wagonu 4 272 mm
  const c = top - yw, N = 28;
  const pts = [[-a, UF_TOP], [a, UF_TOP], [a, yw]];
  for (let i = 1; i < N; i++) {
    const t = (i / N) * Math.PI;
    pts.push([a * Math.cos(t), yw + c * Math.sin(t)]);
  }
  pts.push([-a, yw]);
  return { pts, a, yw, c };
}

// Ściana czołowa stała (koniec +x; druga obrócona o 180°): rama z profili giętych pokryta blachą,
// z żebrami z profili kapeluszowych (DB Shimmns 708); tu: blacha, słupy, żebra poziome, rama
// uszczelki wzdłuż łuku.
export function buildEndWall() {
  const g = part('sciana_czolowa');
  const P = M.paintBody;
  const { pts, a, yw, c } = wallProfile();
  const xi = WALL_IN, xo = xi + 0.06;
  mesh(plateGeom(pts, xi, xi + WALL_T, (u, v, w) => [w, v, u]), P, { parent: g });
  const yTop = (z) => yw + c * Math.sqrt(Math.max(0, 1 - (z / a) ** 2)) - 0.1;
  // słupy kapeluszowe od strony zewnętrznej (uproszczone do prostokątów)
  merged([-1.4, -0.9, -0.45, 0, 0.45, 0.9, 1.4].map((z) => {
    const y1 = yTop(z);
    return boxGeom(xo - xi - WALL_T, y1 - UF_TOP, 0.07, [(xi + WALL_T + xo) / 2, (UF_TOP + y1) / 2, z], 0.003);
  }), P, { parent: g });
  // pas poziomy ramy
  const halfW = (y) => (y <= yw ? a : a * Math.sqrt(Math.max(0, 1 - ((y - yw) / c) ** 2)));
  merged([1.6, 2.6, 3.4].map((y) => boxGeom(xo - xi - WALL_T, 0.06, 2 * halfW(y) - 0.12, [(xi + WALL_T + xo) / 2, y, 0], 0.003)), P, { parent: g });
  // rama uszczelki gumowej wzdłuż łuku, od strony wnętrza
  const rim = [];
  for (let i = 2; i < pts.length - 2; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1];
    rim.push(beamGeom([xi - 0.006, y0 - 0.02, z0 * 0.99], [xi - 0.006, y1 - 0.02, z1 * 0.99], 0.012, 0.02));
  }
  merged(rim, M.rubber, { parent: g });
  return g;
}

// Kłonice jednej strony (strona +z): w kieszeniach na podeście bocznym. Kieszeń wchodzi od z = 0,996
// (szerokość ładunku między słupkami 2 042 mm).
export function buildStakeGroup(node) {
  const g = part('klonice');
  node.children.forEach((ch, k) => {
    slot(g, ch.id, { pos: [STAKE_X[k] ?? 0, POCKET_Y, STRIP_Z[0]], explode: [0, 0.1, 0.3] });
  });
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
  slot(g, 'poprzeczniki', { explode: [0, -0.15, 0] });
  slot(g, 'pomost_1', { explode: [0.8, 0.3, 0] });
  slot(g, 'pomost_2', { rot: [0, Math.PI, 0], explode: [-0.8, 0.3, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Ostojnica (strona +z): dwuteownik spawany o zmiennej wysokości (rybowy) – środnik, półki,
// żebra, uchwyty do podnoszenia nad belkami skrętowymi.
export function buildSoleBar() {
  const g = part('ostojnica');
  const P = M.paintBody;
  const x0 = BELLY_X[0], x1 = BELLY_X[1], fl = 0.012;
  const web = [[-HEAD_X, UF_TOP - fl], [HEAD_X, UF_TOP - fl], [HEAD_X, SOLE_END + fl], [x1, SOLE_END + fl],
    [x0, SOLE_MID + fl], [-x0, SOLE_MID + fl], [-x1, SOLE_END + fl], [-HEAD_X, SOLE_END + fl]];
  mesh(plateXY(web, SOLE_Z - SOLE_T, SOLE_Z), P, { parent: g });
  const zb = [SOLE_Z - 0.1, SOLE_Z];
  const zt = (SOLE_FL[0] + SOLE_FL[1]) / 2;
  merged([
    boxGeom(2 * HEAD_X, fl, SOLE_FL[1] - SOLE_FL[0], [0, UF_TOP - fl / 2, zt], 0.003),
    boxGeom(2 * x0, fl, zb[1] - zb[0], [0, SOLE_MID + fl / 2, (zb[0] + zb[1]) / 2], 0.003),
    boxGeom(HEAD_X - x1, fl, zb[1] - zb[0], [(HEAD_X + x1) / 2, SOLE_END + fl / 2, (zb[0] + zb[1]) / 2], 0.003),
    boxGeom(HEAD_X - x1, fl, zb[1] - zb[0], [-(HEAD_X + x1) / 2, SOLE_END + fl / 2, (zb[0] + zb[1]) / 2], 0.003),
    beamGeom([x0, SOLE_MID + fl / 2, (zb[0] + zb[1]) / 2], [x1, SOLE_END + fl / 2, (zb[0] + zb[1]) / 2], fl, zb[1] - zb[0]),
    beamGeom([-x0, SOLE_MID + fl / 2, (zb[0] + zb[1]) / 2], [-x1, SOLE_END + fl / 2, (zb[0] + zb[1]) / 2], fl, zb[1] - zb[0]),
  ], P, { parent: g });
  // żebra po wewnętrznej stronie środnika (przy poprzecznikach)
  const ribs = [];
  for (const x of CROSS_X) {
    if (Math.abs(x) > HEAD_X - 0.1) continue;
    const yb = soleBot(x) + fl, yt = UF_TOP - fl;
    ribs.push(boxGeom(0.01, yt - yb, 0.085, [x, (yb + yt) / 2, SOLE_Z - SOLE_T - 0.0425]));
  }
  merged(ribs, P, { parent: g });
  weld([-HEAD_X, UF_TOP - fl - 0.003, SOLE_Z - SOLE_T - 0.003], [HEAD_X, UF_TOP - fl - 0.003, SOLE_Z - SOLE_T - 0.003], 0.005, { parent: g });
  weld([-x0, SOLE_MID + fl + 0.003, SOLE_Z - SOLE_T - 0.003], [x0, SOLE_MID + fl + 0.003, SOLE_Z - SOLE_T - 0.003], 0.005, { parent: g });
  // uchwyty do podnoszenia wagonu nad belkami skrętowymi
  for (const sx of [1, -1]) box(0.3, 0.05, 0.03, M.paintDark, { pos: [sx * (PIVOT_X + 0.35), SOLE_END + 0.03, SOLE_Z + 0.016], r: 0.006, parent: g });
  return g;
}

// Belka czołowa (koniec +x): skrzynka z blachy czołowej i półek, nakładki pod zderzaki, otwór haka
export function buildHeadstock() {
  const g = part('belka_czolowa');
  const P = M.paintBody;
  const y0 = 0.84, t = 0.012, xf = HALF_LEN - 0.012;
  const zr = [-(SOLE_Z + 0.04), SOLE_Z + 0.04];
  boxFromTo([xf - t, xf], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, xf - t], [UF_TOP - t, UF_TOP], zr, P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, xf - t], [y0, y0 + t], zr, P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, HEAD_X + t], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
  for (const s of [1, -1]) {
    boxFromTo([xf, HALF_LEN], [BUF_Y - 0.19, Math.min(BUF_Y + 0.19, UF_TOP)], [s * BUF_Z - 0.2, s * BUF_Z + 0.2], P, { r: 0.004, parent: g });
    merged([-0.12, 0.12].map((dz) => boxGeom(0.18, UF_TOP - y0 - 2 * t, 0.01, [(HEAD_X + xf) / 2, (y0 + UF_TOP) / 2, s * BUF_Z + dz])), P, { parent: g });
  }
  const hy = [BUF_Y - 0.1, BUF_Y + 0.08], hz = 0.08;
  merged([
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[1] + 0.015, 0]),
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, hz + 0.015]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, -hz - 0.015]),
  ], P, { parent: g });
  box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, (hy[0] + hy[1]) / 2, 0], r: 0.002, parent: g });
  for (const s of [1, -1]) weld([HEAD_X, y0 + 0.01, s * (SOLE_Z - 0.006)], [HEAD_X, UF_TOP - 0.01, s * (SOLE_Z - 0.006)], 0.006, { parent: g });
  weld([xf - 0.004, UF_TOP + 0.003, -SOLE_Z], [xf - 0.004, UF_TOP + 0.003, SOLE_Z], 0.005, { parent: g });
  return g;
}

// Belka skrętowa: belka skrzynkowa w poprzek wagonu, nad wózkiem. Początek: oś czopa skrętu.
export function buildBolster() {
  const g = part('belka_skretowa');
  const P = M.paintBody;
  slot(g, 'czop_skretu', { pos: [0, 0.865, 0], explode: [0, -0.35, 0] });
  const sh = new THREE.Shape();
  const zc = 0.95, ze = SOLE_Z - SOLE_T, yb = 0.95, ye = 1.06;
  sh.moveTo(-ze, UF_TOP); sh.lineTo(ze, UF_TOP); sh.lineTo(ze, ye); sh.lineTo(zc, yb);
  sh.lineTo(-zc, yb); sh.lineTo(-ze, ye); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
  geo.translate(0, 0, -0.18);
  geo.rotateY(Math.PI / 2);
  mesh(geo, P, { parent: g });
  for (const z of [0.82, -0.82]) {
    box(0.2, 0.13, 0.12, M.paintBody, { pos: [0, 0.88, z], r: 0.008, parent: g });
    box(0.18, 0.012, 0.1, M.steelMachined, { pos: [0, 0.809, z], r: 0.002, parent: g });
  }
  for (const s of [1, -1]) for (const dx of [-0.186, 0.186]) weld([dx, ye, s * (ze - 0.004)], [dx, UF_TOP - 0.01, s * (ze - 0.004)], 0.006, { parent: g });
  return g;
}

// Belka środkowa: dwa ceowniki wzdłuż osi wagonu (na końcach mieszczą urządzenie cięgłowe)
export function buildCenterSill() {
  const g = part('belka_srodkowa');
  const P = M.paintBody;
  const y0 = CROSS_BOT, y1 = UF_TOP, t = 0.01, fl = 0.08;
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

// Poprzeczniki: dwuteowniki między belką środkową a ostojnicami pod korytami, kłonicami i ścianami
// czołowymi. Uproszczenie: wg DB koryta opierają się na poprzecznikach siodłowych.
export function buildCrossBearers() {
  const g = part('poprzeczniki');
  const z0 = 0.21, z1 = SOLE_Z - SOLE_T, t = 0.012;
  const geoms = [];
  for (const x of CROSS_X) for (const s of [1, -1]) {
    const zc = s * (z0 + z1) / 2, w = z1 - z0;
    geoms.push(boxGeom(0.01, UF_TOP - CROSS_BOT - 2 * t, w, [x, (UF_TOP + CROSS_BOT) / 2, zc], 0.002));
    geoms.push(boxGeom(0.1, t, w, [x, UF_TOP - t / 2, zc], 0.003));
    geoms.push(boxGeom(0.1, t, w, [x, CROSS_BOT + t / 2, zc], 0.003));
  }
  merged(geoms, M.paintBody, { parent: g });
  for (const x of CROSS_X) for (const s of [1, -1]) {
    weld([x - 0.008, CROSS_BOT + 0.02, s * (z1 - 0.004)], [x - 0.008, UF_TOP - 0.02, s * (z1 - 0.004)], 0.005, { parent: g });
  }
  return g;
}

// Wszystkie buildery, których potrzebuje Shimmns (wagon + wspólne podzespoły)
export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...coverBuilders,
  ...markingBuilders,
  shimmns: buildShimmns,
  nadwozie_shimmns: buildBody,
  podest_boczny_shimmns: buildSideDeck,
  belka_boczna_shimmns: buildSideBeam,
  sciana_czolowa_shimmns: buildEndWall,
  klonice_shimmns: buildStakeGroup,
  ostoja_shimmns: buildUnderframe,
  ostojnica_shimmns: buildSoleBar,
  belka_czolowa_shimmns: buildHeadstock,
  belka_skretowa_shimmns: buildBolster,
  belka_srodkowa_shimmns: buildCenterSill,
  poprzeczniki_shimmns: buildCrossBearers,
};
