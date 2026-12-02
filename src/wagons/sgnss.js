// Wagon Sgnss (czteroosiowa platforma szkieletowa do kontenerów i nadwozi wymiennych 60', 120 km/h)
// – ostoja szkieletowa bez podłogi, zaczepy kontenerowe, hamulec postojowy obsługiwany z ziemi
// i rozmieszczenie wspólnych podzespołów (wózki Y25, cięgła i zderzaki, hamulec zespolony).
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/sgnss.json):
//   ORLOV, Sgnss 60' (wersja wzorcowa modelu): długość ze zderzakami 19 740 mm, rozstaw czopów
//   skrętu 13 800 mm, długość ładunkowa 18 500 mm, wysokość płaszczyzny ładunkowej kontenerów
//   1 095 mm, wysokość osi zderzaków 1 025 mm, wózki Y25 Ls1-K (rozstaw osi 1 800 mm, koło Ø920 mm).
//   Lica belek czołowych: 19 740 − 2 × 620 mm (długość zderzaka – Đuro Đaković) = 18 500 mm,
//   czyli tyle, ile długość ładunkowa z ORLOV.
//   Đuro Đaković, karta Sgnss 60' (2024): zderzak 620 mm, ostojnice rybie (kształt z rysunku),
//   hamulec postojowy obsługiwany z ziemi (koło ręczne na ostojnicy – rysunek), rzędy zaczepów
//   odczytane z rysunku (pokrywają się z narożami kontenerów ISO, patrz niżej).
//   William Cook Intermodal – rozstaw naroży kontenerów ISO: 20' – 5 853 mm, 30' – 8 918 mm,
//   40' – 11 985 mm; długości 6 058 / 9 125 / 12 192 mm.
// Pozostałe wymiary (przekroje belek, wysokość ostoi, rozstaw poprzecznic, kształt ostojnicy
// przeniesiony z rysunku Đuro Đaković) – SZACUNKOWE, do sprawdzenia na wagonie.
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rod, bolts, weld, beamGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';
import { cfg as brakeCfg, layout as brakeLayout } from '../components/hamulec/config.js';

// ---------- Wymiary wagonu (ORLOV) ----------
export const PIVOT_X = 6.9;     // pół rozstawu czopów skrętu (13 800 / 2)
export const HALF_LEN = 9.25;   // lico belki czołowej (18 500 / 2 – patrz nagłówek)
export const BUF_Y = 1.025;     // oś zderzaków (ORLOV: 1 025 mm)
const SPIG_Y = 1.095;           // płyta oporowa zaczepu = płaszczyzna ładunkowa (ORLOV: 1 095 mm)

// ---------- Wymiary SZACUNKOWE ----------
const UF_TOP = 1.075;           // góra ostoi (płyty zaczepów 20 mm wyżej) – SZACUNKOWE
const SOLE_Z = 1.29;            // zewnętrzna ściana środnika ostojnicy – SZACUNKOWE
const SOLE_T = 0.012;           // grubość środnika ostojnicy – SZACUNKOWE
const FLANGE_IN = 1.18;         // wewnętrzna krawędź półek ostojnicy – SZACUNKOWE
export const HEAD_X = HALF_LEN - 0.16; // wewnętrzna ściana belki czołowej – SZACUNKOWE
const MOUNT_Y = 0.96;           // spód poprzecznic i belki środkowej (tu wiszą elementy hamulca) – SZACUNKOWE
const CROSS_X = [-4.6, 4.6];    // poprzecznice zwykłe – SZACUNKOWE
const NOTCH_Z = 0.99;           // belka czołowa obniżona na zewnątrz od tego z (wsporniki stałych zaczepów)
const ZS = 0.9;                 // poprzecznica zaczepu obniżona na zewnątrz od tego z – SZACUNKOWE

// ---------- Zaczepy kontenerowe ----------
// Rozstaw poprzeczny 2 259 mm – SZACUNKOWE (wartość z ISO 1161, nie potwierdzona w źródle).
// Rzędy wzdłuż wagonu wyliczone z wymiarów ISO; ten sam układ widać na rysunku Đuro Đaković
// (odczyt z rysunku: ±9,05 / 7,38 / 6,00 / 3,21 / 2,92 / 1,53 / 0,14 m od środka) – SZACUNKOWE.
const SPIG_Z = 2.259 / 2;
const C20 = (6.058 - 5.853) / 2;  // od końca kontenera 20' do środka otworu naroża
const GAP = 12.192 - 2 * 6.058;   // odstęp dwóch 20' w miejscu 40' (76 mm)
const X_MID20 = 5.853 / 2;                    // 20' w środku (układ 3 × 20')
const X_OUT20 = 6.058 / 2 + GAP + C20;        // wewnętrzne naroża skrajnych 20' (3 × 20')
const X_END = X_OUT20 + 5.853;                // skrajne naroża (3 × 20', 2 × 30')
const X_CEN = X_END - 8.918;                  // wewnętrzne naroża 2 × 30' (≈ 2 × 20' w środku)
const X_40 = 11.985 / 2;                      // naroża 40' / 45' w środku (= skrajne naroża 2 × 20' w środku)
// Rzędy 7,39 / 1,53 m z rysunku: różnica = rozstaw naroży 20' (5 853), suma = rozstaw naroży 30' (8 918)
// – czyli 20' przesunięty ku końcowi albo 30' na środku wagonu (interpretacja SZACUNKOWA).
const X_A = (8.918 + 5.853) / 2;              // 7,3855 m
const X_B = (8.918 - 5.853) / 2;              // 1,5325 m
// Położenia od końca 1 do końca 2; skrajne – stałe, pozostałe – składane.
// Kolejność musi się zgadzać z data/sgnss.json.
const XS = [X_END, X_A, X_40, X_OUT20, X_MID20, X_B, X_CEN];
export const ZACZEPY_X = [...XS, ...XS.slice().reverse().map((x) => -x)];
const isFixed = (x) => Math.abs(x) > X_END - 0.01;
const FOLD_X = ZACZEPY_X.filter((x) => !isFixed(x));
// ostojnica kończy się przy wsporniku stałego zaczepu (wspornik łączy ją z belką czołową) – SZACUNKOWE
const SOLE_END = X_END - 0.115;

// Ostojnica rybia – kształt wg rysunku Đuro Đaković (SZACUNKOWE): spód 0,95 m nad wózkami,
// 0,33 m w środkowej części wagonu, przejście między 3,42 a 5,3 m od środka
const BELLY = { yEnd: 0.95, yMid: 0.33, x0: 3.42, x1: 5.3 };
function soleBottom(x) {
  const a = Math.abs(x);
  if (a >= BELLY.x1) return BELLY.yEnd;
  if (a <= BELLY.x0) return BELLY.yMid;
  const t = (a - BELLY.x0) / (BELLY.x1 - BELLY.x0);
  return BELLY.yMid + (BELLY.yEnd - BELLY.yMid) * (1 - Math.cos(t * Math.PI)) / 2;
}

// Hamulec postojowy obsługiwany z ziemi (Đuro Đaković): koło ręczne na ostojnicy strony 1,
// położenie wg rysunku (ok. 2,7 m od środka ku końcowi 2, oś koła ok. 0,68 m nad główką szyny)
// – SZACUNKOWE. R – promień koła (SZACUNKOWE).
const HB = { x: -2.69, y: 0.68, z: SOLE_Z + 0.1, R: 0.25 };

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

export function buildSgnss() {
  const g = part('sgnss');
  slot(g, 'ostoja', { explode: [0, 0.5, 0] });
  slot(g, 'zaczepy', { explode: [0, 1.6, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // hamulec zespolony – układ elementów przesunięty przez "uklad" w data/sgnss.json
  slot(g, 'hamulec', { explode: [0, -0.25, 0] });
  // oznakowanie (napisy i znaki na ostojnicach i belkach czołowych) – położenia w data/sgnss.json
  slot(g, 'oznakowanie', {});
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
  slot(g, 'stezenia', { explode: [0, 0.8, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Węzeł "hamulec" wagonu (parametry hamulca zespolonego)
function brakeNode(node) {
  let root = node;
  while (root.parent) root = root.parent;
  return root.children?.find((c) => c.id === 'hamulec');
}

// Otwory w środniku ostojnicy: cięgła hamulca wyprowadzone na bok wagonu (dźwignia przestawiacza
// próżny/ładowny, cięgło luzownika) i – po stronie 1 – wałek koła hamulca postojowego.
function soleHoles(node, side) {
  const ham = brakeNode(node);
  if (!ham) return [];
  const c = brakeCfg(ham);
  const lay = brakeLayout(c);
  const pts = [[lay.release[0] + 0.06, 0.835, 0.03]];                    // cięgło luzownika – na oba boki
  if (side > 0) pts.push([lay.loadValve[0], lay.loadValve[1], 0.03]);    // dźwignia przestawiacza – strona 1
  // w układzie ostojnicy strona 2 jest obrócona o 180° (x → −x)
  const out = pts.map(([x, y, r]) => [side * x, y, r]).filter(([x, y]) => y > soleBottom(x) + 0.05 && y < UF_TOP - 0.05);
  if (side > 0 && c.hamulec_reczny) out.push([HB.x, HB.y, 0.03]);       // wałek koła ręcznego
  return out;
}

// Ostojnica (strona +z): głęboka blachownica rybia (fish-belly) – główna belka nośna wagonu
// szkieletowego. Przy zaczepach składanych wycięcie w środniku na ucha zawiasu, przy wszystkich
// zaczepach przerwa w półce górnej i przekładka pod wspornik zaczepu.
export function buildSoleBar(node) {
  const g = part('ostojnica');
  const P = M.paintBody;
  const side = node.id === 'ostojnica_2' ? -1 : 1;
  const notches = mergeRanges(FOLD_X.map((x) => [x - 0.16, x + 0.16]));
  const NOTCH_Y = SPIG_Y - 0.135; // dno wycięcia pod ucha zawiasu – SZACUNKOWE
  // obrys środnika w płaszczyźnie (x, y)
  const outline = [[-SOLE_END, soleBottom(-SOLE_END)], [-SOLE_END, UF_TOP]];
  for (const [a, b] of notches) outline.push([a, UF_TOP], [a, NOTCH_Y], [b, NOTCH_Y], [b, UF_TOP]);
  outline.push([SOLE_END, UF_TOP]);
  for (let x = SOLE_END; x > -SOLE_END; x -= 0.2) outline.push([x, soleBottom(x)]);
  mesh(plateGeom(outline, SOLE_Z - SOLE_T, SOLE_Z, (u, v, w) => [u, v, w], soleHoles(node, side)), P, { parent: g });
  // półka dolna wzdłuż spodu (odcinki co 0,2 m)
  const fl = [];
  const xs = [];
  for (let x = -SOLE_END; x < SOLE_END; x += 0.2) xs.push(x);
  xs.push(SOLE_END);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1];
    fl.push(beamGeom([a, soleBottom(a) - 0.008, (FLANGE_IN + SOLE_Z) / 2], [b, soleBottom(b) - 0.008, (FLANGE_IN + SOLE_Z) / 2], 0.016, SOLE_Z - FLANGE_IN));
  }
  merged(fl, P, { parent: g });
  // półka górna przerwana przy zaczepach
  const top = subtractRanges([-SOLE_END, SOLE_END], ZACZEPY_X.map((x) => [x - 0.16, x + 0.16]))
    .map(([a, b]) => boxGeom(b - a, 0.014, SOLE_Z - FLANGE_IN, [(a + b) / 2, UF_TOP - 0.007, (FLANGE_IN + SOLE_Z) / 2], 0.003));
  merged(top, P, { parent: g });
  // żebra pionowe (przepony) po wewnętrznej stronie środnika
  const ribs = [];
  for (let x = -SOLE_END + 0.55; x < SOLE_END - 0.4; x += 0.9) {
    if (ZACZEPY_X.some((s) => Math.abs(s - x) < 0.3) || Math.abs(Math.abs(x) - PIVOT_X) < 0.35) continue;
    if (side > 0 && Math.abs(x - HB.x) < 0.2) continue; // miejsce na przekładnię hamulca postojowego
    const yb = soleBottom(x) + 0.016;
    ribs.push(boxGeom(0.01, UF_TOP - 0.014 - yb, SOLE_Z - SOLE_T - FLANGE_IN, [x, (yb + UF_TOP - 0.014) / 2, (FLANGE_IN + SOLE_Z - SOLE_T) / 2]));
  }
  merged(ribs, P, { parent: g });
  // przekładki przy zaczepach (wspornik zaczepu przyspawany do środnika)
  merged(ZACZEPY_X.map((x) => boxGeom(0.2, 0.09, SOLE_Z - SOLE_T - (SPIG_Z + 0.12), [x, SPIG_Y - 0.17, (SPIG_Z + 0.12 + SOLE_Z - SOLE_T) / 2])), M.paintDark, { parent: g });
  // spoiny środnika z półką dolną (od wewnątrz, na prostych odcinkach)
  for (const [a, b] of [[-SOLE_END, -BELLY.x1], [-BELLY.x0, BELLY.x0], [BELLY.x1, SOLE_END]]) {
    weld([a, soleBottom(a) + 0.005, SOLE_Z - SOLE_T - 0.004], [b, soleBottom(b) + 0.005, SOLE_Z - SOLE_T - 0.004], 0.005, { parent: g });
  }
  // uchwyty do podnoszenia wagonu przy belkach skrętowych
  for (const sx of [1, -1]) {
    box(0.3, 0.06, 0.04, M.paintDark, { pos: [sx * (PIVOT_X - 0.45), BELLY.yEnd + 0.04, SOLE_Z + 0.02], r: 0.006, parent: g });
    bolts([-0.1, 0.1].map((dx) => ({ pos: [sx * (PIVOT_X - 0.45) + dx, BELLY.yEnd + 0.04, SOLE_Z + 0.04], dir: [0, 0, 1] })), 0.016, M.bolt, { parent: g, stick: 0 });
  }
  return g;
}

// Belka czołowa (koniec +x): skrzynka obniżona na zewnątrz od z = NOTCH_Z (tam stoją wsporniki
// stałych zaczepów), nakładki pod zderzaki, otwór haka.
export function buildHeadstock() {
  const g = part('belka_czolowa');
  const P = M.paintBody;
  const t = 0.012, y0 = 0.84, xf = HALF_LEN - t;
  const BUF_Z = 0.875; // pół rozstawu osi zderzaków (1 750 / 2, UIC 528)
  // blacha czołowa na całą szerokość; blacha górna i ściana wewnętrzna tylko do z = NOTCH_Z
  // (dalej na zewnątrz stoją wsporniki stałych zaczepów)
  boxFromTo([xf - t, xf], [y0, UF_TOP], [-SOLE_Z, SOLE_Z], P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, xf - t], [UF_TOP - t, UF_TOP], [-NOTCH_Z, NOTCH_Z], P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, xf - t], [y0, y0 + t], [-NOTCH_Z, NOTCH_Z], P, { r: 0.004, parent: g });
  boxFromTo([HEAD_X, HEAD_X + t], [y0, UF_TOP], [-NOTCH_Z, NOTCH_Z], P, { r: 0.004, parent: g });
  // ścianki zamykające skrzynkę po bokach
  for (const s of [1, -1]) boxFromTo([HEAD_X + t, xf - t], [y0 + t, UF_TOP - t], sorted(s * (NOTCH_Z - t), s * NOTCH_Z), P, { r: 0.003, parent: g });
  for (const s of [1, -1]) weld([HEAD_X, y0 + 0.01, s * (NOTCH_Z - 0.006)], [HEAD_X, UF_TOP - 0.01, s * (NOTCH_Z - 0.006)], 0.006, { parent: g });
  // nakładki pod zderzaki i żebra za nimi
  for (const s of [1, -1]) {
    boxFromTo([xf, HALF_LEN], [BUF_Y - 0.19, UF_TOP], [s * BUF_Z - 0.2, s * BUF_Z + 0.2], P, { r: 0.004, parent: g });
    const dzs = [-0.12, 0.12].filter((dz) => Math.abs(s * BUF_Z + dz) < NOTCH_Z - t);
    merged(dzs.map((dz) => boxGeom(0.12, UF_TOP - y0 - 2 * t, 0.01, [(HEAD_X + xf) / 2, (y0 + UF_TOP) / 2, s * BUF_Z + dz])), P, { parent: g });
  }
  // otwór haka cięgłowego z ramką
  const hy = [BUF_Y - 0.1, BUF_Y + 0.04], hz = 0.08;
  merged([
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[1] + 0.015, 0]),
    boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, hz + 0.015]),
    boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, -hz - 0.015]),
  ], P, { parent: g });
  box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, (hy[0] + hy[1]) / 2, 0], r: 0.002, parent: g });
  return g;
}

// Belka skrętowa: belka skrzynkowa w poprzek wagonu, nad wózkiem. Początek: oś czopa skrętu.
export function buildBolster() {
  const g = part('belka_skretowa');
  const P = M.paintBody;
  slot(g, 'czop_skretu', { pos: [0, 0.865, 0], explode: [0, -0.35, 0] });
  const sh = new THREE.Shape();
  const zc = 0.95, ze = SOLE_Z - SOLE_T, yb = 0.95, ye = 0.98;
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

// Belka środkowa: dwa ceowniki wzdłuż osi wagonu (przy końcach – urządzenie cięgłowe)
export function buildCenterSill() {
  const g = part('belka_srodkowa');
  const P = M.paintBody;
  const y0 = MOUNT_Y, y1 = UF_TOP, t = 0.01, fl = 0.08;
  for (const s of [1, -1]) {
    boxFromTo([-HEAD_X, HEAD_X], [y0, y1], sorted(s * 0.13, s * (0.13 + t)), P, { r: 0.003, parent: g });
    boxFromTo([-HEAD_X, HEAD_X], [y0, y0 + t], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
    boxFromTo([-HEAD_X, HEAD_X], [y1 - t, y1], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
  }
  // przewiązki od spodu (poza miejscami urządzenia cięgłowego i czopów skrętu)
  const ties = [];
  for (let x = -HEAD_X + 1.4; x < HEAD_X - 1.3; x += 1.5) {
    if (Math.abs(Math.abs(x) - PIVOT_X) < 0.4) continue;
    ties.push(boxGeom(0.08, 0.01, 0.26, [x, y0 - 0.005, 0]));
  }
  merged(ties, P, { parent: g });
  return g;
}

// Poprzecznice zwykłe: dwuteowniki między belką środkową a ostojnicami (szeroka półka dolna
// – do niej mocowane są wsporniki hamulca i wieszaki przewodu głównego)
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

// Poprzecznice zaczepów składanych: blachownice między belką środkową a ostojnicami; część
// zewnętrzna obniżona – na niej stoi wspornik zaczepu. Nad wózkami (rząd 7,39 m) część zewnętrzna
// nie może zejść niżej niż rama wózka – tam wspornik wisi na przekładce przy ostojnicy.
// Zaczepy stałe stoją na obniżonej części belki czołowej.
export function buildSpigotCrossBearers() {
  const g = part('poprzecznice_zaczepow');
  const webs = [], fl = [];
  const z0 = 0.21, z1 = SOLE_Z - SOLE_T, zs = ZS;
  for (const x of FOLD_X) {
    const overBogie = Math.abs(Math.abs(x) - PIVOT_X) < 1.5;
    const yt = SPIG_Y - 0.26;                 // góra części zewnętrznej = spód wspornika zaczepu składanego
    const yb = yt - 0.11;
    for (const s of [1, -1]) {
      const o = (overBogie
        ? [[z0, MOUNT_Y], [zs, MOUNT_Y], [zs, UF_TOP], [z0, UF_TOP]] // nad wózkiem: tylko część wewnętrzna
        : [[z0, MOUNT_Y], [zs - 0.1, MOUNT_Y], [zs, yb], [z1, yb], [z1, yt], [zs, yt], [zs, UF_TOP], [z0, UF_TOP]])
        .map(([z, y]) => [s * z, y]);
      if (s < 0) o.reverse();
      webs.push(plateGeom(o, x - 0.006, x + 0.006, (u, v, w) => [w, v, u]));
      const zz = (a, b) => [(s * a + s * b) / 2, Math.abs(b - a)];
      const [zi, li] = zz(z0, zs), [zo, lo] = zz(zs, z1);
      fl.push(boxGeom(0.1, 0.012, li, [x, UF_TOP - 0.006, zi], 0.003));
      if (overBogie) {
        fl.push(boxGeom(0.1, 0.012, li, [x, MOUNT_Y + 0.006, zi], 0.003));
        continue;
      }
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

// Stężenia ukośne (krzyżulce) w płaszczyźnie ostoi – ostoja szkieletowa bez podłogi.
// Pola między poprzecznicami bez zaczepów; układ SZACUNKOWY.
const BRACE_BAYS = [[3.4, 4.45], [-4.45, -3.4], [1.7, 2.75], [-2.75, -1.7], [0.3, 1.4], [-1.4, -0.3]];
export function buildBraces() {
  const g = part('stezenia');
  const y = UF_TOP - 0.035, z0 = 0.22, z1 = FLANGE_IN - 0.01, w = 0.08, t = 0.01;
  const plates = [];
  const strip = (a, b) => {
    // pas o szerokości w między punktami a i b w płaszczyźnie (x, z)
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    const nx = (-dz / l) * w / 2, nz = (dx / l) * w / 2;
    const o = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
    return plateGeom(o, y - t / 2, y + t / 2, (u, v, ww) => [u, ww, v]);
  };
  for (const [xa, xb] of BRACE_BAYS) for (const s of [1, -1]) {
    plates.push(strip([xa, s * z0], [xb, s * z1]));
    plates.push(strip([xb, s * z0], [xa, s * z1]));
  }
  merged(plates, M.paintBody, { parent: g });
  // blachy węzłowe w miejscu skrzyżowania
  const gus = [];
  for (const [xa, xb] of BRACE_BAYS) for (const s of [1, -1]) gus.push(boxGeom(0.16, 0.008, 0.16, [(xa + xb) / 2, y + t / 2 + 0.004, s * (z0 + z1) / 2], 0.002));
  merged(gus, M.paintDark, { parent: g });
  return g;
}

// ======================= ZACZEPY KONTENEROWE =======================

// Gniazda dla wspólnych zaczepów (components/ladunek.json). Numeracja od końca 1 do końca 2,
// nieparzyste – strona 1 (+z), parzyste – strona 2 (−z).
export function buildSpigots() {
  const g = part('zaczepy');
  ZACZEPY_X.forEach((x, i) => {
    slot(g, `zaczep_${2 * i + 1}`, { pos: [x, SPIG_Y, SPIG_Z], explode: [0, 0.3, 0.35] });
    slot(g, `zaczep_${2 * i + 2}`, { pos: [x, SPIG_Y, -SPIG_Z], rot: [0, Math.PI, 0], explode: [0, 0.3, -0.35] });
  });
  return g;
}

// Wspornik zaczepu nad wózkiem (rząd 7,39 m): przy płaszczyźnie ładunkowej 1 095 mm zwykły
// wspornik (0,2 m wysokości, components/ladunek) wchodziłby w sprężyny usprężynowania Y25.
// Ten builder zastępuje wspólny "wspornik_zaczepu" tylko w Sgnss: w rzędach nad wózkami buduje
// płytszy wspornik (SZACUNKOWE – kształt do sprawdzenia na wagonie), w pozostałych – wspólny.
const SHALLOW_H = 0.1;                 // wysokość płytkiego wspornika – SZACUNKOWE
const HINGE_Y = -0.08, HINGE_Z = 0.15; // oś zawiasu zaczepu składanego (jak w components/ladunek)
function spigotX(node) {
  const n = Number(node.parent?.id?.split('_').pop());
  if (node.parent?.parent?.id !== 'zaczepy' || !n) return null;
  return ZACZEPY_X[Math.floor((n - 1) / 2)];
}
export function buildSpigotBracketSgnss(node) {
  const x = spigotX(node);
  if (x === null || Math.abs(Math.abs(x) - PIVOT_X) > 1.5) return cargoBuilders.wspornik_zaczepu(node);
  const g = part('wspornik_zaczepu');
  const P = M.paintDark;
  const topY = -0.06, H = SHALLOW_H; // tylko zaczep składany (rząd nad wózkiem)
  merged([
    boxGeom(0.012, H, 0.24, [-0.1, topY - H / 2, 0]),
    boxGeom(0.012, H, 0.24, [0.1, topY - H / 2, 0]),
    boxGeom(0.212, 0.012, 0.24, [0, topY - H + 0.006, 0]),
    boxGeom(0.212, 0.012, 0.24, [0, topY - 0.006, 0]),
  ], P, { parent: g });
  // ucha zawiasu i sworzeń
  for (const dx of [-0.125, 0.125]) box(0.02, 0.08, 0.07, P, { pos: [dx, HINGE_Y, HINGE_Z - 0.01], r: 0.006, parent: g });
  cylinder(0.014, 0.29, M.steelMachined, { axis: 'x', pos: [0, HINGE_Y, HINGE_Z], parent: g });
  for (const dx of [-0.145, 0.145]) cylinder(0.022, 0.01, M.steelRaw, { axis: 'x', pos: [dx, HINGE_Y, HINGE_Z], parent: g });
  // zatrzask blokujący głowicę (czerwony uchwyt)
  box(0.03, 0.05, 0.03, M.steelRaw, { pos: [0, topY - 0.03, -0.135], r: 0.005, parent: g });
  box(0.012, 0.012, 0.07, M.paintRed, { pos: [0, topY - 0.05, -0.17], r: 0.004, parent: g });
  // spoiny do przekładki na ostojnicy
  for (const dx of [-0.1, 0.1]) weld([dx, topY - H, 0.06], [dx, topY - H, 0.12], 0.006, { parent: g });
  return g;
}

// ======================= HAMULEC POSTOJOWY =======================
// Hamulec postojowy obsługiwany z ziemi (Đuro Đaković) – koło ręczne na ostojnicy strony 1,
// a nie na ścianie czołowej jak we wspólnym module. Ten builder zastępuje wspólny "hamulec_reczny"
// tylko dla Sgnss (położenia SZACUNKOWE). Cięgło prowadzi do dźwigni stałej hamulca
// z układu wspólnego (layout() z src/components/hamulec/config.js).
export function buildHandBrakeSgnss(node) {
  const g = part('hamulec_reczny');
  const lay = brakeLayout(brakeCfg(node));
  const { x, y, z, R } = HB;
  const zin = SOLE_Z - SOLE_T; // wewnętrzna ściana środnika
  // koło ręczne w płaszczyźnie xy (oś wzdłuż z – do obsługi z ziemi)
  mesh(new THREE.TorusGeometry(R, 0.015, 10, 48), M.paintDark, { pos: [x, y, z], parent: g });
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + Math.PI / 2;
    rod([x, y, z], [x + Math.cos(a) * R, y + Math.sin(a) * R, z], 0.011, M.paintDark, { seg: 8, parent: g });
  }
  cylinder(0.04, 0.06, M.paintDark, { axis: 'z', pos: [x, y, z], parent: g });
  // rękojeść obrotowa na wieńcu
  cylinder(0.012, 0.08, M.paintRed, { axis: 'z', pos: [x + R, y, z + 0.04], seg: 10, parent: g });
  // wałek koła (przez otwór w środniku) i łożysko na zewnętrznej ścianie ostojnicy
  cylinder(0.018, z - zin + 0.04, M.steelRaw, { axis: 'z', pos: [x, y, (z + zin - 0.04) / 2], seg: 12, parent: g });
  box(0.1, 0.1, 0.05, M.paintDark, { pos: [x, y, SOLE_Z + 0.026], r: 0.01, parent: g });
  bolts([[-0.035, 0.035], [0.035, 0.035], [-0.035, -0.035], [0.035, -0.035]].map(([dx, dy]) => ({ pos: [x + dx, y + dy, SOLE_Z + 0.052], dir: [0, 0, 1] })), 0.008, M.bolt, { parent: g, stick: 0 });
  // przekładnia (skrzynka) po wewnętrznej stronie środnika
  box(0.14, 0.12, 0.07, M.paintDark, { pos: [x, y, zin - 0.037], r: 0.012, parent: g });
  // cięgło do dźwigni stałej hamulca
  const p0 = [x, y - 0.04, zin - 0.075];
  const p1 = [x + 0.15, 0.78, lay.hb.leverZ];
  const p2 = [lay.lever2X, lay.leverY, lay.hb.leverZ];
  rod(p0, p1, 0.013, M.steelRaw, { seg: 10, parent: g });
  rod(p1, p2, 0.013, M.steelRaw, { seg: 10, parent: g });
  mesh(new THREE.SphereGeometry(0.02, 10, 8), M.steelRaw, { pos: p1, parent: g });
  // tabliczka (biała) nad kołem
  box(0.24, 0.1, 0.004, M.paintWhite, { pos: [x, y + R + 0.12, SOLE_Z + 0.002], r: 0.002, parent: g });
  return g;
}

// Wszystkie buildery, których potrzebuje Sgnss (wagon + wspólne podzespoły)
export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...markingBuilders,
  hamulec_reczny: buildHandBrakeSgnss, // zastępuje wspólny (koło na ostojnicy, obsługa z ziemi)
  wspornik_zaczepu: buildSpigotBracketSgnss, // nad wózkami płytszy wspornik, poza tym wspólny
  sgnss: buildSgnss,
  ostoja_sgnss: buildUnderframe,
  ostojnica_sgnss: buildSoleBar,
  belka_czolowa_sgnss: buildHeadstock,
  belka_skretowa_sgnss: buildBolster,
  belka_srodkowa_sgnss: buildCenterSill,
  poprzecznice_sgnss: buildCrossBearers,
  poprzecznice_zaczepow_sgnss: buildSpigotCrossBearers,
  stezenia_sgnss: buildBraces,
  zaczepy_sgnss: buildSpigots,
};
