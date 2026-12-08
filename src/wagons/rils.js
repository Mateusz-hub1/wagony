// Wagon Rils (czteroosiowa platforma ze stałymi ścianami czołowymi i przesuwną plandeką na łukach) –
// nadwozie (podłoga, belki boczne z prowadnicami, ściany czołowe), ostoja i rozmieszczenie
// wspólnych podzespołów (wózki Y25, cięgła i zderzaki, hamulec zespolony, osłona przesuwna).
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/rils.json):
//   ZSSK CARGO, katalog taboru 2010 – Rils: długość ze zderzakami 19 900 mm, rozstaw czopów
//   14 860 mm, długość ładunkowa 18 530 mm, szerokość ładunkowa 2 660 mm, wysokość ładunkowa
//   maks. 2 400 mm, podłoga 1 230 mm nad główką szyny, wózki Y25.
//   DB Cargo – Rils 652 (typ pokrewny): plandeka na 18 łukach rurowych, ściany czołowe z dwóch
//   słupów skrajnych i dwóch środkowych oraz ramy pod uszczelkę gumową, blachy 3 mm, listwy
//   boczne na podłodze, 15 uchwytów mocujących na zewnętrznej belce podłużnej każdej strony
//   i 4 uchwyty wewnątrz każdej ściany czołowej, hamulec KE-GP.
// Długość między licami belek czołowych: 19 900 − 2 × 620 mm (długość zderzaka BUFFER_LEN
// z src/components/ciegla_zderzaki/buffer.js – tam SZACUNKOWA) = 18 660 mm.
// Pozostałe wymiary (profile, wysokość ściany, belki boczne, prowadnice, grubość desek) – SZACUNKOWE.
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rivets, weld, plateGeom, beamGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 7.43;   // pół rozstawu czopów skrętu (14 860 / 2)
export const HALF_LEN = 9.33;  // lico belki czołowej: (19 900 − 2 × 620) / 2 – długość zderzaka SZACUNKOWA
export const BUF_Y = 1.03;     // oś zderzaków i haka nad główką szyny (SZACUNKOWE, jak w Res)
export const FLOOR_Y = 1.23;   // góra podłogi nad główką szyny (ZSSK: 1 230 mm)
const PLANK_T = 0.07;          // grubość desek podłogi – SZACUNKOWE (jak Res 675)
const UF_TOP = FLOOR_Y - PLANK_T; // góra ostoi (deski leżą na ostoi)
export const IN_X = 18.53 / 2; // pół długości ładunkowej (ZSSK: 18 530 mm) = lico wewnętrzne ścian czołowych
const IN_Z = 2.66 / 2;         // pół szerokości ładunkowej (ZSSK: 2 660 mm)

// Belka boczna (zewnętrzna belka podłużna) niesie prowadnice osłony i uchwyty mocujące – SZACUNKOWE
const BEAM_Z = [1.335, 1.425];
const BEAM_Y = [UF_TOP, 1.3];
export const RAIL_TOP = 1.38;  // góra prowadnic osłony (osłona wstawiana na tej wysokości) – SZACUNKOWE
const N_LASH = 15;             // uchwyty mocujące na belce bocznej (DB Rils 652)
const LASH_X = (i) => -8.4 + (i * 16.8) / (N_LASH - 1);

// Ostoja (SZACUNKOWE): ostojnice rybie jak w platformach, zewnętrzna ściana środnika z = 1,40
const SOLE_Z = 1.4;
const SOLE_T = 0.012;
const SOLE_FL = [1.22, 1.4];   // półka górna (szeroka – podpiera końce desek)
const SOLE_END = 0.92;         // spód ostojnicy przy końcach (nad wózkami)
const SOLE_MID = 0.62;         // spód ostojnicy w środku („brzuch rybowy”)
const BELLY_X = [4.0, 5.0];
const CROSS_BOT = 0.95;        // spód poprzecznic i belki środkowej (wsporniki hamulca)
const STRINGER_Z = 0.75;       // podłużnice pod deskami (± z)
export const HEAD_X = HALF_LEN - 0.2; // wewnętrzna krawędź belki czołowej
const CROSS_X = [0, 1.9, -1.9, 3.8, -3.8, 5.7, -5.7]; // poprzecznice – SZACUNKOWE

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
const sym = (xs) => [...xs, ...xs.map((x) => -x)];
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

export function buildRils() {
  const g = part('rils');
  slot(g, 'nadwozie', { explode: [0, 0.6, 0] });
  slot(g, 'ostoja', { explode: [0, 0.2, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // osłona przesuwna (plandeka na łukach) – gniazdo na wysokości góry prowadnic
  slot(g, 'oslona', { pos: [0, RAIL_TOP, 0], explode: [0, 1.6, 0] });
  // hamulec zespolony – układ elementów dopasowany przez "uklad" w data/rils.json
  slot(g, 'hamulec', { explode: [0, -0.15, 0] });
  // oznakowanie (napisy i znaki na środnikach ostojnic i belkach czołowych) – położenia w data/rils.json
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= NADWOZIE =======================

export function buildBody() {
  const g = part('nadwozie');
  slot(g, 'podloga', { explode: [0, 0.3, 0] });
  slot(g, 'listwy_boczne', { explode: [0, 0.5, 0] });
  slot(g, 'belka_boczna_1', { explode: [0, 0.35, 0.8] });
  slot(g, 'belka_boczna_2', { rot: [0, Math.PI, 0], explode: [0, 0.35, -0.8] });
  slot(g, 'sciana_czolowa_1', { explode: [0.9, 0.2, 0] });
  slot(g, 'sciana_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.9, 0.2, 0] });
  return g;
}

// Podłoga: deski ułożone w poprzek wagonu (jak w platformach), przykręcone do podłużnic i ostojnic.
// Materiał podłogi Rils nie jest podany w katalogu ZSSK – drewno jak w Res (SZACUNKOWE).
export function buildFloor() {
  const g = part('podloga');
  const n = 124;                        // liczba desek (SZACUNKOWE – szerokość deski ok. 150 mm)
  const pitch = (2 * IN_X) / n;
  const w = pitch - 0.004;              // szczelina między deskami 4 mm
  const len = 2 * IN_Z;
  const light = [], dark = [], heads = [];
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    const x = -IN_X + pitch / 2 + i * pitch;
    const pg = boxGeom(len, PLANK_T - rnd() * 0.002, w, [0, 0, 0], 0.004);
    pg.rotateY(Math.PI / 2);
    pg.translate(x, UF_TOP + PLANK_T / 2 - 0.001, 0);
    (i % 9 === 4 || rnd() < 0.08 ? dark : light).push(pg);
    for (const z of [-1.28, -STRINGER_Z, STRINGER_Z, 1.28]) heads.push({ pos: [x, FLOOR_Y - 0.001, z], dir: [0, 1, 0] });
  }
  merged(light, M.wood, { parent: g });
  merged(dark, M.woodWorn, { parent: g });
  rivets(heads, 0.014, M.bolt, { parent: g });
  return g;
}

// Listwy boczne na podłodze (przy obu bokach): zapobiegają przesuwaniu się ładunku w bok
export function buildSideStrips() {
  const g = part('listwy_boczne');
  const geoms = [];
  const segLen = 2.2;
  for (let x = -IN_X + 0.1; x + segLen < IN_X; x += 2.3) {
    for (const s of [1, -1]) geoms.push(boxGeom(segLen, 0.05, 0.04, [x + segLen / 2, FLOOR_Y + 0.025, s * (IN_Z - 0.03)], 0.004));
  }
  merged(geoms, M.paintDark, { parent: g });
  return g;
}

// Belka boczna (strona +z; druga obrócona o 180°): rura prostokątna na ostojnicy, na niej prowadnice
// osłony; do zewnętrznej ściany przyspawane uchwyty mocujące (dzieci węzła).
export function buildSideBeam(node) {
  const g = part('belka_boczna');
  const P = M.paintBody;
  const [z0, z1] = BEAM_Z, [y0, y1] = BEAM_Y, x = IN_X - 0.005, t = 0.008;
  // rura prostokątna: cztery ścianki wzdłuż całej długości ładunkowej
  merged([
    boxGeom(2 * x, y1 - y0, t, [0, (y0 + y1) / 2, z1 - t / 2], 0.002),
    boxGeom(2 * x, y1 - y0, t, [0, (y0 + y1) / 2, z0 + t / 2], 0.002),
    boxGeom(2 * x, t, z1 - z0 - 2 * t, [0, y1 - t / 2, (z0 + z1) / 2], 0.002),
    boxGeom(2 * x, t, z1 - z0 - 2 * t, [0, y0 + t / 2, (z0 + z1) / 2], 0.002),
  ], P, { parent: g });
  // zaślepki końców
  for (const s of [1, -1]) box(0.008, y1 - y0, z1 - z0, P, { pos: [s * x, (y0 + y1) / 2, (z0 + z1) / 2], parent: g });
  // uchwyty mocujące na zewnętrznej ścianie
  for (const ch of node.children) {
    const k = Number(ch.id.split('_').pop()) - 1;
    slot(g, ch.id, { pos: [LASH_X(k), y1 - 0.03, z1], explode: [0, -0.1, 0.25] });
  }
  return g;
}

// Ściana czołowa (koniec +x; druga obrócona o 180°): blacha 3 mm w obrysie łuku osłony, dwa słupy
// skrajne i dwa środkowe, rama pod uszczelkę gumową wzdłuż łuku; wewnątrz 4 uchwyty mocujące.
const WALL_T = 0.003;
function wallProfile() {
  // obrys w płaszczyźnie (z, y) mieści się pod plandeką (wspólna osłona: szerokosc, sciana, wysokosc) – SZACUNKOWE
  const a = 1.375, yw = RAIL_TOP + 0.09 + 0.7, top = RAIL_TOP + 2.3 - 0.02;
  const c = top - yw, N = 24;
  const pts = [[-a, UF_TOP], [a, UF_TOP], [a, yw]];
  for (let i = 1; i < N; i++) {
    const t = (i / N) * Math.PI;
    pts.push([a * Math.cos(t), yw + c * Math.sin(t)]);
  }
  pts.push([-a, yw]);
  return { pts, a, yw, top, c };
}
export function buildEndWall(node) {
  const g = part('sciana_czolowa');
  const P = M.paintBody;
  const { pts, a, yw, c } = wallProfile();
  const xi = IN_X;                       // lico wewnętrzne blachy
  mesh(plateGeom(pts, xi, xi + WALL_T, (u, v, w) => [w, v, u]), P, { parent: g });
  // słupy: skrajne i środkowe (od strony zewnętrznej blachy), do lica belki czołowej
  const yTop = (z) => yw + c * Math.sqrt(Math.max(0, 1 - (z / a) ** 2)) - 0.08;
  merged([-1.3, -0.62, 0.62, 1.3].map((z) => {
    const y1 = yTop(z);
    return boxGeom(HALF_LEN - xi - WALL_T, y1 - UF_TOP, 0.1, [(xi + WALL_T + HALF_LEN) / 2, (UF_TOP + y1) / 2, z], 0.004);
  }), P, { parent: g });
  // rama pod uszczelkę gumową wzdłuż łuku (od strony wnętrza, wąski pas przy krawędzi)
  const rim = [];
  for (let i = 2; i < pts.length - 2; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1];
    rim.push(beamGeom([xi - 0.006, y0 - 0.02, z0 * 0.99], [xi - 0.006, y1 - 0.02, z1 * 0.99], 0.012, 0.02));
  }
  merged(rim, M.rubber, { parent: g });
  // żebra poziome na zewnętrznej stronie między słupami
  merged([0.35, 0.95].map((dy) => boxGeom(0.02, 0.05, 2 * 1.25, [xi + WALL_T + 0.01, UF_TOP + dy, 0], 0.003)), P, { parent: g });
  // uchwyty mocujące wewnątrz (4 szt.): wspólny uchwyt jest budowany ku +z, więc obrót o −90° wokół y
  const pos = [[-1.0, 1.55], [-0.3, 1.55], [0.3, 1.55], [1.0, 1.55]];
  node.children.forEach((ch, i) => {
    const [z, y] = pos[i] ?? [0, 1.5];
    slot(g, ch.id, { pos: [xi - 0.001, y, z], rot: [0, -Math.PI / 2, 0], explode: [-0.3, 0, 0] });
  });
  return g;
}

// ======================= OSTOJA =======================
const CORNERS = { 1: [1, 1], 2: [1, -1], 3: [-1, 1], 4: [-1, -1] }; // nr narożnika → [sx, sz]

export function buildUnderframe() {
  const g = part('ostoja');
  slot(g, 'ostojnica_1', { explode: [0, 0, 0.6] });
  slot(g, 'ostojnica_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.6] });
  slot(g, 'belka_czolowa_1', { explode: [0.7, 0, 0] });
  slot(g, 'belka_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.7, 0, 0] });
  slot(g, 'belka_skretowa_1', { pos: [PIVOT_X, 0, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_skretowa_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_srodkowa', { explode: [0, -0.3, 0] });
  slot(g, 'poprzecznice', { explode: [0, -0.15, 0] });
  slot(g, 'podluznice', { explode: [0, 0.3, 0] });
  slot(g, 'oslony_przeciwiskrowe', { explode: [0, -0.4, 0] });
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
  // środnik: obrys z „brzuchem” w środku
  const web = [[-HEAD_X, UF_TOP - fl], [HEAD_X, UF_TOP - fl], [HEAD_X, SOLE_END + fl], [x1, SOLE_END + fl],
    [x0, SOLE_MID + fl], [-x0, SOLE_MID + fl], [-x1, SOLE_END + fl], [-HEAD_X, SOLE_END + fl]];
  mesh(plateXY(web, SOLE_Z - SOLE_T, SOLE_Z), P, { parent: g });
  // półka górna (szeroka, podpiera końce desek) i dolna (wzdłuż profilu)
  const zb = [SOLE_Z - 0.1, SOLE_Z];
  merged([
    boxGeom(2 * HEAD_X, fl, SOLE_FL[1] - SOLE_FL[0], [0, UF_TOP - fl / 2, (SOLE_FL[0] + SOLE_FL[1]) / 2], 0.003),
    boxGeom(2 * x0, fl, zb[1] - zb[0], [0, SOLE_MID + fl / 2, (zb[0] + zb[1]) / 2], 0.003),
    boxGeom(HEAD_X - x1, fl, zb[1] - zb[0], [(HEAD_X + x1) / 2, SOLE_END + fl / 2, (zb[0] + zb[1]) / 2], 0.003),
    boxGeom(HEAD_X - x1, fl, zb[1] - zb[0], [-(HEAD_X + x1) / 2, SOLE_END + fl / 2, (zb[0] + zb[1]) / 2], 0.003),
    beamGeom([x0, SOLE_MID + fl / 2, (zb[0] + zb[1]) / 2], [x1, SOLE_END + fl / 2, (zb[0] + zb[1]) / 2], fl, zb[1] - zb[0]),
    beamGeom([-x0, SOLE_MID + fl / 2, (zb[0] + zb[1]) / 2], [-x1, SOLE_END + fl / 2, (zb[0] + zb[1]) / 2], fl, zb[1] - zb[0]),
  ], P, { parent: g });
  // żebra po wewnętrznej stronie środnika (przy poprzecznicach i co ok. 1 m)
  const ribs = [];
  const ribX = [...CROSS_X, ...sym([0.95, 2.85, 4.75, 6.5, 8.0, 8.6])];
  for (const x of ribX) {
    const yb = soleBot(x) + fl, yt = UF_TOP - fl;
    ribs.push(boxGeom(0.01, yt - yb, 0.085, [x, (yb + yt) / 2, SOLE_Z - SOLE_T - 0.0425]));
  }
  merged(ribs, P, { parent: g });
  // spoiny półek ze środnikiem
  weld([-HEAD_X, UF_TOP - fl - 0.003, SOLE_Z - SOLE_T - 0.003], [HEAD_X, UF_TOP - fl - 0.003, SOLE_Z - SOLE_T - 0.003], 0.005, { parent: g });
  weld([-x0, SOLE_MID + fl + 0.003, SOLE_Z - SOLE_T - 0.003], [x0, SOLE_MID + fl + 0.003, SOLE_Z - SOLE_T - 0.003], 0.005, { parent: g });
  // uchwyty do podnoszenia wagonu nad belkami skrętowymi
  for (const sx of [1, -1]) box(0.3, 0.05, 0.03, M.paintDark, { pos: [sx * (PIVOT_X + 0.35), SOLE_END + 0.03, SOLE_Z + 0.016], r: 0.006, parent: g });
  // napisy na środniku – osobne części w grupie „oznakowanie” (data/rils.json)
  return g;
}

// Belka czołowa (koniec +x): skrzynka z blachy czołowej i półek, nakładki pod zderzaki,
// otwór haka; od góry opiera się na niej ściana czołowa.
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
    // nakładka pod płytę zderzaka i żebra za nią
    boxFromTo([xf, HALF_LEN], [BUF_Y - 0.19, Math.min(BUF_Y + 0.19, UF_TOP)], [s * 0.875 - 0.2, s * 0.875 + 0.2], P, { r: 0.004, parent: g });
    merged([-0.12, 0.12].map((dz) => boxGeom(0.18, UF_TOP - y0 - 2 * t, 0.01, [(HEAD_X + xf) / 2, (y0 + UF_TOP) / 2, s * 0.875 + dz])), P, { parent: g });
  }
  // obramowanie otworu haka i gumowa osłona
  const hy = [BUF_Y - 0.1, BUF_Y + 0.08], hz = 0.08;
  merged([
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[1] + 0.015, 0]),
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, hz + 0.015]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, -hz - 0.015]),
  ], P, { parent: g });
  box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, (hy[0] + hy[1]) / 2, 0], r: 0.002, parent: g });
  for (const s of [1, -1]) weld([HEAD_X, y0 + 0.01, s * (SOLE_Z - 0.02)], [HEAD_X, UF_TOP - 0.01, s * (SOLE_Z - 0.02)], 0.006, { parent: g });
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
  // przeciwślizgi (ślizgi boczne od strony pudła)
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
  // przewiązki pod spodem
  const ties = [];
  for (let x = -HEAD_X + 0.9; x < HEAD_X - 0.5; x += 1.5) ties.push(boxGeom(0.08, 0.01, 0.26, [x, y0 - 0.005, 0]));
  merged(ties, P, { parent: g });
  return g;
}

// Poprzecznice: dwuteowniki między belką środkową a ostojnicami
export function buildCrossMembers() {
  const g = part('poprzecznice');
  const P = M.paintBody;
  const z0 = 0.21, z1 = SOLE_Z - SOLE_T, t = 0.012;
  const geoms = [];
  for (const x of CROSS_X) for (const s of [1, -1]) {
    const zc = s * (z0 + z1) / 2, w = z1 - z0;
    geoms.push(boxGeom(0.01, UF_TOP - CROSS_BOT - 2 * t, w, [x, (UF_TOP + CROSS_BOT) / 2, zc], 0.002));
    geoms.push(boxGeom(0.1, t, w, [x, UF_TOP - t / 2, zc], 0.003));
    geoms.push(boxGeom(0.1, t, w, [x, CROSS_BOT + t / 2, zc], 0.003));
  }
  merged(geoms, P, { parent: g });
  for (const x of CROSS_X) for (const s of [1, -1]) {
    weld([x - 0.008, CROSS_BOT + 0.02, s * (z1 - 0.004)], [x - 0.008, UF_TOP - 0.02, s * (z1 - 0.004)], 0.005, { parent: g });
  }
  return g;
}

// Podłużnice: ceowniki pod deskami podłogi (podparcie desek między ostojnicami a belką środkową)
export function buildStringers() {
  const g = part('podluznice');
  const P = M.paintBody;
  const y0 = 1.1, t = 0.008;
  const geoms = [];
  for (const s of [1, -1]) {
    const z = s * STRINGER_Z;
    geoms.push(boxGeom(2 * HEAD_X, UF_TOP - y0, t, [0, (UF_TOP + y0) / 2, z], 0.002));
    geoms.push(boxGeom(2 * HEAD_X, t, 0.06, [0, UF_TOP - t / 2, z], 0.002));
    geoms.push(boxGeom(2 * HEAD_X, t, 0.06, [0, y0 + t / 2, z], 0.002));
  }
  merged(geoms, P, { parent: g });
  return g;
}

// Osłony przeciwiskrowe: blachy nad hamowanymi kołami (podłoga palna – GCU Zał. 10 pkt 4.6),
// zawieszone na wieszakach pod podłużnicami (nie bezpośrednio pod podłogą)
export function buildSparkGuards() {
  const g = part('oslony_przeciwiskrowe');
  const plates = [], hangers = [];
  const y = 1.0, t = 0.004;
  for (const px of [PIVOT_X, -PIVOT_X]) for (const ax of [0.9, -0.9]) for (const s of [1, -1]) {
    const x = px + ax, zc = s * 0.72;
    plates.push(boxGeom(0.84, t, 0.38, [x, y, zc], 0.002));
    // zagięte krawędzie (usztywnienie)
    plates.push(boxGeom(0.84, 0.03, t, [x, y - 0.013, zc - 0.19], 0.001));
    plates.push(boxGeom(0.84, 0.03, t, [x, y - 0.013, zc + 0.19], 0.001));
    for (const dx of [-0.32, 0.32]) hangers.push(boxGeom(0.03, 1.1 - y - t / 2, 0.008, [x + dx, (1.1 + y + t / 2) / 2, s * (STRINGER_Z - 0.008)], 0.002));
  }
  merged(plates, M.paintDark, { parent: g });
  merged(hangers, M.paintDark, { parent: g });
  return g;
}

// Wszystkie buildery, których potrzebuje Rils (wagon + wspólne podzespoły)
export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...coverBuilders,
  ...markingBuilders,
  rils: buildRils,
  nadwozie_rils: buildBody,
  podloga_rils: buildFloor,
  listwy_boczne_rils: buildSideStrips,
  belka_boczna_rils: buildSideBeam,
  sciana_czolowa_rils: buildEndWall,
  ostoja_rils: buildUnderframe,
  ostojnica_rils: buildSoleBar,
  belka_czolowa_rils: buildHeadstock,
  belka_skretowa_rils: buildBolster,
  belka_srodkowa_rils: buildCenterSill,
  poprzecznice_rils: buildCrossMembers,
  podluznice_rils: buildStringers,
  oslony_przeciwiskrowe_rils: buildSparkGuards,
};
