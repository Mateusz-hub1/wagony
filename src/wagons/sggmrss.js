// Wagon Sggmrss 90' (sześcioosiowy wagon przegubowy do kontenerów): dwa człony po 45 stóp na trzech
// wózkach Y25, środkowy wózek pod przegubem. Ten plik buduje ostoje członów i zaczepy kontenerowe
// oraz rozmieszcza wspólne podzespoły (wózki, przegub, hamulec, cięgła i zderzaki, oznakowanie).
// Układ wagonu: x wzdłuż (0 = oś przegubu, czop wózka środkowego), y w górę (0 = główka szyny), z w poprzek.
// Układ członu: x = 0 w środku członu, koniec 1 (+x) = czoło ze zderzakami, koniec 2 (−x) = przegub.
// Człon 2 jest obrócony o 180°, więc oba człony mają identyczną budowę w swoim układzie.
//
// Wymiary ze źródeł (pole "zrodla" w data/sggmrss.json):
//   Đuro Đaković, karta Sggmrss 90' (03.01.2024): długość ze zderzakami 29 590 mm, odległość czopów
//   12 025 mm (skrajny – środkowy), wózki Y25 o bazie 1 800 mm, hamulec ręczny z ziemi.
//   NYMWAG CS, instrukcja obsługi Sggmrs 90' (2025, ta sama rodzina wagonów): długość między licami
//   belek czołowych 28 350 mm, wysokość ładunkowa 1 155 mm, szerokość maks. 2 970 mm, koło Ø920 mm,
//   stopnie manewrowe z poręczą składaną na obu końcach, zaczepy uchylne (składane).
//   ISO 668 / ISO 1161 (wymiary kontenerów): 20' 6 058 mm, 30' 9 125 mm, 40' 12 192 mm, 45' 13 716 mm,
//   rozstaw naroży w poprzek 2 259 mm; rozstawy otworów naroży 20' 5 853 mm, 30' 8 919 mm,
//   40' 11 985 mm – jak w zaczepach wagonu Sggrss (Ermewa); dla 45' – SZACUNKOWE 13 511 mm
//   (13 716 − 205, tak jak 6 058 − 205 = 5 853 dla 20').
// Pozostałe wymiary (przekroje belek, wysokość ostoi, rozstaw poprzeczny ostojnic, położenia
// poprzecznic, przerwa między członami, liczba i rozmieszczenie zaczepów) – SZACUNKOWE.
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, bolts, weld, beamGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { articulationBuilders } from '../components/przegub/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';
import { cfg as brakeCfg, layout as brakeLayout } from '../components/hamulec/config.js';

// ---------- Wymiary ze źródeł ----------
export const PIVOT_X = 12.025;     // czop wózka skrajnego od osi przegubu (Đuro Đaković)
export const END_X = 14.175;       // lico belki czołowej od osi przegubu (28 350 / 2 – NYMWAG)
const BUF_Y = 1.06;                // oś zderzaków – SZACUNKOWE
const SPIG_Y = 1.155;              // płyta oporowa zaczepu = wysokość ładunkowa (NYMWAG: 1 155 mm)
const SPIG_Z = 2.259 / 2;          // połowa rozstawu naroży kontenera (ISO 1161)

// ---------- Wymiary SZACUNKOWE ----------
const GAP = 0.355;                 // pół przerwy między członami (oś przegubu → lico belki przegubowej)
export const HALF_LEN = (END_X - GAP) / 2;   // pół długości ostoi członu: 6,91 m
export const U = GAP + HALF_LEN;   // środek członu od osi przegubu: 7,265 m
export const PIVOT_OUT = PIVOT_X - U;        // czop wózka skrajnego od środka członu: 4,76 m
const UF_TOP = 1.135;              // góra ostoi (płyty zaczepów 20 mm wyżej)
const SOLE_Z = 1.29;               // zewnętrzna ściana środnika ostojnicy (szerokość ostoi ok. 2,58 m)
const SOLE_T = 0.012;              // grubość środnika ostojnicy
const FLANGE_IN = 1.18;            // wewnętrzna krawędź półek ostojnicy
const HEAD_X = HALF_LEN - 0.2;     // wewnętrzna ściana belki końcowej
const MOUNT_Y = 1.05;              // spód poprzecznic (tu wiszą elementy hamulca)
const CROSS_X = [3.1, 1.7, -4.4, -5.4]; // poprzecznice zwykłe (x w członie)
const NOTCH_Z = 0.99;              // belki końcowe obniżone na zewnątrz od tego z (wsporniki zaczepów)
const ART_BOTTOM = 0.99;           // spód belki przegubowej (pod nią przechodzi przewód główny)
export const ART_Y = 1.04;         // środek łożyska przegubu (czop części żeńskiej w gnieździe wózka)

// ---------- Zaczepy kontenerowe ----------
// Rząd przy każdym końcu ostoi + rzędy dla naroży 20', drugiego 20', 30', 40' – licząc od czoła.
// Rozstawy (od rzędu przy czole): 5 853 (20'), 7 658 (= 13 511 − 5 853, 20' z drugiej strony),
// 8 919 (30'), 11 985 (40'), 13 511 (45'). Układ rzędów na prawdziwym wagonie – SZACUNKOWE.
const SPAN_45 = 13.511;
const ROW_D = [0, 5.853, SPAN_45 - 5.853, 8.919, 11.985, SPAN_45];
const ROW_START = HALF_LEN - (2 * HALF_LEN - SPAN_45) / 2; // rząd przy czole: ~0,155 m od końca ostoi
// Położenia x w członie (kolejność = kolejność w data/sggmrss.json); pierwszy i ostatni – stałe
export const ZACZEPY_X = ROW_D.map((d) => ROW_START - d);
const isFixed = (x) => Math.abs(x) > HALF_LEN - 0.3;
const FOLD_X = ZACZEPY_X.filter((x) => !isFixed(x));
const SOLE_END = ZACZEPY_X[0] - 0.115; // ostojnica kończy się przy wsporniku stałego zaczepu

// Ostojnica rybia: spód 0,95 m nad wózkami, 0,72 m między wózkami (SZACUNKOWE)
const BELLY = { yEnd: 0.95, yMid: 0.72, xIn: [-4.0, 1.5], xOut: [-4.8, 2.3] };
function soleBottom(x) {
  const [a0, a1] = BELLY.xIn, [b0, b1] = BELLY.xOut;
  if (x >= b1 || x <= b0) return BELLY.yEnd;
  if (x >= a0 && x <= a1) return BELLY.yMid;
  const t = x > a1 ? (b1 - x) / (b1 - a1) : (x - b0) / (a0 - b0); // 0 = koniec, 1 = środek
  return BELLY.yEnd - (BELLY.yEnd - BELLY.yMid) * (1 - Math.cos(t * Math.PI)) / 2;
}

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
// Scala nakładające się przedziały [a, b]
function mergeRanges(list) {
  const out = [];
  for (const p of list.map((q) => [...q]).sort((p, q) => p[0] - q[0])) {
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

// Płaska blacha o obrysie 2D (z okrągłymi otworami) wyciągnięta na grubość w0..w1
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

// ======================= WAGON =======================

export function buildSggmrss() {
  const g = part('sggmrss');
  slot(g, 'czlon_1', { pos: [U, 0, 0], explode: [1.6, 1.0, 0] });
  slot(g, 'czlon_2', { pos: [-U, 0, 0], rot: [0, Math.PI, 0], explode: [-1.6, 1.0, 0] });
  // przegub nad czopem wózka środkowego
  slot(g, 'przegub', { pos: [0, ART_Y, 0], explode: [0, 1.6, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [2.2, 0, 0] });
  // wózek środkowy obrócony: jego dźwignia hamulca wskazuje człon 1, który go hamuje
  // (param "ciegla_wozek_2" w data/sggmrss.json)
  slot(g, 'wozek_2', { pos: [0, 0, 0], rot: [0, Math.PI, 0], explode: [0, 0, 2.2] });
  slot(g, 'wozek_3', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-2.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [END_X, BUF_Y, 0], explode: [3.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-END_X, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-3.2, 0, 0] });
  // oznakowanie całego wagonu (jeden numer EVN) – położenia w układzie wagonu w data/sggmrss.json
  slot(g, 'oznakowanie', {});
  return g;
}

// Człon: ostoja, zaczepy i hamulec zespolony (hamulec w układzie członu)
export function buildMember() {
  const g = part('czlon');
  slot(g, 'ostoja', { explode: [0, 0.4, 0] });
  slot(g, 'zaczepy', { explode: [0, 1.4, 0] });
  slot(g, 'hamulec', { explode: [0, -0.5, 0] });
  return g;
}

// ======================= OSTOJA CZŁONU =======================
const CORNERS = { 1: [1, 1], 2: [1, -1] }; // narożniki przy czole: nr → [sx, sz]

export function buildUnderframe() {
  const g = part('ostoja');
  slot(g, 'ostojnica_1', { explode: [0, 0, 0.7] });
  slot(g, 'ostojnica_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.7] });
  slot(g, 'belka_czolowa', { explode: [0.8, 0, 0] });
  slot(g, 'belka_przegubowa', { explode: [-0.8, 0, 0] });
  slot(g, 'belka_skretowa', { pos: [PIVOT_OUT, 0, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_srodkowa', { explode: [0, -0.3, 0] });
  slot(g, 'poprzecznice', { explode: [0, 0.35, 0] });
  slot(g, 'poprzecznice_zaczepow', { explode: [0, 0.6, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Otwory w środniku ostojnicy na cięgła hamulca wyprowadzone na bok (cięgło luzownika – na oba
// boki, dźwignia przestawiacza próżny/ładowny – strona 1). Parametry hamulca w węźle członu.
function brakeHoles(node, side) {
  const lay = brakeLayout(brakeCfg(node));
  const pts = [[lay.release[0] + 0.06, 0.835]];
  if (side > 0) pts.push([lay.loadValve[0], lay.loadValve[1]]);
  // w układzie ostojnicy strona 2 jest obrócona o 180° (x → −x)
  return pts.map(([x, y]) => [side * x, y, 0.03]).filter(([x, y]) => y > soleBottom(side * x) + 0.05 && y < UF_TOP - 0.05);
}

// Ostojnica (strona +z): rybia blachownica. Przy zaczepach składanych wycięcie w środniku na ucha
// zawiasu, przy wszystkich zaczepach przerwa w półce górnej i przekładka pod wspornik.
// Ostojnica 2 jest obrócona o 180°, więc kształt liczony jest dla x w układzie członu (side · x).
export function buildSoleBar(node) {
  const g = part('ostojnica');
  const P = M.paintBody;
  const side = node.id === 'ostojnica_2' ? -1 : 1;
  const bot = (x) => soleBottom(side * x);
  const all = ZACZEPY_X.map((x) => side * x);
  const notches = mergeRanges(FOLD_X.map((x) => [side * x - 0.16, side * x + 0.16]));
  const NOTCH_Y = SPIG_Y - 0.135; // dno wycięcia pod ucha zawiasu
  // obrys środnika w płaszczyźnie (x, y): góra z wycięciami, dół po krzywiźnie
  const outline = [[-SOLE_END, bot(-SOLE_END)], [-SOLE_END, UF_TOP]];
  for (const [a, b] of notches) outline.push([a, UF_TOP], [a, NOTCH_Y], [b, NOTCH_Y], [b, UF_TOP]);
  outline.push([SOLE_END, UF_TOP]);
  for (let x = SOLE_END; x > -SOLE_END; x -= 0.25) outline.push([x, bot(x)]);
  mesh(plateGeom(outline, SOLE_Z - SOLE_T, SOLE_Z, (u, v, w) => [u, v, w], brakeHoles(node, side)), P, { parent: g });
  // półka dolna wzdłuż krzywizny spodu (odcinki co 0,25 m)
  const xs = [];
  for (let x = -SOLE_END; x < SOLE_END; x += 0.25) xs.push(x);
  xs.push(SOLE_END);
  const zc = (FLANGE_IN + SOLE_Z) / 2;
  const fl = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1];
    fl.push(beamGeom([a, bot(a) - 0.007, zc], [b, bot(b) - 0.007, zc], 0.014, SOLE_Z - FLANGE_IN));
  }
  merged(fl, P, { parent: g });
  // półka górna przerwana przy zaczepach
  merged(subtractRanges([-SOLE_END, SOLE_END], all.map((x) => [x - 0.16, x + 0.16]))
    .map(([a, b]) => boxGeom(b - a, 0.014, SOLE_Z - FLANGE_IN, [(a + b) / 2, UF_TOP - 0.007, zc], 0.003)), P, { parent: g });
  // żebra (przepony) po wewnętrznej stronie środnika, co ok. 1 m
  const ribs = [];
  for (let x = -SOLE_END + 0.5; x < SOLE_END - 0.4; x += 1.0) {
    if (all.some((s) => Math.abs(s - x) < 0.3) || Math.abs(side * x - PIVOT_OUT) < 0.35) continue;
    const yb = bot(x) + 0.014;
    ribs.push(boxGeom(0.01, UF_TOP - 0.014 - yb, SOLE_Z - SOLE_T - FLANGE_IN, [x, (yb + UF_TOP - 0.014) / 2, (FLANGE_IN + SOLE_Z - SOLE_T) / 2]));
  }
  merged(ribs, P, { parent: g });
  // przekładki przy zaczepach (wspornik zaczepu przyspawany do środnika)
  merged(all.map((x) => boxGeom(0.2, 0.09, SOLE_Z - SOLE_T - (SPIG_Z + 0.12), [x, SPIG_Y - 0.17, (SPIG_Z + 0.12 + SOLE_Z - SOLE_T) / 2])), M.paintDark, { parent: g });
  // spoiny środnika z półką dolną na prostych odcinkach (od wewnątrz)
  for (const [a, b] of [[-SOLE_END, BELLY.xOut[0]], [BELLY.xIn[0], BELLY.xIn[1]], [BELLY.xOut[1], SOLE_END]].map(([p, q]) => sorted(side * p, side * q))) {
    weld([a, bot(a) + 0.005, SOLE_Z - SOLE_T - 0.004], [b, bot(b) + 0.005, SOLE_Z - SOLE_T - 0.004], 0.005, { parent: g });
  }
  // uchwyty do podnoszenia wagonu: przy belce skrętowej i przy przegubie
  for (const xp of [PIVOT_OUT - 0.4, -(HALF_LEN - 0.95)]) {
    const xl = side * xp;
    box(0.3, 0.06, 0.04, M.paintDark, { pos: [xl, BELLY.yEnd + 0.04, SOLE_Z + 0.02], r: 0.006, parent: g });
    bolts([-0.1, 0.1].map((dx) => ({ pos: [xl + dx, BELLY.yEnd + 0.04, SOLE_Z + 0.04], dir: [0, 0, 1] })), 0.016, M.bolt, { parent: g, stick: 0 });
  }
  return g;
}

// Skrzynka belki końcowej (wspólna dla czołowej i przegubowej), koniec +x, lico w xf.
// Na zewnątrz od z = NOTCH_Z górna część jest obniżona – tam stoją wsporniki stałych zaczepów.
function endBeamBox(g, y0, xf) {
  const P = M.paintBody, t = 0.012, yN = SPIG_Y - 0.225;
  const low = y0 < yN; // belka głęboka (czołowa) ma dół na całą szerokość; płytka (przegubowa) tylko środek
  const zb = low ? SOLE_Z - SOLE_T : NOTCH_Z;
  if (low) boxFromTo([xf - t, xf], [y0, yN], [-SOLE_Z, SOLE_Z], P, { r: 0.004, parent: g });
  boxFromTo([xf - t, xf], [low ? yN : y0, UF_TOP], [-NOTCH_Z, NOTCH_Z], P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, xf - t], [UF_TOP - t, UF_TOP], [-NOTCH_Z, NOTCH_Z], P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, xf - t], [y0, y0 + t], [-zb, zb], P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, HEAD_X + t], [y0, UF_TOP], [-NOTCH_Z, NOTCH_Z], P, { r: 0.004, parent: g });
  for (const s of [1, -1]) {
    boxFromTo([HEAD_X + t, xf - t], [y0 + t, UF_TOP - t], sorted(s * (NOTCH_Z - t), s * NOTCH_Z), P, { r: 0.003, parent: g });
    weld([HEAD_X, y0 + 0.01, s * (NOTCH_Z - 0.006)], [HEAD_X, UF_TOP - 0.01, s * (NOTCH_Z - 0.006)], 0.006, { parent: g });
  }
}

// Belka czołowa (koniec 1): skrzynka, nakładki pod zderzaki, otwór haka
export function buildHeadstock() {
  const g = part('belka_czolowa');
  const P = M.paintBody;
  const y0 = 0.84, xf = HALF_LEN - 0.012;
  const BUF_Z = 0.875; // pół rozstawu osi zderzaków (1 750 / 2, UIC 528)
  endBeamBox(g, y0, HALF_LEN);
  for (const s of [1, -1]) {
    boxFromTo([xf, HALF_LEN], [BUF_Y - 0.19, Math.min(BUF_Y + 0.19, UF_TOP)], [s * BUF_Z - 0.2, s * BUF_Z + 0.2], P, { r: 0.004, parent: g });
    merged([-0.12, 0.12].map((dz) => boxGeom(0.12, UF_TOP - y0 - 0.024, 0.01, [(HEAD_X + xf) / 2, (y0 + UF_TOP) / 2, s * BUF_Z + dz])), P, { parent: g });
  }
  // otwór haka cięgłowego z ramką i gumową uszczelką
  const hy = [BUF_Y - 0.1, BUF_Y + 0.08], hz = 0.08, cy = (hy[0] + hy[1]) / 2;
  merged([
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[1] + 0.015, 0]),
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, cy, hz + 0.015]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, cy, -hz - 0.015]),
  ], P, { parent: g });
  box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, cy, 0], r: 0.002, parent: g });
  return g;
}

// Belka przegubowa (koniec 2): skrzynka płytsza od dołu (pod nią przechodzi przewód główny),
// na licu nakładka pod ramię przegubu. Kształt liczony dla końca +x, potem obrócony na −x.
export function buildArticulationBeam() {
  const g = part('belka_przegubowa');
  const inner = new THREE.Group();
  endBeamBox(inner, ART_BOTTOM, HALF_LEN);
  box(0.016, UF_TOP - ART_BOTTOM - 0.02, 0.5, M.paintBody, { pos: [HALF_LEN - 0.02, (UF_TOP + ART_BOTTOM) / 2, 0], r: 0.004, parent: inner });
  for (const s of [1, -1]) weld([HALF_LEN - 0.03, ART_BOTTOM + 0.01, s * 0.25], [HALF_LEN - 0.03, UF_TOP - 0.01, s * 0.25], 0.006, { parent: inner });
  inner.rotation.y = Math.PI;
  g.add(inner);
  return g;
}

// Belka skrętowa nad wózkiem skrajnym (początek układu = oś czopa skrętu)
export function buildBolster() {
  const g = part('belka_skretowa');
  const P = M.paintBody;
  slot(g, 'czop_skretu', { pos: [0, 0.865, 0], explode: [0, -0.35, 0] });
  const zc = 0.95, ze = SOLE_Z - SOLE_T, yb = 0.95, ye = 1.0;
  const sh = new THREE.Shape();
  sh.moveTo(-ze, UF_TOP); sh.lineTo(ze, UF_TOP); sh.lineTo(ze, ye); sh.lineTo(zc, yb);
  sh.lineTo(-zc, yb); sh.lineTo(-ze, ye); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
  geo.translate(0, 0, -0.18);
  geo.rotateY(Math.PI / 2);
  mesh(geo, P, { parent: g });
  // przeciwślizgi nad ślizgami bocznymi wózka
  for (const z of [0.82, -0.82]) {
    box(0.2, 0.13, 0.12, P, { pos: [0, 0.88, z], r: 0.008, parent: g });
    box(0.18, 0.012, 0.1, M.steelMachined, { pos: [0, 0.809, z], r: 0.002, parent: g });
  }
  const ribs = [];
  for (const z of [-0.55, -0.3, 0.3, 0.55]) for (const dx of [-0.19, 0.19]) ribs.push(boxGeom(0.02, UF_TOP - yb - 0.02, 0.012, [dx, (yb + UF_TOP) / 2, z]));
  merged(ribs, P, { parent: g });
  for (const s of [1, -1]) for (const dx of [-0.186, 0.186]) weld([dx, ye, s * (ze - 0.004)], [dx, UF_TOP - 0.01, s * (ze - 0.004)], 0.006, { parent: g });
  return g;
}

// Belka środkowa: dwa ceowniki wzdłuż osi członu (przy czole – urządzenie cięgłowe)
export function buildCenterSill() {
  const g = part('belka_srodkowa');
  const P = M.paintBody;
  const y0 = 0.99, y1 = UF_TOP, t = 0.01, fl = 0.08;
  for (const s of [1, -1]) {
    boxFromTo([-HEAD_X, HEAD_X], [y0, y1], sorted(s * 0.13, s * (0.13 + t)), P, { r: 0.003, parent: g });
    boxFromTo([-HEAD_X, HEAD_X], [y0, y0 + t], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
    boxFromTo([-HEAD_X, HEAD_X], [y1 - t, y1], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
  }
  // przewiązki pod półką dolną
  const ties = [];
  for (let x = -HEAD_X + 0.7; x < HEAD_X - 0.5; x += 1.5) ties.push(boxGeom(0.08, 0.01, 0.26, [x, y0 - 0.005, 0]));
  merged(ties, P, { parent: g });
  return g;
}

// Poprzecznice zwykłe: dwuteowniki między belką środkową a ostojnicami (szeroka półka dolna –
// do niej mocowane są wsporniki hamulca i wieszaki przewodu głównego)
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

// Poprzecznice zaczepów składanych: blachownice, część zewnętrzna (od z = 1,0) obniżona – na niej
// stoi wspornik zaczepu. Zaczepy stałe stoją na belkach końcowych (czołowej i przegubowej).
export function buildSpigotCrossBearers() {
  const g = part('poprzecznice_zaczepow');
  const webs = [], fl = [];
  const z0 = 0.21, z1 = SOLE_Z - SOLE_T, zs = 1.0;
  for (const x of FOLD_X) {
    const yt = SPIG_Y - 0.26, yb = yt - 0.11; // góra = spód wspornika zaczepu składanego
    for (const s of [1, -1]) {
      const o = [[z0, MOUNT_Y], [zs - 0.1, MOUNT_Y], [zs, yb], [z1, yb], [z1, yt], [zs, yt], [zs, UF_TOP], [z0, UF_TOP]]
        .map(([z, y]) => [s * z, y]);
      if (s < 0) o.reverse();
      webs.push(plateGeom(o, x - 0.006, x + 0.006, (u, v, w) => [w, v, u]));
      const mid = (a, b) => [s * (a + b) / 2, b - a];
      const [zi, li] = mid(z0, zs), [zo, lo] = mid(zs, z1);
      fl.push(boxGeom(0.1, 0.012, li, [x, UF_TOP - 0.006, zi], 0.003));
      fl.push(boxGeom(0.1, 0.012, lo, [x, yt - 0.006, zo], 0.003));
      fl.push(boxGeom(0.1, 0.012, lo, [x, yb + 0.006, zo], 0.003));
      fl.push(boxGeom(0.1, 0.012, zs - 0.1 - z0, [x, MOUNT_Y + 0.006, s * (z0 + zs - 0.1) / 2], 0.003));
      fl.push(beamGeom([x, MOUNT_Y + 0.006, s * (zs - 0.1)], [x, yb + 0.006, s * zs], 0.012, 0.1));
    }
  }
  merged(webs, M.paintBody, { parent: g });
  merged(fl, M.paintBody, { parent: g });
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
  sggmrss: buildSggmrss,
  czlon_sggmrss: buildMember,
  ostoja_sggmrss: buildUnderframe,
  ostojnica_sggmrss: buildSoleBar,
  belka_czolowa_sggmrss: buildHeadstock,
  belka_przegubowa_sggmrss: buildArticulationBeam,
  belka_skretowa_sggmrss: buildBolster,
  belka_srodkowa_sggmrss: buildCenterSill,
  poprzecznice_sggmrss: buildCrossBearers,
  poprzecznice_zaczepow_sggmrss: buildSpigotCrossBearers,
  zaczepy_sggmrss: buildSpigots,
};
