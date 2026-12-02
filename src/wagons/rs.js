// Wagon Rs (czteroosiowa platforma z kłonicami obrotowymi i opuszczanymi burtami czołowymi,
// BEZ burt bocznych) – nadwozie (podłoga, burty czołowe), ostoja i rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
// Wzorzec kodu: src/wagons/res.js (skopiowany i dostosowany – bez importu z res.js).
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/rs.json):
//   UIC 571-2 typ 1 „R(e)s” (Wikipedia: Flat wagon), BDŽ Cargo Rgs: długość ze zderzakami 19 900 mm,
//   rozstaw czopów skrętu 14 860 mm (Rail Cargo Group Rs: 14 600 mm – inna odmiana).
//   DB Cargo Rs 684: długość ładunkowa między burtami czołowymi 18 500 mm, szerokość ładunkowa 2 774 mm,
//   wysokość ładunkowa (podłoga nad główką szyny) 1 235 mm, deski sosnowe 70 × 180 mm,
//   8 kłonic obrotowych na stronę, 2 kłonice opuszczane przed każdą burtą czołową,
//   burta czołowa opuszczona – 38 mm nad podłogą, bez burt bocznych.
//   DB Cargo Rs 686.0: szerokość między kłonicami obrotowymi 2 770 mm; bez kłonic poprzecznych.
//   Rail Cargo Group Rs: kłonice co 2 188 mm (7 × 2 188 = 15 316 mm), wysokość całkowita 2 600–2 865 mm.
// Długość między licami belek czołowych: 19 900 − 2 × 620 mm (długość zderzaka BUFFER_LEN
// z src/components/ciegla_zderzaki/buffer.js – tam SZACUNKOWA) = 18 660 mm.
// Pozostałe wymiary (profile ostoi, wysokość burt czołowych, zawiasy, kieszenie) – SZACUNKOWE.
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rod, bolts, rivets, weld, ringGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { cfg, layout } from '../components/hamulec/config.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 7.43;   // pół rozstawu czopów skrętu (14 860 / 2)
export const HALF_LEN = 9.33;  // lico belki czołowej: (19 900 − 2 × 620) / 2 – długość zderzaka SZACUNKOWA
export const BUF_Y = 1.03;     // oś zderzaków i haka nad główką szyny (SZACUNKOWE, jak w Eaos)
export const FLOOR_Y = 1.235;  // góra podłogi nad główką szyny (DB Cargo Rs 684: wysokość ładunkowa 1 235 mm)
const PLANK_T = 0.07;          // grubość desek podłogi (DB Cargo Rs 684: 70 mm)
const PLANK_W = 0.18;          // szerokość desek (DB Cargo Rs 684: 180 mm)
const UF_TOP = FLOOR_Y - PLANK_T; // góra ostoi (deski leżą na ostoi)
const IN_X = 18.5 / 2;         // pół długości ładunkowej między burtami czołowymi (18 500 mm)
const IN_Z = 2.774 / 2;        // pół szerokości ładunkowej (DB Cargo Rs 684: 2 774 mm)
const WALL_H = 0.5;            // wysokość burt czołowych nad podłogą (SZACUNKOWE)
const DROP_GAP = 0.038;        // burta czołowa opuszczona: 38 mm nad podłogą (DB Cargo Rs 684)

// Ostoja (SZACUNKOWE): ostojnice rybowe (głębsze w środku).
// Zewnętrzna ściana środnika dobrana tak, żeby wewnętrzne ścianki słupków kłonic były
// ok. 2 780 mm od siebie (DB Rs 686.0: 2 770 mm między kłonicami obrotowymi).
const SOLE_Z = 1.37;           // zewnętrzna powierzchnia środnika ostojnicy (SZACUNKOWE)
const SOLE_T = 0.012;          // grubość środnika
const SOLE_FL = [SOLE_Z - 0.18, SOLE_Z]; // półka górna (szeroka – podpiera końce desek)
const SOLE_END = 0.92;         // spód ostojnicy przy końcach (nad wózkami)
const SOLE_MID = 0.62;         // spód ostojnicy w środku („brzuch rybowy”)
const BELLY_X = [4.0, 5.0];    // początek i koniec skosu ostojnicy (od środka wagonu)
const CROSS_BOT = 0.95;        // spód poprzecznic i belki środkowej (wsporniki hamulca)
const STRINGER_Z = 0.75;       // podłużnice pod deskami (± z)
export const HEAD_X = HALF_LEN - 0.2; // wewnętrzna krawędź belki czołowej
const POCKET_Y = UF_TOP - 0.02; // górna krawędź kieszeni kłonic (SZACUNKOWE)

// Kłonice obrotowe: 8 na stronę co 2 188 mm, symetrycznie względem środka (Rail Cargo Group Rs)
const STAKE_PITCH = 2.188;
const STAKE_X = Array.from({ length: 8 }, (_, k) => (3.5 - k) * STAKE_PITCH); // od końca +x do −x
const STAKE_TOP = 2.6;         // góra słupków nad główką szyny (RCG Rs: wysokość całkowita od 2 600 mm)
// Kłonice czołowe (opuszczane, przed burtą czołową): kieszenie na licu belki czołowej.
// z – między płytą zderzaka a poręczą pionową na belce czołowej (SZACUNKOWE).
const END_STAKE_Z = 1.148;
const END_STAKE_TOP = FLOOR_Y + WALL_H + 0.1; // 100 mm ponad burtę czołową (SZACUNKOWE)

// Burta czołowa: oś zawiasów nad licem belki czołowej
const END_HX = HALF_LEN - 0.005;
const EXI = IN_X + 0.002 - END_HX; // wewnętrzna powierzchnia blachy (lokalnie, ujemna)
// Oś zawiasów tak, żeby opuszczona burta (obrót o 90° na zewnątrz) leżała wierzchem 38 mm
// nad podłogą: wierzch opuszczonej burty = HINGE_Y + |EXI|
const HINGE_Y = FLOOR_Y + DROP_GAP + EXI;
const EZ = IN_Z;               // pół szerokości burty czołowej (= szerokość podłogi)
const END_HINGE_Z = 0.45;      // zawiasy burty czołowej ± z (między hakiem a zderzakami, SZACUNKOWE)
const YB = -0.025;             // dolna krawędź burty (lokalnie)
const YT = FLOOR_Y + WALL_H - HINGE_Y; // górna krawędź burty (lokalnie)

// Poprzecznice pod kłonicami (bez tych nad wózkami)
const CROSS_X = [0, ...STAKE_X.filter((x) => Math.abs(x) < PIVOT_X - 1.5)].sort((a, b) => a - b);

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
const sym = (xs) => [...xs, ...xs.map((x) => -x)];
// spód ostojnicy w danym miejscu (profil rybowy)
const soleBot = (x) => {
  const a = Math.abs(x);
  if (a <= BELLY_X[0]) return SOLE_MID;
  if (a >= BELLY_X[1]) return SOLE_END;
  return SOLE_MID + ((a - BELLY_X[0]) / (BELLY_X[1] - BELLY_X[0])) * (SOLE_END - SOLE_MID);
};

// ---------- Pomocnicze bryły ----------

// Płaska blacha o obrysie [[x, y], ...] w płaszczyźnie xy, grubość od z0 do z1
function plateXY(outline, z0, z1) {
  const sh = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false });
  g.translate(0, 0, z0);
  return g;
}

// Belka prostokątna między punktami a i b (przekrój w × d), np. skośna półka ostojnicy
function beamGeom(a, b, w, d) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.BoxGeometry(w, A.distanceTo(B), d);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

// ======================= WAGON =======================

export function buildRs() {
  const g = part('rs');
  slot(g, 'nadwozie', { explode: [0, 1.3, 0] });
  slot(g, 'ostoja', { explode: [0, 0.5, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // hamulec zespolony – układ elementów dopasowany przez "uklad" w data/rs.json
  slot(g, 'hamulec', { explode: [0, -0.15, 0] });
  // oznakowanie (napisy i znaki) – położenia w data/rs.json (wspólny moduł src/components/oznakowanie).
  // Znaki boczne na środniku ostojnicy między kieszeniami kłonic; znak kontrolny na burcie czołowej
  // (lico belki czołowej zajmują zderzaki, kieszenie kłonic czołowych i poręcze).
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= NADWOZIE =======================

export function buildBody() {
  const g = part('nadwozie');
  slot(g, 'podloga', { explode: [0, 0.35, 0] });
  // burty czołowe opuszczane na zewnątrz (obrót o 90° wokół zawiasu nad belką czołową)
  slot(g, 'burta_czolowa_1', { pos: [END_HX, HINGE_Y, 0], explode: [0.9, 0.3, 0], removeRot: [0, 0, -Math.PI / 2] });
  slot(g, 'burta_czolowa_2', { pos: [-END_HX, HINGE_Y, 0], rot: [0, Math.PI, 0], explode: [-0.9, 0.3, 0], removeRot: [0, 0, -Math.PI / 2] });
  return g;
}

// Podłoga: deski sosnowe 70 × 180 mm (DB Cargo Rs 684) ułożone w poprzek wagonu (SZACUNKOWE –
// kierunek jak w Res 675), przykręcone śrubami z łbami grzybkowymi do podłużnic i półek ostojnic.
export function buildFloor() {
  const g = part('podloga');
  const n = Math.round((2 * IN_X) / PLANK_W); // 103 deski
  const pitch = (2 * IN_X) / n;
  const w = pitch - 0.004;              // szczelina między deskami 4 mm
  const len = 2 * IN_Z;
  const light = [], dark = [], heads = [];
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    const x = -IN_X + pitch / 2 + i * pitch;
    // deska: długość wzdłuż z; geometria budowana wzdłuż x i obracana, żeby słoje szły wzdłuż deski
    const pg = boxGeom(len, PLANK_T - rnd() * 0.002, w, [0, 0, 0], 0.004);
    pg.rotateY(Math.PI / 2);
    pg.translate(x, UF_TOP + PLANK_T / 2 - 0.001, 0);
    (i % 7 === 3 || rnd() < 0.08 ? dark : light).push(pg);
    for (const z of [-(SOLE_Z - 0.09), -STRINGER_Z, STRINGER_Z, SOLE_Z - 0.09]) heads.push({ pos: [x, FLOOR_Y - 0.001, z], dir: [0, 1, 0] });
  }
  merged(light, M.wood, { parent: g });
  merged(dark, M.woodWorn, { parent: g });
  // łby śrub mocujących deski (grzybkowe, prawie płaskie)
  rivets(heads, 0.014, M.bolt, { parent: g });
  return g;
}

// Tuleja (kolanko zawiasu) wzdłuż osi z – z otworem na sworzeń
function knuckleGeomZ(len, r1 = 0.0125, r2 = 0.024) {
  return ringGeom(r1, r2, -len / 2, len / 2, 24);
}

// Burta czołowa (koniec +x; druga obrócona o 180°). Początek: oś zawiasów nad belką czołową.
// Blacha od strony ładunku (−x), ramy na zewnątrz do x = −0,03. W narożnikach oporki, którymi
// burta opiera się o kłonice czołowe (to one trzymają ją w pionie – DB Cargo Rs 684).
export function buildEndPanel(node) {
  const g = part('burta_czolowa');
  const P = M.paintBody;
  const xo = -0.03, t = 0.004;
  const ids = new Set(node.children.map((c) => c.id));
  for (const [id, z] of [['zawias_1', END_HINGE_Z], ['zawias_2', -END_HINGE_Z]]) {
    if (ids.has(id)) slot(g, id, { pos: [0, 0, z], explode: [0.2, -0.15, 0] });
  }
  boxFromTo([EXI, EXI + t], [YB + 0.01, YT - 0.01], [-EZ, EZ], P, { r: 0.002, parent: g });
  const frame = [
    boxGeom(xo - EXI, 0.06, 2 * EZ, [(EXI + xo) / 2, YT - 0.03, 0], 0.006),
    boxGeom(xo - EXI, YT - YB, 0.05, [(EXI + xo) / 2, (YB + YT) / 2, EZ - 0.025], 0.005),
    boxGeom(xo - EXI, YT - YB, 0.05, [(EXI + xo) / 2, (YB + YT) / 2, -EZ + 0.025], 0.005),
  ];
  // rama dolna – przerwana przy zawiasach
  const cuts = [-EZ + 0.05, -END_HINGE_Z - 0.08, -END_HINGE_Z + 0.08, END_HINGE_Z - 0.08, END_HINGE_Z + 0.08, EZ - 0.05];
  for (let k = 0; k < cuts.length; k += 2) {
    const [a, b] = [cuts[k], cuts[k + 1]];
    frame.push(boxGeom(xo - EXI, 0.05, b - a, [(EXI + xo) / 2, YB + 0.025, (a + b) / 2], 0.005));
  }
  merged(frame, P, { parent: g });
  // użebrowanie: profile kapeluszowe pionowe i listwa pozioma
  const ribs = [];
  for (const z of [-0.95, -0.2, 0.2, 0.95]) {
    const y0 = YB + 0.05, y1 = YT - 0.06, xc = EXI + t;
    ribs.push(boxGeom(0.004, y1 - y0, 0.06, [xo - 0.004, (y0 + y1) / 2, z]));
    ribs.push(boxGeom(xo - 0.004 - xc, y1 - y0, 0.004, [(xc + xo - 0.004) / 2, (y0 + y1) / 2, z - 0.03]));
    ribs.push(boxGeom(xo - 0.004 - xc, y1 - y0, 0.004, [(xc + xo - 0.004) / 2, (y0 + y1) / 2, z + 0.03]));
  }
  ribs.push(boxGeom(0.03, 0.04, 2 * EZ - 0.1, [xo - 0.015, (YB + YT) / 2, 0], 0.004));
  merged(ribs, P, { parent: g });
  weld([xo - 0.003, YT - 0.062, -EZ + 0.05], [xo - 0.003, YT - 0.062, EZ - 0.05], 0.004, { parent: g });
  // oporki przy kłonicach czołowych (z = ±END_STAKE_Z): klocek od ramy do słupka kłonicy (5 mm luzu)
  const stopX1 = (HALF_LEN + 0.02 - END_HX) - 0.005; // zewnętrzna ścianka słupka – 5 mm
  for (const sz of [1, -1]) {
    box(stopX1 - xo, 0.06, 0.12, M.paintDark, { pos: [(xo + stopX1) / 2, YT - 0.12, sz * END_STAKE_Z], r: 0.005, parent: g });
    weld([xo - 0.002, YT - 0.153, sz * END_STAKE_Z - 0.06], [xo - 0.002, YT - 0.153, sz * END_STAKE_Z + 0.06], 0.004, { parent: g });
  }
  // biała tabliczka z oznaczeniem
  box(0.003, 0.08, 0.2, M.paintWhite, { pos: [xo - 0.002, (YB + YT) / 2 + 0.1, -0.6], r: 0.001, parent: g });
  return g;
}

// Zawias burty czołowej (oś wzdłuż z). Początek: oś zawiasu.
export function buildEndHinge() {
  const g = part('zawias_burty_czolowej');
  mesh(knuckleGeomZ(0.11), M.paintDarkRound, { parent: g });
  merged([
    boxGeom(0.045, 0.03, 0.1, [-0.022, 0.012, 0], 0.005),
    boxGeom(0.01, 0.24, 0.1, [-0.035, 0.14, 0], 0.003),
  ], M.paintDark, { parent: g });
  bolts([[0.09, -0.03], [0.09, 0.03], [0.2, -0.03], [0.2, 0.03]].map(([y, z]) => ({ pos: [-0.03, y, z], dir: [1, 0, 0] })), 0.012, M.bolt, { parent: g, stick: 0 });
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
  slot(g, 'klonice_1', { explode: [0, 0.2, 1.0] });
  slot(g, 'klonice_2', { rot: [0, Math.PI, 0], explode: [0, 0.2, -1.0] });
  slot(g, 'klonice_czolowe_1', { explode: [1.0, 0.2, 0] });
  slot(g, 'klonice_czolowe_2', { rot: [0, Math.PI, 0], explode: [-1.0, 0.2, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Ostojnica (strona +z): dwuteownik spawany o zmiennej wysokości (rybowy) – środnik, półki,
// żebra, uchwyty do podnoszenia nad belkami skrętowymi. Bez uch zawiasów (Rs nie ma burt bocznych).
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
  // żebra po wewnętrznej stronie środnika (przy poprzecznicach i między kłonicami)
  const ribs = [];
  const ribX = [...CROSS_X, ...sym([2.188, 4.376, 6.2, 6.6, 8.3, 8.8])];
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
  // napisy na środniku – osobne części w grupie „oznakowanie” (data/rs.json)
  return g;
}

// Belka czołowa (koniec +x): skrzynka z blachy czołowej i półek, nakładki pod zderzaki,
// otwór haka, ucha zawiasów burty czołowej na górnej krawędzi.
// Kieszenie kłonic czołowych są osobną częścią (klonice_czolowe).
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
  // ucha zawiasów burty czołowej ze sworzniami (oś wzdłuż z)
  const lugH = HINGE_Y + 0.03 - UF_TOP;
  const lugs = [];
  for (const s of [1, -1]) for (const d of [-0.062, 0.062]) {
    lugs.push(boxGeom(0.05, lugH, 0.012, [END_HX, UF_TOP + lugH / 2, s * END_HINGE_Z + d], 0.003));
  }
  merged(lugs, M.paintDark, { parent: g });
  for (const s of [1, -1]) {
    cylinder(0.011, 0.15, M.steelMachined, { axis: 'z', pos: [END_HX, HINGE_Y, s * END_HINGE_Z], seg: 12, parent: g });
    for (const d of [-0.07, 0.07]) cylinder(0.017, 0.004, M.steelRaw, { axis: 'z', pos: [END_HX, HINGE_Y, s * END_HINGE_Z + d], seg: 14, parent: g });
  }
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

// Poprzecznice: dwuteowniki między belką środkową a ostojnicami, pod kłonicami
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
  const y0 = UF_TOP - 0.08, t = 0.008;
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
  const y = 1.0, t = 0.004, yTop = UF_TOP - 0.08;
  for (const px of [PIVOT_X, -PIVOT_X]) for (const ax of [0.9, -0.9]) for (const s of [1, -1]) {
    const x = px + ax, zc = s * 0.72;
    plates.push(boxGeom(0.84, t, 0.38, [x, y, zc], 0.002));
    // zagięte krawędzie (usztywnienie)
    plates.push(boxGeom(0.84, 0.03, t, [x, y - 0.013, zc - 0.19], 0.001));
    plates.push(boxGeom(0.84, 0.03, t, [x, y - 0.013, zc + 0.19], 0.001));
    for (const dx of [-0.32, 0.32]) hangers.push(boxGeom(0.03, yTop - y - t / 2, 0.008, [x + dx, (yTop + y + t / 2) / 2, s * (STRINGER_Z - 0.008)], 0.002));
  }
  merged(plates, M.paintDark, { parent: g });
  merged(hangers, M.paintDark, { parent: g });
  return g;
}

// Kłonice obrotowe jednej strony (strona +z): kieszenie na ostojnicy, co 2 188 mm
export function buildStakeGroup(node) {
  const g = part('klonice');
  for (const ch of node.children) {
    const k = Number(ch.id.split('_').pop()) - 1; // klonica_1 przy końcu +x
    slot(g, ch.id, { pos: [STAKE_X[k], POCKET_Y, SOLE_Z], explode: [0, 0.1, 0.3] });
  }
  return g;
}

// Kłonice czołowe jednego końca (koniec +x): 2 kłonice opuszczane w kieszeniach na licu belki
// czołowej, przed burtą czołową. Lokalne +z kłonicy = na zewnątrz wagonu (+x) → obrót o 90°.
export function buildEndStakeGroup(node) {
  const g = part('klonice_czolowe');
  for (const ch of node.children) {
    const sz = ch.id.endsWith('_1') ? 1 : -1;
    slot(g, ch.id, { pos: [HALF_LEN, POCKET_Y, sz * END_STAKE_Z], rot: [0, Math.PI / 2, 0], explode: [0.3, 0.1, 0] });
  }
  return g;
}

// ======================= HAMULEC POSTOJOWY =======================
// Rs: hamulec postojowy (tylko w części wagonów) obsługiwany z ziemi (DB Cargo Rs 684 / Rs 686.0),
// działa na jeden wózek – koło ręczne przy ostojnicy, a nie na ścianie czołowej jak we wspólnym
// module. Ten builder zastępuje wspólny "hamulec_reczny" tylko dla Rs (położenia SZACUNKOWE;
// koło między ostatnią kłonicą a wózkiem 2, jak na zdjęciu Rail Cargo Group Rs).
const HB = { x: -5.85, y: 0.74, z: SOLE_Z + 0.16, R: 0.2 };

export function buildHandBrakeRs(node) {
  const g = part('hamulec_reczny');
  const lay = layout(cfg(node));
  const { x, y, z, R } = HB;
  // koło ręczne w płaszczyźnie xy (oś wzdłuż z – do obsługi z ziemi)
  mesh(new THREE.TorusGeometry(R, 0.014, 10, 48), M.paintDark, { pos: [x, y, z], parent: g });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    rod([x, y, z], [x + Math.cos(a) * R, y + Math.sin(a) * R, z], 0.01, M.paintDark, { seg: 8, parent: g });
  }
  cylinder(0.035, 0.06, M.paintDark, { axis: 'z', pos: [x, y, z], parent: g });
  // rękojeść obrotowa na wieńcu
  cylinder(0.012, 0.08, M.paintRed, { axis: 'z', pos: [x + R, y, z + 0.04], seg: 10, parent: g });
  // wałek koła i łożysko na wsporniku
  cylinder(0.018, z - SOLE_Z + 0.05, M.steelRaw, { axis: 'z', pos: [x, y, (z + SOLE_Z - 0.05) / 2], seg: 12, parent: g });
  box(0.09, 0.09, 0.05, M.paintDark, { pos: [x, y, SOLE_Z + 0.045], r: 0.01, parent: g });
  // wspornik przyspawany do środnika ostojnicy
  boxFromTo([x - 0.045, x + 0.045], [y - 0.05, SOLE_END + 0.1], [SOLE_Z + 0.001, SOLE_Z + 0.017], M.paintDark, { r: 0.004, parent: g });
  // przekładnia (skrzynka) za wspornikiem, pod ostojnicą
  box(0.14, 0.12, 0.07, M.paintDark, { pos: [x, y, SOLE_Z - 0.04], r: 0.012, parent: g });
  // cięgło do dźwigni stałej hamulca
  const p0 = [x, y, SOLE_Z - 0.08];
  const p1 = [x + 0.15, 0.78, lay.hb.leverZ];
  const p2 = [lay.lever2X, lay.leverY, lay.hb.leverZ];
  rod(p0, p1, 0.013, M.steelRaw, { seg: 10, parent: g });
  rod(p1, p2, 0.013, M.steelRaw, { seg: 10, parent: g });
  mesh(new THREE.SphereGeometry(0.02, 10, 8), M.steelRaw, { pos: p1, parent: g });
  // tabliczka (biała) obok koła – na niej znak hamulca ręcznego (oznakowanie/hamulec_reczny).
  // Po stronie −x od wspornika koła (po stronie +x jest kieszeń kłonicy) – SZACUNKOWE
  box(0.15, 0.15, 0.004, M.paintWhite, { pos: [x - 0.23, 1.03, SOLE_Z + 0.003], r: 0.002, parent: g });
  return g;
}

// Wszystkie buildery, których potrzebuje Rs (wagon + wspólne podzespoły)
export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...markingBuilders,
  hamulec_reczny: buildHandBrakeRs, // zastępuje wspólny (koło przy ostojnicy, obsługa z ziemi)
  rs: buildRs,
  nadwozie_rs: buildBody,
  podloga_rs: buildFloor,
  burta_czolowa_rs: buildEndPanel,
  zawias_burty_czolowej_rs: buildEndHinge,
  ostoja_rs: buildUnderframe,
  ostojnica_rs: buildSoleBar,
  belka_czolowa_rs: buildHeadstock,
  belka_skretowa_rs: buildBolster,
  belka_srodkowa_rs: buildCenterSill,
  poprzecznice_rs: buildCrossMembers,
  podluznice_rs: buildStringers,
  oslony_przeciwiskrowe_rs: buildSparkGuards,
  klonice_rs: buildStakeGroup,
  klonice_czolowe_rs: buildEndStakeGroup,
};
