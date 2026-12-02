// Wagon Rgns (czteroosiowa platforma z kłonicami obrotowymi, zaczepami kontenerowymi w podłodze
// i opuszczanymi burtami czołowymi, bez burt bocznych) – podłoga, burty czołowe, ostoja, kłonice,
// zaczepy kontenerowe i rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/rgns.json):
//   TŽV Gredelj – broszura Rgns-z (K), typ 1 wg UIC 571-2: długość ze zderzakami 19 900 mm,
//   oś zderzaków 1 060 mm i oś urządzenia cięgłowego 1 045 mm nad główką szyny, wysokość podłogi
//   1 235 mm, długość ładunkowa 18 500 mm, szerokość ładunkowa 2 700 mm, wysokość burt czołowych
//   520 mm, odległość między kłonicami 2 740 mm, rozstaw osi wózka 1 800 mm, rozstaw maźnic 2 000 mm.
//   BDŽ Cargo – Rgs: rozstaw czopów skrętu 14 860 mm, 16 kłonic obrotowych (8 na stronę),
//   2 uchylne burty czołowe, podłoga drewniana na konstrukcji stalowej, ręczne urządzenia
//   do mocowania kontenerów (10', 20', 30', 40') w podłodze.
//   William Cook Intermodal – wymiary kontenerów ISO (rozstaw naroży 20' – 5 853 mm, 30' – 8 918 mm,
//   40' – 11 985 mm; długości 6 058 / 9 125 / 12 192 mm).
// Lico belki czołowej: (19 900 − 2 × 620 mm) / 2 – długość zderzaka 620 mm z src/components/
// ciegla_zderzaki/buffer.js (tam SZACUNKOWA).
// Pozostałe wymiary (profile ostoi, grubość desek, rozmieszczenie kłonic i zaczepów, zawiasy,
// zamknięcia, hamulec ręczny) – SZACUNKOWE, do sprawdzenia.
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rod, bolts, rivets, weld, inheritedParam, ringGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';
import { cfg as brakeCfg, layout as brakeLayout } from '../components/hamulec/config.js';

export const PIVOT_X = 7.43;    // pół rozstawu czopów skrętu (14 860 / 2, BDŽ Cargo Rgs)
export const HALF_LEN = 9.33;   // lico belki czołowej (patrz nagłówek, długość zderzaka SZACUNKOWA)
export const BUF_Y = 1.06;      // oś zderzaków (Gredelj: 1 060 mm)
export const FLOOR_Y = 1.235;   // góra podłogi (Gredelj: 1 235 mm)
const PLANK_T = 0.06;           // grubość desek (SZACUNKOWE)
const UF_TOP = FLOOR_Y - PLANK_T; // góra ostoi = spód desek
const IN_X = 18.5 / 2;          // pół długości ładunkowej (Gredelj, BDŽ: 18 500 mm)
const DECK_Z = 2.7 / 2;         // pół szerokości ładunkowej (Gredelj: 2 700 mm)
const SOLE_Z = DECK_Z;          // zewnętrzna ściana środnika ostojnicy = brzeg podłogi (SZACUNKOWE)
const SOLE_T = 0.012;           // grubość środnika (SZACUNKOWE)
const FLANGE_IN = 1.18;         // wewnętrzna krawędź półek ostojnicy (SZACUNKOWE)
export const HEAD_X = HALF_LEN - 0.11; // wewnętrzna ściana belki czołowej (SZACUNKOWE)
const STRINGER_Z = 0.62;        // podłużnice pod podłogą (SZACUNKOWE)
const MOUNT_Y = 1.05;           // spód poprzecznic i podłużnic (tu wiszą elementy hamulca)
const CROSS_X = [-4.5, -1.5, 1.5, 4.5]; // poprzecznice zwykłe (SZACUNKOWE)

// Kłonice: kieszeń na zewnętrznej ścianie ostojnicy. Wewnętrzna ściana słupka wypada na
// z = SOLE_Z + 0,02 = 1,37 m, czyli odległość między kłonicami 2 740 mm (Gredelj).
const POCKET_Y = 1.16;          // górna krawędź kieszeni (SZACUNKOWE)
const STAKE_H = 1.5;            // wysokość słupka nad kieszenią (SZACUNKOWE, z wyglądu na zdjęciach)
const STAKE_X = [8.05, 5.75, 3.45, 1.15, -1.15, -3.45, -5.75, -8.05]; // 8 na stronę, co 2,3 m (SZACUNKOWE)

// Burty czołowe (wysokość 520 mm nad podłogą – Gredelj); oś zawiasów nad licem belki czołowej
const HINGE_Y = FLOOR_Y - 0.035; // oś zawiasów (SZACUNKOWE)
const WALL_H = 0.52;
const END_HX = HALF_LEN - 0.005;
const EZ = 1.33;                // pół szerokości burty czołowej (SZACUNKOWE)
const EXI = IN_X + 0.002 - END_HX; // wewnętrzna powierzchnia blachy (lokalnie)
const EXO = -0.03;              // zewnętrzna krawędź ramy (lokalnie)
const YB = -0.025;              // dolna krawędź burty (lokalnie)
const YT = FLOOR_Y + WALL_H - HINGE_Y; // górna krawędź burty (lokalnie)
const END_HINGE_Z = 0.45;       // zawiasy ± z (między hakiem a zderzakami)
// Zamknięcie burty czołowej: rygiel wzdłuż z na zewnętrznej stronie burty, wchodzi w gniazdo
// na słupku narożnym belki czołowej (SZACUNKOWE – konstrukcja zależy od producenta)
const LOCK = { x: -0.012, y: 0.3, r: 0.011 };

// Zaczepy kontenerowe – rozmieszczenie wyliczone jak w Sgs (wymiary ISO, William Cook);
// źródła nie podają rozmieszczenia na Rgns (SZACUNKOWE). Rozstaw poprzeczny 2 259 mm (ISO 1161,
// SZACUNKOWE). Wszystkie składane – „ręczne urządzenia w podłodze” (BDŽ Cargo), żeby podłoga
// była płaska dla innych ładunków. Płyta oporowa na poziomie podłogi (SZACUNKOWE).
const SPIG_Z = 2.259 / 2;
const SPIG_Y = FLOOR_Y;
const C20 = (6.058 - 5.853) / 2;  // od końca kontenera 20' do środka otworu naroża
const GAP = 12.192 - 2 * 6.058;   // odstęp dwóch 20' w miejscu 40' (76 mm)
const X_MID20 = 5.853 / 2;                    // 20' w środku (układ 3 × 20')
const X_OUT20 = 6.058 / 2 + GAP + C20;        // wewnętrzne naroża skrajnych 20' (3 × 20')
const X_END = X_OUT20 + 5.853;                // skrajne naroża (3 × 20', 2 × 30', 40' + 20')
const X_CEN = X_END - 8.918;                  // wewnętrzne naroża 2 × 30'
const X_40 = 11.985 / 2;                      // naroża 40'
const XS = [X_END, X_40, X_OUT20, X_MID20, X_CEN];
export const ZACZEPY_X = [...XS, ...XS.slice().reverse().map((x) => -x)];
const HOLE = 0.15;  // pół długości otworu w podłodze wokół zaczepu (SZACUNKOWE)
const STRIP = 0.2;  // pół szerokości stalowej listwy podłogi przy zaczepie (SZACUNKOWE)
const HOLE_Z = 0.9; // otwór w podłodze od z = 0,9 m na zewnątrz (SZACUNKOWE)
const SPIG_CUTS = ZACZEPY_X.map((x) => [x - 0.16, x + 0.16]);

// Ostojnica rybia: spód 0,95 m nad wózkami, 0,72 m w środku (SZACUNKOWE)
const BELLY = { yEnd: 0.95, yMid: 0.72, x0: 3.8, x1: 5.5 };
function soleBottom(x) {
  const a = Math.abs(x);
  if (a >= BELLY.x1) return BELLY.yEnd;
  if (a <= BELLY.x0) return BELLY.yMid;
  const t = (a - BELLY.x0) / (BELLY.x1 - BELLY.x0);
  return BELLY.yMid + (BELLY.yEnd - BELLY.yMid) * (1 - Math.cos(t * Math.PI)) / 2;
}

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
// Scala przedziały [a, b]
function mergeRanges(list) {
  const r = list.map((p) => [...p]).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const p of r) {
    if (out.length && p[0] <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], p[1]);
    else out.push(p);
  }
  return out;
}
// Odcinek [a, b] pomniejszony o wycięcia
function subtractRanges([a, b], cuts) {
  const out = [];
  let x = a;
  for (const [c0, c1] of mergeRanges(cuts)) {
    if (c1 <= x || c0 >= b) continue;
    if (c0 > x) out.push([x, c0]);
    x = Math.max(x, c1);
  }
  if (x < b) out.push([x, b]);
  return out.filter(([p, q]) => q - p > 0.005);
}

// ---------- Pomocnicze bryły ----------

// Płaska blacha o obrysie 2D (z otworami) wyciągnięta na grubość w0..w1 i przeniesiona do 3D
function plateGeom(outline, w0, w1, map, holes = []) {
  const sh = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const [u, v, r] of holes) {
    const h = new THREE.Path();
    h.absarc(u, v, r, 0, Math.PI * 2, true);
    sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: w1 - w0, bevelEnabled: false, curveSegments: 16 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = map(p.getX(i), p.getY(i), p.getZ(i) + w0);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// Belka prostokątna między punktami a i b (przekrój w × d)
function beamGeom(a, b, w, d) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.BoxGeometry(w, A.distanceTo(B), d);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

// Tuleja (kolanko zawiasu) wzdłuż osi z – z otworem na sworzeń
function knuckleGeomZ(len, r1 = 0.0125, r2 = 0.024) {
  return ringGeom(r1, r2, -len / 2, len / 2, 24);
}

// ======================= WAGON =======================

export function buildRgns() {
  const g = part('rgns');
  slot(g, 'nadwozie', { explode: [0, 1.3, 0] });
  slot(g, 'ostoja', { explode: [0, 0.5, 0] });
  slot(g, 'zaczepy', { explode: [0, 2.2, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // hamulec zespolony – układ elementów przesunięty przez "uklad" w data/rgns.json
  slot(g, 'hamulec', { explode: [0, -0.25, 0] });
  // oznakowanie (napisy i znaki) – położenia w data/rgns.json (wspólny moduł src/components/oznakowanie).
  // Znaki boczne na środniku ostojnicy między kieszeniami kłonic (zaczepy kontenerowe są w podłodze,
  // nad ostojnicą – nie zasłaniają napisów); znak kontrolny na burcie czołowej (lico belki
  // czołowej zajmują zderzaki, hak i poręcze).
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= NADWOZIE =======================

export function buildBody() {
  const g = part('nadwozie');
  slot(g, 'podloga', { explode: [0, 0.35, 0] });
  // burty czołowe opuszczane do poziomu (obrót o 90° wokół zawiasu nad belką czołową)
  slot(g, 'burta_czolowa_1', { pos: [END_HX, HINGE_Y, 0], explode: [0.9, 0.3, 0], removeRot: [0, 0, -Math.PI / 2] });
  slot(g, 'burta_czolowa_2', { pos: [-END_HX, HINGE_Y, 0], rot: [0, Math.PI, 0], explode: [-0.9, 0.3, 0], removeRot: [0, 0, -Math.PI / 2] });
  return g;
}

// Listwy stalowe przy zaczepach: przedziały wzdłuż x (sąsiednie zaczepy dzielą listwę)
function stripRanges() {
  return mergeRanges(ZACZEPY_X.map((x) => [x - STRIP, x + STRIP]))
    // listwa przy skrajnym zaczepie sięga do burty czołowej
    .map(([a, b]) => [Math.max(a, -IN_X), Math.min(b, IN_X)]);
}

// Podłoga drewniana: deski poprzeczne na ostojnicach, podłużnicach i belce środkowej,
// przy zaczepach stalowe listwy z otworami na głowice zaczepów, na brzegach listwy obrzeża.
export function buildFloor() {
  const g = part('podloga');
  const strips = stripRanges();
  const bays = subtractRanges([-IN_X, IN_X], strips);
  const t = PLANK_T;
  const boards = [[], []];
  const heads = [];
  let k = 0;
  for (const [a, b] of bays) {
    const n = Math.max(1, Math.round((b - a) / 0.15));   // deska ok. 150 mm (SZACUNKOWE)
    const p = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const xc = a + (i + 0.5) * p;
      boards[k++ % 3 === 0 ? 1 : 0].push(boxGeom(p - 0.006, t, 2 * DECK_Z, [xc, (UF_TOP + FLOOR_Y) / 2, 0], 0.004));
      // łby śrub zamkowych nad ostojnicami, podłużnicami i belką środkową
      for (const z of [SOLE_Z - 0.08, STRINGER_Z, 0.17]) for (const s of [1, -1]) heads.push({ pos: [xc, FLOOR_Y, s * z], dir: [0, 1, 0] });
    }
  }
  merged(boards[0], M.wood, { parent: g });
  merged(boards[1], M.woodWorn, { parent: g });
  rivets(heads, 0.011, M.bolt, { parent: g });

  // listwy stalowe przy zaczepach (profil zamknięty na wysokość desek) z otworami na zaczepy
  const steel = [];
  const strHeads = [];
  for (const [a, b] of strips) {
    steel.push(boxGeom(b - a, t, 2 * HOLE_Z, [(a + b) / 2, (UF_TOP + FLOOR_Y) / 2, 0], 0.004));
    const holes = ZACZEPY_X.filter((x) => x > a && x < b).map((x) => [x - HOLE, x + HOLE]);
    for (const [c, d] of subtractRanges([a, b], holes)) {
      for (const s of [1, -1]) steel.push(boxGeom(d - c, t, DECK_Z - HOLE_Z, [(c + d) / 2, (UF_TOP + FLOOR_Y) / 2, s * (HOLE_Z + DECK_Z) / 2], 0.004));
    }
    for (const x of [a + 0.04, b - 0.04]) for (const z of [-0.6, -0.2, 0.2, 0.6]) strHeads.push({ pos: [x, FLOOR_Y, z], dir: [0, 1, 0] });
  }
  merged(steel, M.paintDark, { parent: g });
  rivets(strHeads, 0.012, M.bolt, { parent: g });
  return g;
}

// Burta czołowa (koniec +x; druga obrócona o 180°). Początek: oś zawiasów nad belką czołową.
// Blacha od strony ładunku (−x), rama i użebrowanie na zewnątrz do x = EXO.
export function buildEndPanel(node) {
  const g = part('burta_czolowa');
  const P = M.paintBody;
  const t = 0.004;
  const ids = new Set(node.children.map((c) => c.id));
  for (const [id, z] of [['zawias_1', END_HINGE_Z], ['zawias_2', -END_HINGE_Z]]) {
    if (ids.has(id)) slot(g, id, { pos: [0, 0, z], explode: [0.2, -0.15, 0] });
  }
  for (const ch of node.children) {
    if (!ch.id.startsWith('zamkniecie')) continue;
    const sz = ch.param?.sz ?? 1;
    slot(g, ch.id, { explode: [0.2, 0.1, sz * 0.25] });
  }
  boxFromTo([EXI, EXI + t], [YB + 0.01, YT - 0.01], [-EZ, EZ], P, { r: 0.002, parent: g });
  const frame = [
    boxGeom(EXO - EXI, 0.06, 2 * EZ, [(EXI + EXO) / 2, YT - 0.03, 0], 0.006),                 // rama górna
    boxGeom(EXO - EXI, YT - YB, 0.05, [(EXI + EXO) / 2, (YB + YT) / 2, EZ - 0.025], 0.005),   // słupki końcowe
    boxGeom(EXO - EXI, YT - YB, 0.05, [(EXI + EXO) / 2, (YB + YT) / 2, -EZ + 0.025], 0.005),
  ];
  // rama dolna – przerwana przy zawiasach
  const cuts = [-EZ + 0.05, -END_HINGE_Z - 0.08, -END_HINGE_Z + 0.08, END_HINGE_Z - 0.08, END_HINGE_Z + 0.08, EZ - 0.05];
  for (let k = 0; k < cuts.length; k += 2) {
    const [a, b] = [cuts[k], cuts[k + 1]];
    frame.push(boxGeom(EXO - EXI, 0.05, b - a, [(EXI + EXO) / 2, YB + 0.025, (a + b) / 2], 0.005));
  }
  merged(frame, P, { parent: g });
  // użebrowanie: przetłoczenia pionowe (profile kapeluszowe) i listwa pozioma
  const ribs = [];
  for (const z of [-1.0, -0.2, 0.2, 1.0]) {
    const y0 = YB + 0.05, y1 = YT - 0.06, xc = EXI + t;
    ribs.push(boxGeom(0.004, y1 - y0, 0.06, [EXO - 0.004, (y0 + y1) / 2, z]));
    ribs.push(boxGeom(EXO - 0.004 - xc, y1 - y0, 0.004, [(xc + EXO - 0.004) / 2, (y0 + y1) / 2, z - 0.03]));
    ribs.push(boxGeom(EXO - 0.004 - xc, y1 - y0, 0.004, [(xc + EXO - 0.004) / 2, (y0 + y1) / 2, z + 0.03]));
  }
  ribs.push(boxGeom(0.03, 0.04, 2 * EZ - 0.1, [EXO - 0.015, (YB + YT) / 2 - 0.08, 0], 0.004));
  merged(ribs, P, { parent: g });
  weld([EXO - 0.003, YT - 0.062, -EZ + 0.05], [EXO - 0.003, YT - 0.062, EZ - 0.05], 0.004, { parent: g });
  // biała tabliczka z oznaczeniem
  box(0.24, 0.1, 0.003, M.paintWhite, { pos: [EXO - 0.002, YT - 0.14, -0.6], r: 0.001, parent: g });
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

// Zamknięcie burty czołowej: rygiel przesuwany wzdłuż burty, wchodzi w gniazdo na słupku narożnym
// belki czołowej. Początek: oś zawiasów burty; param.sz = ±1 – narożnik.
export function buildEndLock() {
  const g = part('zamkniecie_burty_czolowej');
  slot(g, 'prowadnice', { explode: [0.06, 0, 0] });
  slot(g, 'rygiel', { explode: [0.12, 0.12, 0] });
  slot(g, 'zawleczka', { explode: [0.2, 0.18, 0] });
  return g;
}

// Prowadnice rygla: dwa skoble przyspawane do zewnętrznej strony ramy burty
export function buildLockGuides(node) {
  const g = part('prowadnice');
  const { sz } = inheritedParam(node, { sz: 1 });
  const geoms = [];
  for (const d of [0.06, 0.2]) {
    const z = sz * (EZ - d);
    geoms.push(boxGeom(0.032, 0.008, 0.03, [EXO + 0.016, LOCK.y + 0.016, z]));
    geoms.push(boxGeom(0.032, 0.008, 0.03, [EXO + 0.016, LOCK.y - 0.016, z]));
    geoms.push(boxGeom(0.006, 0.04, 0.03, [EXO + 0.032, LOCK.y, z]));
  }
  merged(geoms, M.paintDark, { parent: g });
  for (const d of [0.06, 0.2]) weld([EXO + 0.002, LOCK.y - 0.02, sz * (EZ - d) - 0.015], [EXO + 0.002, LOCK.y - 0.02, sz * (EZ - d) + 0.015], 0.004, { parent: g });
  return g;
}

// Rygiel: pręt wysunięty za koniec burty (w gniazdo na słupku narożnym), z rękojeścią
export function buildLockBolt(node) {
  const g = part('rygiel');
  const { sz } = inheritedParam(node, { sz: 1 });
  rod([LOCK.x, LOCK.y, sz * (EZ - 0.24)], [LOCK.x, LOCK.y, sz * (EZ + 0.03)], LOCK.r, M.steelRaw, { seg: 14, parent: g });
  // rękojeść opuszczona w dół, w zaczep na ramie
  const hz = sz * (EZ - 0.13);
  rod([LOCK.x, LOCK.y, hz], [LOCK.x + 0.03, LOCK.y, hz], 0.009, M.steelRaw, { seg: 10, parent: g });
  rod([LOCK.x + 0.03, LOCK.y, hz], [LOCK.x + 0.03, LOCK.y - 0.09, hz], 0.009, M.steelRaw, { seg: 10, parent: g });
  mesh(new THREE.SphereGeometry(0.014, 12, 8), M.paintRed, { pos: [LOCK.x + 0.03, LOCK.y - 0.1, hz], parent: g });
  return g;
}

// Zawleczka zabezpieczająca rygiel, na łańcuszku
export function buildCotter(node) {
  const g = part('zawleczka');
  const { sz } = inheritedParam(node, { sz: 1 });
  const z = sz * (EZ - 0.1);
  cylinder(0.004, 0.06, M.steelMachined, { pos: [LOCK.x, LOCK.y, z], seg: 8, parent: g });
  mesh(new THREE.TorusGeometry(0.009, 0.0025, 6, 14), M.steelMachined, { pos: [LOCK.x, LOCK.y + 0.038, z], rot: [0, Math.PI / 2, 0], parent: g });
  for (let k = 0; k < 3; k++) {
    mesh(new THREE.TorusGeometry(0.008, 0.002, 6, 12), M.steelRaw, {
      pos: [LOCK.x + 0.004, LOCK.y + 0.04 - 0.012 * k, z - sz * 0.012 * (k + 1)], rot: [k % 2 ? 0 : Math.PI / 2, Math.PI / 2, 0.6], parent: g,
    });
  }
  return g;
}

// ======================= OSTOJA =======================
const CORNERS = { 1: [1, 1], 2: [1, -1], 3: [-1, 1], 4: [-1, -1] }; // nr narożnika → [sx, sz]

export function buildUnderframe() {
  const g = part('ostoja');
  slot(g, 'ostojnica_1', { explode: [0, 0, 0.7] });
  slot(g, 'ostojnica_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.7] });
  slot(g, 'belka_czolowa_1', { explode: [0.8, 0, 0] });
  slot(g, 'belka_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.8, 0, 0] });
  slot(g, 'belka_skretowa_1', { pos: [PIVOT_X, 0, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_skretowa_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_srodkowa', { explode: [0, -0.3, 0] });
  slot(g, 'poprzecznice', { explode: [0, 0.35, 0] });
  slot(g, 'poprzecznice_zaczepow', { explode: [0, 0.6, 0] });
  slot(g, 'podluznice', { explode: [0, 0.2, 0] });
  slot(g, 'oslony_przeciwiskrowe', { explode: [0, -0.35, 0] });
  slot(g, 'klonice_1', { explode: [0, 0.2, 1.0] });
  slot(g, 'klonice_2', { rot: [0, Math.PI, 0], explode: [0, 0.2, -1.0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Otwory w środniku ostojnicy na cięgła hamulca wyprowadzone na bok wagonu (dźwignia przestawiacza
// próżny/ładowny, cięgło luzownika). Położenia brane z parametrów hamulca (węzeł "hamulec").
function brakeHoles(node, side) {
  let root = node;
  while (root.parent) root = root.parent;
  const ham = root.children?.find((c) => c.id === 'hamulec');
  if (!ham) return [];
  const lay = brakeLayout(brakeCfg(ham));
  const pts = [[lay.release[0] + 0.06, 0.835]];               // cięgło luzownika – na oba boki
  if (side > 0) pts.push([lay.loadValve[0], lay.loadValve[1]]); // dźwignia przestawiacza – strona 1
  // w układzie ostojnicy strona 2 jest obrócona o 180° (x → −x)
  return pts.map(([x, y]) => [side * x, y, 0.03]).filter(([x, y]) => y > soleBottom(x) + 0.05 && y < UF_TOP - 0.05);
}

// Ostojnica (strona +z): rybia blachownica – środnik o zmiennej wysokości, półka dolna wzdłuż
// krzywizny, półka górna pod brzegiem podłogi (przerwana przy zaczepach), przekładki pod wsporniki
// zaczepów, żebra; kieszenie kłonic są osobnymi częściami (kłonice).
export function buildSoleBar(node) {
  const g = part('ostojnica');
  const P = M.paintBody;
  const side = node.id === 'ostojnica_2' ? -1 : 1;
  // obrys środnika w płaszczyźnie (x, y)
  const outline = [[-HEAD_X, soleBottom(-HEAD_X)], [-HEAD_X, UF_TOP], [HEAD_X, UF_TOP]];
  for (let x = HEAD_X; x > -HEAD_X; x -= 0.25) outline.push([x, soleBottom(x)]);
  mesh(plateGeom(outline, SOLE_Z - SOLE_T, SOLE_Z, (u, v, w) => [u, v, w], brakeHoles(node, side)), P, { parent: g });
  // półka dolna wzdłuż spodu (odcinki co 0,25 m)
  const fl = [];
  const xsB = [];
  for (let x = -HEAD_X; x < HEAD_X; x += 0.25) xsB.push(x);
  xsB.push(HEAD_X);
  for (let i = 0; i < xsB.length - 1; i++) {
    const a = xsB[i], b = xsB[i + 1];
    fl.push(beamGeom([a, soleBottom(a) - 0.007, (FLANGE_IN + SOLE_Z) / 2], [b, soleBottom(b) - 0.007, (FLANGE_IN + SOLE_Z) / 2], 0.014, SOLE_Z - FLANGE_IN));
  }
  merged(fl, P, { parent: g });
  // półka górna (pod brzegiem podłogi), przerwana przy zaczepach
  const top = [];
  for (const [a, b] of subtractRanges([-HEAD_X, HEAD_X], SPIG_CUTS)) {
    top.push(boxGeom(b - a, 0.014, SOLE_Z - SOLE_T - FLANGE_IN, [(a + b) / 2, UF_TOP - 0.007, (FLANGE_IN + SOLE_Z - SOLE_T) / 2], 0.003));
  }
  merged(top, P, { parent: g });
  // żebra (przepony) po wewnętrznej stronie środnika – przy kłonicach i między poprzecznicami
  const ribs = [];
  const ribX = [...STAKE_X, ...CROSS_X, -6.9, 6.9, -2.3, 2.3];
  for (const x of ribX) {
    if (ZACZEPY_X.some((s) => Math.abs(s - x) < 0.25)) continue;
    const yb = soleBottom(x) + 0.014;
    ribs.push(boxGeom(0.01, UF_TOP - 0.014 - yb, SOLE_Z - SOLE_T - FLANGE_IN, [x, (yb + UF_TOP - 0.014) / 2, (FLANGE_IN + SOLE_Z - SOLE_T) / 2]));
  }
  merged(ribs, P, { parent: g });
  // przekładki przy zaczepach (wspornik zaczepu przyspawany do środnika)
  merged(ZACZEPY_X.map((x) => boxGeom(0.2, 0.11, SOLE_Z - SOLE_T - (SPIG_Z + 0.12), [side * x, 1.05, (SPIG_Z + 0.12 + SOLE_Z - SOLE_T) / 2])), M.paintDark, { parent: g });
  // spoiny środnika z półką dolną (od wewnątrz)
  for (const [a, b] of [[-HEAD_X, -BELLY.x1], [-BELLY.x0, BELLY.x0], [BELLY.x1, HEAD_X]]) {
    weld([a, soleBottom(a) + 0.005, SOLE_Z - SOLE_T - 0.004], [b, soleBottom(b) + 0.005, SOLE_Z - SOLE_T - 0.004], 0.005, { parent: g });
  }
  // uchwyty do podnoszenia wagonu przy belkach skrętowych
  for (const sx of [1, -1]) {
    box(0.3, 0.06, 0.04, M.paintDark, { pos: [sx * (PIVOT_X + 0.35), BELLY.yEnd + 0.04, SOLE_Z + 0.02], r: 0.006, parent: g });
    bolts([-0.1, 0.1].map((dx) => ({ pos: [sx * (PIVOT_X + 0.35) + dx, BELLY.yEnd + 0.04, SOLE_Z + 0.04], dir: [0, 0, 1] })), 0.016, M.bolt, { parent: g, stick: 0 });
  }
  // napisy na środniku – osobne części w grupie „oznakowanie” (data/rgns.json)
  return g;
}

// Belka czołowa (koniec +x): blacha czołowa z półkami, nakładki pod zderzaki, otwór haka,
// ucha zawiasów burty czołowej ze sworzniami i słupki narożne z gniazdami rygli burty czołowej.
export function buildHeadstock() {
  const g = part('belka_czolowa');
  const P = M.paintBody;
  const y0 = 0.84, t = 0.012, xf = HALF_LEN - 0.012;
  const zr = [-SOLE_Z, SOLE_Z];
  const BUF_Z = 0.875; // pół rozstawu osi zderzaków (1750 / 2, UIC 528)
  boxFromTo([xf - t, xf], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, xf - t], [UF_TOP - t, UF_TOP], zr, P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, xf - t], [y0, y0 + t], zr, P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, HEAD_X + t], [y0, UF_TOP], [-SOLE_Z + SOLE_T, SOLE_Z - SOLE_T], P, { r: 0.004, parent: g });
  for (const s of [1, -1]) {
    // nakładka pod płytę zderzaka i żebra za nią
    boxFromTo([xf, HALF_LEN], [BUF_Y - 0.19, Math.min(BUF_Y + 0.19, UF_TOP)], [s * BUF_Z - 0.2, s * BUF_Z + 0.2], P, { r: 0.004, parent: g });
    merged([-0.12, 0.12].map((dz) => boxGeom(xf - t - HEAD_X - t, UF_TOP - y0 - 2 * t, 0.01, [(HEAD_X + xf) / 2, (y0 + UF_TOP) / 2, s * BUF_Z + dz])), P, { parent: g });
  }
  // obramowanie otworu haka i gumowa osłona
  const hy = [BUF_Y - 0.1, BUF_Y + 0.08], hz = 0.08;
  merged([
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, Math.min(hy[1] + 0.015, UF_TOP - 0.015), 0]),
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, hz + 0.015]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, -hz - 0.015]),
  ], P, { parent: g });
  box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, (hy[0] + hy[1]) / 2, 0], r: 0.002, parent: g });
  // ucha zawiasów burty czołowej ze sworzniami (oś wzdłuż z)
  const lugs = [];
  for (const s of [1, -1]) for (const d of [-0.062, 0.062]) {
    lugs.push(boxGeom(0.05, HINGE_Y - UF_TOP + 0.025, 0.012, [END_HX, (UF_TOP + HINGE_Y + 0.025) / 2, s * END_HINGE_Z + d], 0.003));
  }
  merged(lugs, M.paintDark, { parent: g });
  for (const s of [1, -1]) {
    cylinder(0.011, 0.15, M.steelMachined, { axis: 'z', pos: [END_HX, HINGE_Y, s * END_HINGE_Z], seg: 12, parent: g });
    for (const d of [-0.07, 0.07]) cylinder(0.017, 0.004, M.steelRaw, { axis: 'z', pos: [END_HX, HINGE_Y, s * END_HINGE_Z + d], seg: 14, parent: g });
  }
  // słupki narożne z gniazdami rygli burty czołowej (płaskownik + dwa ucha nad i pod ryglem)
  const ry = HINGE_Y + LOCK.y, rx = END_HX + LOCK.x;
  for (const s of [1, -1]) {
    const post = [
      boxGeom(0.065, ry + 0.06 - UF_TOP, 0.012, [rx, (UF_TOP + ry + 0.06) / 2, s * (EZ + 0.039)], 0.003),
      boxGeom(0.05, 0.012, 0.03, [rx, ry + 0.02, s * (EZ + 0.019)], 0.002),
      boxGeom(0.05, 0.012, 0.03, [rx, ry - 0.02, s * (EZ + 0.019)], 0.002),
    ];
    merged(post, M.paintDark, { parent: g });
    weld([rx - 0.03, UF_TOP + 0.004, s * (EZ + 0.032)], [rx + 0.03, UF_TOP + 0.004, s * (EZ + 0.032)], 0.005, { parent: g });
  }
  for (const s of [1, -1]) weld([HEAD_X, y0 + 0.01, s * (SOLE_Z - SOLE_T - 0.006)], [HEAD_X, UF_TOP - 0.01, s * (SOLE_Z - SOLE_T - 0.006)], 0.006, { parent: g });
  return g;
}

// Belka skrętowa: belka skrzynkowa w poprzek wagonu, nad wózkiem. Początek: oś czopa skrętu.
export function buildBolster() {
  const g = part('belka_skretowa');
  const P = M.paintBody;
  slot(g, 'czop_skretu', { pos: [0, 0.865, 0], explode: [0, -0.35, 0] });
  const sh = new THREE.Shape();
  const zc = 0.95, ze = SOLE_Z - SOLE_T, yb = 0.95, ye = 1.0;
  sh.moveTo(-ze, UF_TOP); sh.lineTo(ze, UF_TOP); sh.lineTo(ze, ye); sh.lineTo(zc, yb);
  sh.lineTo(-zc, yb); sh.lineTo(-ze, ye); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
  geo.translate(0, 0, -0.18);
  geo.rotateY(Math.PI / 2);
  mesh(geo, P, { parent: g });
  // przeciwślizgi nad ślizgami bocznymi wózka
  for (const z of [0.82, -0.82]) {
    box(0.2, 0.13, 0.12, M.paintBody, { pos: [0, 0.88, z], r: 0.008, parent: g });
    box(0.18, 0.012, 0.1, M.steelMachined, { pos: [0, 0.809, z], r: 0.002, parent: g });
  }
  // żebra pionowe na ścianach belki
  const ribs = [];
  for (const z of [-0.55, -0.3, 0.3, 0.55]) for (const dx of [-0.19, 0.19]) ribs.push(boxGeom(0.02, UF_TOP - yb - 0.02, 0.012, [dx, (yb + UF_TOP) / 2, z]));
  merged(ribs, P, { parent: g });
  for (const s of [1, -1]) for (const dx of [-0.186, 0.186]) weld([dx, ye, s * (ze - 0.004)], [dx, UF_TOP - 0.01, s * (ze - 0.004)], 0.006, { parent: g });
  return g;
}

// Belka środkowa: dwa ceowniki wzdłuż osi wagonu (wewnątrz – urządzenie cięgłowe)
export function buildCenterSill() {
  const g = part('belka_srodkowa');
  const P = M.paintBody;
  const y0 = 0.96, y1 = UF_TOP, t = 0.01, fl = 0.08;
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

// Poprzecznice zwykłe: dwuteowniki między belką środkową a ostojnicami; szeroka półka dolna
// – do niej mocowane są wsporniki hamulca i wieszaki przewodu głównego
export function buildCrossBearers() {
  const g = part('poprzecznice');
  const geoms = [];
  const z0 = 0.21, z1 = SOLE_Z - SOLE_T, len = z1 - z0;
  for (const x of CROSS_X) for (const s of [1, -1]) {
    const zc = s * (z0 + z1) / 2;
    geoms.push(boxGeom(0.008, UF_TOP - MOUNT_Y - 0.024, len, [x, (UF_TOP + MOUNT_Y) / 2, zc]));
    geoms.push(boxGeom(0.1, 0.012, len, [x, UF_TOP - 0.006, zc], 0.003));
    geoms.push(boxGeom(0.24, 0.012, len, [x, MOUNT_Y + 0.006, zc], 0.003));
  }
  merged(geoms, M.paintBody, { parent: g });
  return g;
}

// Poprzecznice zaczepów: blachownice pod zaczepami kontenerowymi. Część wewnętrzna pod podłogą,
// część zewnętrzna obniżona – na niej stoi wspornik zaczepu (przyspawany też do ostojnicy).
export function buildSpigotCrossBearers() {
  const g = part('poprzecznice_zaczepow');
  const P = M.paintBody;
  const webs = [], fl = [];
  const z0 = 0.21, z1 = SOLE_Z - SOLE_T, zs = HOLE_Z;
  for (const x of ZACZEPY_X) {
    // góra części zewnętrznej = spód wspornika zaczepu składanego (0,26 m pod płytą oporową)
    const yt = SPIG_Y - 0.26, yb = yt - 0.11;
    for (const s of [1, -1]) {
      const o = [[z0, MOUNT_Y], [zs - 0.1, MOUNT_Y], [zs, yb], [z1, yb], [z1, yt], [zs, yt], [zs, UF_TOP], [z0, UF_TOP]]
        .map(([z, y]) => [s * z, y]);
      if (s < 0) o.reverse();
      webs.push(plateGeom(o, x - 0.006, x + 0.006, (u, v, w) => [w, v, u]));
      const zz = (a, b) => [(s * a + s * b) / 2, Math.abs(b - a)];
      const [zi, li] = zz(z0, zs), [zo, lo] = zz(zs, z1);
      fl.push(boxGeom(0.1, 0.012, li, [x, UF_TOP - 0.006, zi], 0.003));
      fl.push(boxGeom(0.1, 0.012, lo, [x, yt - 0.006, zo], 0.003));
      fl.push(boxGeom(0.1, 0.012, lo, [x, yb + 0.006, zo], 0.003));
      fl.push(boxGeom(0.1, 0.012, zs - 0.1 - z0, [x, MOUNT_Y + 0.006, s * (z0 + zs - 0.1) / 2], 0.003));
      fl.push(beamGeom([x, MOUNT_Y + 0.006, s * (zs - 0.1)], [x, yb + 0.006, s * zs], 0.012, 0.1));
    }
  }
  merged(webs, P, { parent: g });
  merged(fl, P, { parent: g });
  return g;
}

// Podłużnice pod podłogą (dwuteowniki), przerwane na belkach skrętowych
export function buildStringers() {
  const g = part('podluznice');
  const geoms = [];
  const x0 = PIVOT_X - 0.19, x1 = PIVOT_X + 0.19;
  for (const [a, b] of [[-x0, x0], [x1, HEAD_X], [-HEAD_X, -x1]]) for (const s of [1, -1]) {
    const z = s * STRINGER_Z, xc = (a + b) / 2, l = b - a;
    geoms.push(boxGeom(l, UF_TOP - MOUNT_Y - 0.024, 0.008, [xc, (UF_TOP + MOUNT_Y) / 2, z]));
    geoms.push(boxGeom(l, 0.012, 0.1, [xc, UF_TOP - 0.006, z], 0.003));
    geoms.push(boxGeom(l, 0.012, 0.1, [xc, MOUNT_Y + 0.006, z], 0.003));
  }
  merged(geoms, M.paintBody, { parent: g });
  return g;
}

// Osłony przeciwiskrowe nad hamowanymi kołami (podłoga palna – GCU Zał. 10 pkt 4.6):
// blachy zawieszone pod podłużnicami, nie bezpośrednio pod podłogą. Wymiary SZACUNKOWE.
export function buildSparkGuards() {
  const g = part('oslony_przeciwiskrowe');
  const plates = [], straps = [], heads = [];
  const y = 1.0, zc = 0.75;
  for (const xw of [PIVOT_X - 0.9, PIVOT_X + 0.9]) for (const sx of [1, -1]) for (const s of [1, -1]) {
    const x = sx * xw;
    plates.push(boxGeom(0.66, 0.006, 0.34, [x, y, s * zc], 0.002));
    plates.push(boxGeom(0.66, 0.03, 0.006, [x, y - 0.012, s * (zc + 0.167)], 0.002));
    for (const dx of [-0.25, 0.25]) {
      straps.push(boxGeom(0.04, MOUNT_Y - y - 0.003, 0.008, [x + dx, (y + MOUNT_Y) / 2, s * (STRINGER_Z + 0.03)]));
      heads.push({ pos: [x + dx, y + 0.003, s * (STRINGER_Z + 0.05)], dir: [0, 1, 0] });
    }
  }
  merged(plates, M.paintDark, { parent: g });
  merged(straps, M.paintDark, { parent: g });
  bolts(heads, 0.01, M.bolt, { parent: g, stick: 0 });
  return g;
}

// Kłonice jednej strony (strona +z): kieszenie na zewnętrznej ścianie ostojnicy
export function buildStakeGroup(node) {
  const g = part('klonice');
  for (const ch of node.children) {
    const k = Number(ch.id.split('_').pop()) - 1; // klonica_1 przy końcu 1 (+x)
    slot(g, ch.id, { pos: [STAKE_X[k], POCKET_Y, SOLE_Z], explode: [0, 0.1, 0.3] });
  }
  return g;
}

// ======================= ZACZEPY KONTENEROWE =======================

// Grupa zaczepów: gniazda dla wspólnych zaczepów (components/ladunek.json).
// Numeracja: od końca 1 do końca 2, nieparzyste – strona 1 (+z), parzyste – strona 2 (−z).
export function buildSpigots() {
  const g = part('zaczepy');
  ZACZEPY_X.forEach((x, i) => {
    slot(g, `zaczep_${2 * i + 1}`, { pos: [x, SPIG_Y, SPIG_Z], explode: [0, 0.3, 0.35] });
    slot(g, `zaczep_${2 * i + 2}`, { pos: [x, SPIG_Y, -SPIG_Z], rot: [0, Math.PI, 0], explode: [0, 0.3, -0.35] });
  });
  return g;
}

// ======================= HAMULEC POSTOJOWY =======================
// Hamulec ręczny wg broszury Gredelj jest w wagonie; Rgns nie ma wysokiej ściany czołowej, więc
// koło ręczne jest przy ostojnicy (obsługa z ziemi), jak w Res – położenie SZACUNKOWE.
// Cięgło prowadzi do dźwigni stałej hamulca z układu wspólnego (layout() z hamulec/config.js).
const HB = { x: -4.6, y: 0.66, z: SOLE_Z + 0.16, R: 0.2 };

export function buildHandBrakeRgns(node) {
  const g = part('hamulec_reczny');
  const lay = brakeLayout(brakeCfg(node));
  const { x, y, z, R } = HB;
  const yb = soleBottom(x);
  // koło ręczne w płaszczyźnie xy (oś wzdłuż z – do obsługi z ziemi)
  mesh(new THREE.TorusGeometry(R, 0.014, 10, 48), M.paintDark, { pos: [x, y, z], parent: g });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    rod([x, y, z], [x + Math.cos(a) * R, y + Math.sin(a) * R, z], 0.01, M.paintDark, { seg: 8, parent: g });
  }
  cylinder(0.035, 0.06, M.paintDark, { axis: 'z', pos: [x, y, z], parent: g });
  cylinder(0.012, 0.08, M.paintRed, { axis: 'z', pos: [x + R, y, z + 0.04], seg: 10, parent: g });
  // wałek koła i łożysko na wsporniku
  cylinder(0.018, z - SOLE_Z + 0.02, M.steelRaw, { axis: 'z', pos: [x, y, (z + SOLE_Z - 0.02) / 2], seg: 12, parent: g });
  box(0.09, 0.09, 0.05, M.paintDark, { pos: [x, y, SOLE_Z + 0.045], r: 0.01, parent: g });
  // wspornik przykręcony pod półką dolną ostojnicy (zwisa w dół)
  boxFromTo([x - 0.045, x + 0.045], [y - 0.05, yb - 0.014], [SOLE_Z + 0.001, SOLE_Z + 0.017], M.paintDark, { r: 0.004, parent: g });
  boxFromTo([x - 0.06, x + 0.06], [yb - 0.026, yb - 0.014], [FLANGE_IN + 0.01, SOLE_Z + 0.017], M.paintDark, { r: 0.003, parent: g });
  // przekładnia (skrzynka) za wspornikiem, pod ostojnicą
  box(0.14, 0.12, 0.07, M.paintDark, { pos: [x, y, SOLE_Z - 0.04], r: 0.012, parent: g });
  // cięgło do dźwigni stałej hamulca
  const p0 = [x, y, SOLE_Z - 0.08];
  const p1 = [x + 0.15, 0.7, lay.hb.leverZ];
  const p2 = [lay.lever2X, lay.leverY, lay.hb.leverZ];
  rod(p0, p1, 0.013, M.steelRaw, { seg: 10, parent: g });
  rod(p1, p2, 0.013, M.steelRaw, { seg: 10, parent: g });
  mesh(new THREE.SphereGeometry(0.02, 10, 8), M.steelRaw, { pos: p1, parent: g });
  // tabliczka (biała) obok koła, na środniku ostojnicy – na niej znak hamulca ręcznego
  // (oznakowanie/hamulec_reczny); położenie SZACUNKOWE
  box(0.13, 0.13, 0.004, M.paintWhite, { pos: [x + 0.32, 0.92, SOLE_Z + 0.003], r: 0.002, parent: g });
  return g;
}

// Wszystkie buildery, których potrzebuje Rgns (wagon + wspólne podzespoły)
export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...markingBuilders,
  hamulec_reczny: buildHandBrakeRgns, // zastępuje wspólny (koło przy ostojnicy, obsługa z ziemi)
  rgns: buildRgns,
  nadwozie_rgns: buildBody,
  podloga_rgns: buildFloor,
  burta_czolowa_rgns: buildEndPanel,
  zawias_burty_czolowej_rgns: buildEndHinge,
  zamkniecie_burty_czolowej_rgns: buildEndLock,
  prowadnice_rygla_rgns: buildLockGuides,
  rygiel_rgns: buildLockBolt,
  zawleczka_rgns: buildCotter,
  ostoja_rgns: buildUnderframe,
  ostojnica_rgns: buildSoleBar,
  belka_czolowa_rgns: buildHeadstock,
  belka_skretowa_rgns: buildBolster,
  belka_srodkowa_rgns: buildCenterSill,
  poprzecznice_rgns: buildCrossBearers,
  poprzecznice_zaczepow_rgns: buildSpigotCrossBearers,
  podluznice_rgns: buildStringers,
  oslony_przeciwiskrowe_rgns: buildSparkGuards,
  klonice_rgns: buildStakeGroup,
  zaczepy_rgns: buildSpigots,
};
