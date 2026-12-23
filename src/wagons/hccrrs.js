// Wagon Hccrrs – kryta dwupoziomowa jednostka dwuczłonowa do przewozu samochodów.
// Dwa człony połączone sprzęgiem stałym (drążkiem), każdy na dwóch wózkach. Ten plik buduje ostoje
// członów, pudło (ściany boczne, dach), osłonę przejścia między członami i przewód hamulcowy
// łączący człony; pokłady, najazdy, słupy, drzwi czołowe i drążek – wspólne moduły etapu 18.
// WERSJA TYPOWA NA Y25: oryginał (DB Cargo Hccrrs 332) ma wózki z kołami Ø760 mm – w atlasie
// wszystkie wagony są na wózkach Y25 (decyzja projektowa, 9.12.2026).
// Układ wagonu: x wzdłuż (0 = środek jednostki, między członami), y w górę (0 = główka szyny), z w poprzek.
// Układ członu: x = 0 w środku członu, +x = czoło ze zderzakami i drzwiami czołowymi, −x = drążek
// sprzęgowy (człon 2 obrócony o 180°).
//
// Wymiary ze źródeł (pole "zrodla" w data/hccrrs.json), DB Cargo Hccrrs 332 (tekst i rysunek):
//   długość ze zderzakami 27 400 mm, czop 1 880 mm od lica belki czołowej, rozstaw czopów członu
//   9 000 mm, czopy wewnętrzne 4 400 mm, odstęp lic belek członów 640 mm, pokład dolny 850 mm nad
//   główką szyny między wózkami i 1 160 mm nad wózkami, wysokości ładunkowe 1 655 / 1 675 mm,
//   wysokość 4 291 mm (położenie transportowe G1), szerokość 3 083 mm, podłoga ze sklejki 30 mm,
//   ostoja spawana z dwiema ciągłymi ostojnicami i poprzecznicami, hamulec klockowy (K, Hccrrs 328).
// Pozostałe wymiary (przekroje belek, wysokość ostojnic, grubości blach, żebra ścian, położenia
// poprzecznic i osprzętu hamulca, kształt dachu) – SZACUNKOWE.
import { THREE, M, paint, part, slot, mesh, box, boxFromTo, merged, boxGeom, weld, bolts, beamGeom, inheritedParam } from '../lib/geom.js';
import { hatV, hatH } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, hopperFrameBuilders } from '../components/ostoja/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { deckBuilders } from '../components/poklad/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

// ---------- Wymiary ze źródeł ----------
export const END_X = 13.08;        // lico belki czołowej (27 400 / 2 − 0,62 m zderzaka)
export const GAP = 0.32;           // pół odstępu lic belek członów (640 / 2)
export const HALF_LEN = (END_X - GAP) / 2;   // pół długości członu: 6,38 m
export const U = GAP + HALF_LEN;             // środek członu od środka jednostki: 6,70 m
export const PIVOT = 4.5;          // czopy w członie: ±4,5 m (rozstaw 9 000 mm; 11 200 i 2 200 od środka)
const BODY_HALF_Z = 1.5415;        // pół szerokości pudła (3 083 mm)
const BODY_TOP = 4.291;            // wysokość pudła G1 (4 291 mm)

// ---------- Wymiary SZACUNKOWE ----------
// Oś zderzaków i drążka: UIC dopuszcza ok. 1 000–1 065 mm; niżej niż w innych wagonach, żeby
// urządzenie sprężyste haka (±0,1 m od osi) mieściło się pod pokładem dolnym na 1 160 mm.
const BUF_Y = 1.0;                 // SZACUNKOWE
const DRAW_Y = 0.97;               // oś drążka sprzęgowego – SZACUNKOWE (niżej niż zderzaki: obudowa drążka mieści się pod pokładem)
const BUF_Z = 0.875;               // pół rozstawu osi zderzaków (1 750 / 2, UIC 528)
const PLY_T = 0.03;                // grubość sklejki pokładu (DB Cargo: 30 mm)
const SOLE_Z = 1.29;               // zewnętrzna ściana środnika ostojnicy
const SOLE_T = 0.012;              // grubość środnika
const FLANGE = 0.1;                // szerokość półek ostojnicy
const HEAD_X = HALF_LEN - 0.2;     // wewnętrzna ściana belek końcowych
const WALL_IN = 1.5;               // wewnętrzna powierzchnia ścian bocznych
const WALL_T = 0.01;               // grubość blachy ściany
const RIB_D = BODY_HALF_Z - WALL_IN - WALL_T; // głębokość żeber ściany (do 3 083 mm szerokości)
const WALL_TOP = 3.3;              // góra ścian (przejście w dach)
const ROOF_T = 0.008;              // grubość blachy dachu
const SKIRT = 0.04;                // ściana sięga poniżej pokładu dolnego (osłania wspornik krawędzi)
// Profil pokładu dolnego w osi członu: 1 160 mm nad wózkami, 850 mm między wózkami (źródło) – ten
// sam profil w data/hccrrs.json (poklad_dolny)
const DECK = [[-6.33, 1.16], [-3.0, 1.16], [-2.4, 0.85], [2.4, 0.85], [3.0, 1.16], [6.2, 1.16]];
const deckY = (x) => {
  if (x <= DECK[0][0]) return DECK[0][1];
  for (let i = 0; i < DECK.length - 1; i++) {
    const [[xa, ya], [xb, yb]] = [DECK[i], DECK[i + 1]];
    if (x <= xb) return ya + ((yb - ya) * (x - xa)) / (xb - xa);
  }
  return DECK.at(-1)[1];
};
const FRAME_TOP = (x) => deckY(x) - PLY_T;     // góra ostoi = spód pokładu
// Spód ostojnicy: nad wózkami 0,26 m pod pokładem, między wózkami 0,36 m (ostojnica „rybia”)
const FRAME_BOT = (x) => {
  const a = Math.abs(x);
  const t = Math.min(1, Math.max(0, (a - 2.4) / 0.6)); // 0 = między wózkami, 1 = nad wózkami
  return 0.46 + (0.87 - 0.46) * t;
};
const BREAKS = [-HEAD_X, -3.0, -2.4, 2.4, 3.0, HEAD_X];
const LOW_CROSS = [-2.0, -0.7, 0.6, 1.9];       // poprzecznice między wózkami (położenia SZACUNKOWE)
const BOGIE_CROSS = [-5.1, -3.9, 3.9, 5.1];     // poprzecznice nad wózkami (między zestawami kołowymi 3,6 i 5,4 m)
const MOUNT_Y = FRAME_TOP(0) - 0.1;             // spód poprzecznic między wózkami (tu wiszą urządzenia hamulca)
const PAINT_WALL = paint(0x8a2a22);             // ściany boczne: czerwone (zdjęcie DB Cargo)

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
const alongX = (u, v, w) => [w, v, u];

// Blacha o obrysie 2D (z okrągłymi otworami) wyciągnięta na grubość w0..w1 (jak w Sggmrss)
function plateH(outline, w0, w1, map, holes = []) {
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

// Obrys otworu drzwiowego (jak param.drzwi w data/hccrrs.json) i przesunięcie linii o d (normalna na zewnątrz)
const OBRYS = [[1.38, 1.19], [1.38, 3.3], [1.275, 3.633], [0.976, 3.915], [0.528, 4.104], [0, 4.16]];
function offsetPath(ob, d) {
  const path = [...ob, ...ob.slice(0, -1).reverse().map(([a, y]) => [-a, y])];
  return path.map(([z, y], i) => {
    const q0 = path[Math.max(0, i - 1)], q1 = path[Math.min(path.length - 1, i + 1)];
    const dz = q1[0] - q0[0], dy = q1[1] - q0[1], l = Math.hypot(dz, dy) || 1;
    return [z + (dy / l) * d, y - (dz / l) * d];
  });
}
function doorParam(node) {
  const p = node ? inheritedParam(node, {}).drzwi : null;
  return { obrys: p?.obrys ?? OBRYS, portal: p?.portal ?? 0.1 };
}

// ======================= JEDNOSTKA =======================

export function buildHccrrs() {
  const g = part('hccrrs');
  slot(g, 'czlon_1', { pos: [U, 0, 0], explode: [1.6, 1.0, 0] });
  slot(g, 'czlon_2', { pos: [-U, 0, 0], rot: [0, Math.PI, 0], explode: [-1.6, 1.0, 0] });
  slot(g, 'sprzeg', { pos: [0, DRAW_Y, 0], explode: [0, -0.8, 0] });
  slot(g, 'oslona_przejscia', { explode: [0, 1.4, 0] });
  slot(g, 'waz_hamulcowy', { explode: [0, -0.7, 0] });
  slot(g, 'wozek_1', { pos: [U + PIVOT, 0, 0], explode: [2.2, 0, 0] });
  slot(g, 'wozek_2', { pos: [U - PIVOT, 0, 0], rot: [0, Math.PI, 0], explode: [0, 0, 2.2] });
  slot(g, 'wozek_3', { pos: [-(U - PIVOT), 0, 0], explode: [0, 0, -2.2] });
  slot(g, 'wozek_4', { pos: [-(U + PIVOT), 0, 0], rot: [0, Math.PI, 0], explode: [-2.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [END_X, BUF_Y, 0], explode: [3.2, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-END_X, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-3.2, 0, 0] });
  // oznakowanie całej jednostki (jeden numer EVN) – położenia w układzie wagonu w data/hccrrs.json
  slot(g, 'oznakowanie', {});
  return g;
}

// Człon: ostoja, pudło, pokłady, słupy, najazd, portal i drzwi czołowe, hamulec zespolony
export function buildMember() {
  const g = part('czlon');
  slot(g, 'ostoja', { explode: [0, -0.5, 0] });
  slot(g, 'pudlo', { explode: [0, 1.4, 0] });
  slot(g, 'poklad_dolny', { explode: [0, -0.1, 0] });
  slot(g, 'poklad_gorny', { explode: [0, 0.7, 0] });
  slot(g, 'slupy', { explode: [0, 0.4, 0] });
  slot(g, 'slupy_srodkowe', { explode: [0, 0.4, 0] });
  // najazd pokładu dolnego przy końcu −x (do drugiego członu) – zbudowany podniesiony, „Otwórz” opuszcza;
  // oś zawiasu 12 mm nad pokładem, żeby opuszczona blacha leżała w poziomie wierzchu pokładu
  slot(g, 'najazd', { pos: [-HALF_LEN + 0.02, 1.172, 0], rot: [0, Math.PI, 0], explode: [-0.4, 0.3, 0], removeRot: [0, 0, -Math.PI / 2] });
  slot(g, 'portal', { pos: [HALF_LEN - 0.02, 0, 0], explode: [0.5, 0, 0] });
  slot(g, 'drzwi', { pos: [HALF_LEN - 0.02, 0, 0], explode: [1.0, 0, 0] });
  slot(g, 'hamulec', { explode: [0, -0.9, 0] });
  return g;
}

// ======================= OSTOJA CZŁONU =======================
const CORNERS = { 1: [1, 1], 2: [1, -1] }; // stopnie i poręcze tylko przy czole (nr → [sx, sz])

export function buildUnderframe() {
  const g = part('ostoja');
  slot(g, 'ostojnica_1', { explode: [0, 0, 0.7] });
  slot(g, 'ostojnica_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.7] });
  slot(g, 'belka_czolowa', { explode: [0.8, 0, 0] });
  slot(g, 'belka_koncowa', { explode: [-0.8, 0, 0] });
  slot(g, 'belka_skretowa_1', { pos: [PIVOT, 0, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_skretowa_2', { pos: [-PIVOT, 0, 0], rot: [0, Math.PI, 0], explode: [0, -0.45, 0] });
  slot(g, 'belka_srodkowa', { explode: [0, -0.3, 0] });
  slot(g, 'poprzecznice', { explode: [0, 0.35, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Otwory w środniku na cięgło luzownika, które idzie w poprzek wagonu na wysokości 0,835 m
// (x luzownika w data/hccrrs.json: release[0] + 0,06). Ostojnica 2 jest obrócona o 180°.
const RELEASE_X = -2.49;
const RELEASE_Y = 0.835;

// Ostojnica (strona +z): blachownica o zmiennej wysokości – nad wózkami 0,26 m, między wózkami 0,36 m
// („ryba”), góra podąża za pokładem (niżej między wózkami). Półki i żebra od wewnątrz.
export function buildSoleBar(node) {
  const g = part('ostojnica');
  const P = M.paintBody;
  const side = node.id === 'ostojnica_2' ? -1 : 1;
  const xs = BREAKS.map((x) => side * x); // punkty załamania w układzie ostojnicy
  const top = (x) => FRAME_TOP(side * x), bot = (x) => FRAME_BOT(side * x);
  const pts = [...xs].sort((a, b) => a - b);
  const outline = [...pts.map((x) => [x, top(x)]), ...pts.slice().reverse().map((x) => [x, bot(x)])];
  const holes = [[side * RELEASE_X, RELEASE_Y, 0.022]];
  mesh(plateH(outline, SOLE_Z - SOLE_T, SOLE_Z, (u, v, w) => [u, v, w], holes), P, { parent: g });
  // półki górna i dolna wzdłuż załamań (od wewnątrz)
  const zc = SOLE_Z - SOLE_T - FLANGE / 2, t = 0.012;
  const fl = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    fl.push(beamGeom([a, top(a) - t / 2, zc], [b, top(b) - t / 2, zc], t, FLANGE - SOLE_T));
    fl.push(beamGeom([a, bot(a) + t / 2, zc], [b, bot(b) + t / 2, zc], t, FLANGE - SOLE_T));
  }
  merged(fl, P, { parent: g });
  // żebra (przepony) między półkami, co ok. 0,9 m – z pominięciem miejsc pod belkami skrętowymi i otworem
  const ribs = [];
  for (let x = -HEAD_X + 0.45; x < HEAD_X - 0.3; x += 0.9) {
    if (Math.abs(Math.abs(x) - PIVOT) < 0.4 || Math.abs(x - side * RELEASE_X) < 0.15) continue;
    const yb = bot(x) + t, yt = top(x) - t;
    ribs.push(boxGeom(0.01, yt - yb, FLANGE - SOLE_T, [x, (yb + yt) / 2, zc]));
  }
  merged(ribs, P, { parent: g });
  // wsporniki krawędzi pokładu: konsole wystające poza środnik pod krawędź pokładu (przy poprzecznicach)
  const cons = [];
  for (const cx of [...LOW_CROSS, ...BOGIE_CROSS]) {
    const x = side * cx;
    cons.push(boxGeom(0.1, 0.012, 0.08, [x, top(x) - 0.006, SOLE_Z + 0.04], 0.002));
    cons.push(boxGeom(0.012, 0.1, 0.075, [x, top(x) - 0.05, SOLE_Z + 0.0375], 0.002));
  }
  merged(cons, P, { parent: g });
  // spoiny środnika z półkami na prostych odcinkach (od wewnątrz)
  for (const [a, b] of [[-HEAD_X, -3.0], [-2.4, 2.4], [3.0, HEAD_X]].map(([p, q]) => sorted(side * p, side * q))) {
    weld([a, bot(a) + t + 0.003, SOLE_Z - SOLE_T - 0.004], [b, bot(b) + t + 0.003, SOLE_Z - SOLE_T - 0.004], 0.005, { parent: g });
  }
  // uchwyty do podnoszenia wagonu (nad wózkami, przy zaczepach lin / lewarów)
  for (const xp of [-3.2, 3.2]) {
    const xl = side * xp;
    box(0.3, 0.06, 0.04, M.paintDark, { pos: [xl, 0.98, SOLE_Z + 0.02], r: 0.006, parent: g });
    bolts([-0.1, 0.1].map((dx) => ({ pos: [xl + dx, 0.98, SOLE_Z + 0.04], dir: [0, 0, 1] })), 0.016, M.bolt, { parent: g, stick: 0 });
  }
  return g;
}

// Belka końcowa przy drążku (koniec −x): skrzynka z blach bez zderzaków; na licu stoją obudowy
// drążka sprzęgowego (wspólny moduł). Bez otworu haka.
export function buildEndBeam() {
  const g = part('belka_koncowa');
  const P = M.paintBody, t = 0.012, y0 = 0.84, y1 = FRAME_TOP(-HEAD_X), zr = SOLE_Z + 0.04;
  const xf = -HALF_LEN;
  // Drążek sprzęgowy przechodzi przez belkę do belki środkowej, a obudowa drążka wchodzi 0,06 m za lico
  // belki – blacha czołowa ma szerokie okno otwarte od dołu (z ±0,13), tylna – okno na sam drążek.
  const yTop = DRAW_Y + 0.14;              // dolna krawędź paska nad oknem czołowym
  const front = [xf, xf + t], rear = [-HEAD_X - t, -HEAD_X];
  boxFromTo(front, [yTop, y1], [-zr, zr], P, { r: 0.002, parent: g });
  for (const s of [1, -1]) boxFromTo(front, [y0, yTop], sorted(s * 0.13, s * zr), P, { r: 0.002, parent: g });
  const win = [DRAW_Y - 0.1, DRAW_Y + 0.1];
  boxFromTo(rear, [win[1], y1], [-zr, zr], P, { r: 0.002, parent: g });
  boxFromTo(rear, [y0, win[0]], [-zr, zr], P, { r: 0.002, parent: g });
  for (const s of [1, -1]) boxFromTo(rear, win, sorted(s * 0.11, s * zr), P, { r: 0.002, parent: g });
  boxFromTo([-HEAD_X - t, xf + t], [y1 - t, y1], [-zr, zr], P, { r: 0.004, parent: g });     // pas górny
  // pas dolny: pod obudową drążka (z ±0,13) zaczyna się 0,1 m za licem belki
  for (const s of [1, -1]) boxFromTo([-HEAD_X - t, xf + t], [y0, y0 + t], sorted(s * 0.13, s * zr), P, { r: 0.004, parent: g });
  boxFromTo([-HEAD_X - t, xf + 0.1], [y0, y0 + t], [-0.13, 0.13], P, { r: 0.004, parent: g });
  // przepony wokół obudowy drążka (po 2 z każdej strony osi)
  merged([-0.2, 0.2].map((dz) => boxGeom(0.18, y1 - y0 - 2 * t, 0.01, [(xf + -HEAD_X) / 2, (y0 + y1) / 2, dz])), P, { parent: g });
  // nakładki pod stopy poręczy i uchwyty (SZACUNKOWE): wzmocnienia narożne
  for (const s of [1, -1]) {
    merged([boxGeom(0.18, y1 - y0 - 2 * t, 0.01, [(xf - HEAD_X) / 2, (y0 + y1) / 2, s * (zr - 0.15)])], P, { parent: g });
    weld([-HEAD_X, y0 + 0.01, s * (zr - 0.006)], [-HEAD_X, y1 - 0.01, s * (zr - 0.006)], 0.006, { parent: g });
  }
  for (const s of [1, -1]) weld([xf + 0.002, y0 + 0.004, s * 0.14], [xf + 0.002, y0 + 0.004, s * (zr - 0.02)], 0.005, { parent: g });
  return g;
}

// Poprzecznice: dwuteowniki między ostojnicami. Między wózkami płytkie (0,1 m, na ich dolnej półce
// wiszą urządzenia hamulca i przewód główny), nad wózkami głębsze; konsole pod krawędź pokładu.
export function buildCrossBearers() {
  const g = part('poprzecznice');
  const geoms = [];
  const z1 = SOLE_Z - SOLE_T;
  for (const x of [...LOW_CROSS, ...BOGIE_CROSS]) {
    const low = Math.abs(x) < 2.4;
    const yt = FRAME_TOP(x), yb = low ? yt - 0.1 : yt - 0.2;
    // nad środkiem (belka środkowa przy czołach) poprzecznica przerwana na szerokość belki środkowej
    const z0 = Math.abs(x) > 4.6 ? 0.23 : 0;
    for (const s of [1, -1]) {
      const zc = (s * (z0 + z1)) / 2, len = z1 - z0;
      geoms.push(boxGeom(0.008, yt - yb - 0.024, len, [x, (yt + yb) / 2, zc]));
      geoms.push(boxGeom(0.1, 0.012, len, [x, yt - 0.006, zc], 0.003));
      geoms.push(boxGeom(0.2, 0.012, len, [x, yb + 0.006, zc], 0.003));
    }
  }
  merged(geoms, M.paintBody, { parent: g });
  return g;
}

// ======================= PUDŁO =======================

export function buildBody() {
  const g = part('pudlo');
  slot(g, 'sciana_boczna_1', { explode: [0, 0, 0.9] });
  slot(g, 'sciana_boczna_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.9] });
  slot(g, 'dach', { explode: [0, 1.0, 0] });
  return g;
}

// Ściana boczna (strona +z; druga obrócona o 180°): stała, żebrowana, czerwona (zdjęcie DB Cargo).
// Dół ściany podąża za pokładem dolnym (niżej między wózkami), góra – przejście w dach.
export function buildSideWall() {
  const g = part('sciana_boczna');
  const xe = HALF_LEN - 0.02;
  const bx = [-xe, -3.0, -2.4, 2.4, 3.0, xe];
  const bottom = (x) => deckY(x) - SKIRT;
  const outline = [...bx.map((x) => [x, bottom(x)]), [xe, WALL_TOP], [-xe, WALL_TOP]];
  mesh(plateH(outline, WALL_IN, WALL_IN + WALL_T, (u, v, w) => [u, v, w]), PAINT_WALL, { parent: g });
  // żebra pionowe (profile kapeluszowe) co 0,8 m i dwa pasy poziome
  const ribs = [];
  for (let x = -xe + 0.5; x < xe - 0.3; x += 0.8) {
    ribs.push(...hatV(x, bottom(x) + 0.06, WALL_TOP - 0.06, WALL_IN + WALL_T, 0.1, RIB_D, 0.005));
  }
  merged(ribs, PAINT_WALL, { parent: g });
  const bands = [];
  for (const y of [2.35, 3.2]) bands.push(...hatH(-xe + 0.1, xe - 0.1, y, WALL_IN + WALL_T, 0.08, RIB_D - 0.006, 0.005));
  merged(bands, PAINT_WALL, { parent: g });
  // rynna dachowa wzdłuż górnej krawędzi
  box(2 * xe, 0.04, 0.03, M.paintDark, { pos: [0, WALL_TOP + 0.02, WALL_IN + WALL_T + 0.005], r: 0.004, parent: g });
  return g;
}

// Dach aluminiowy: powłoka o przekroju jak obrys skrajni (G1) nad ścianami, łuki poprzeczne od spodu
export function buildRoof(node) {
  const g = part('dach');
  const { obrys, portal } = doorParam(node);
  const dIn = portal + 0.02, dOut = dIn + ROOF_T;
  const inner = offsetPath(obrys, dIn).slice(1, -1), outer = offsetPath(obrys, dOut).slice(1, -1);
  const xe = HALF_LEN - 0.02;
  mesh(plateH([...inner, ...outer.slice().reverse()], -xe, xe, alongX), M.aluminium, { parent: g });
  // łuki poprzeczne od spodu (stal) co 1,8 m, w pasie nad ścianami
  const arcsIn = offsetPath(obrys, dIn).slice(1, -1), arcsOut = offsetPath(obrys, dIn - 0.05).slice(1, -1);
  const arcs = [];
  for (let x = -5.4; x <= 5.41; x += 1.8) arcs.push(plateH([...arcsIn, ...arcsOut.slice().reverse()], x - 0.02, x + 0.02, alongX));
  merged(arcs, M.paintDark, { parent: g });
  // szwy dachu: dwie listwy wzdłuż (przy grzbiecie), do wysokości 4 291 mm
  const ridge = [];
  for (const z of [-0.45, 0.45]) {
    const y = arcsIn.reduce((best, p, i, a) => (i < a.length - 1 && Math.abs(p[0] - z) < Math.abs(best.z - z) ? { z: p[0], y: p[1] } : best), { z: 9, y: 0 }).y;
    ridge.push(boxGeom(2 * xe - 0.2, 0.002, 0.04, [0, y + ROOF_T + 0.001, z]));
  }
  merged(ridge, M.aluminium, { parent: g });
  return g;
}

// ======================= PRZEJŚCIE MIĘDZY CZŁONAMI =======================

// Osłona przejścia (harmonijka): pierścień wokół przekroju pudła między członami, fałdy jako
// naprzemiennie odsunięte pierścienie (gumowa osłona szczeliny 640 mm). Układ wagonu.
export function buildBellows(node) {
  const g = part('oslona_przejscia');
  const { obrys, portal } = doorParam(node);
  const ob = [[obrys[0][0], deckY(0) - SKIRT], ...obrys.slice(1)];
  const n = 11, w = (2 * (GAP + 0.01)) / n, t = 0.006;
  const rings = [];
  for (let i = 0; i < n; i++) {
    const d = portal + (i % 2 ? 0.022 : 0);
    const a = offsetPath(ob, d), b = offsetPath(ob, d + t);
    const x0 = -(GAP + 0.01) + i * w;
    rings.push(plateH([...a, ...b.slice().reverse()], x0, x0 + w, alongX));
  }
  merged(rings, M.rubber, { parent: g });
  return g;
}

// Przewód hamulcowy łączący człony: giętki wąż między kołnierzami przewodów głównych obu członów
// (kończą się po przeciwnych stronach osi), pod drążkiem. Układ wagonu.
export function buildBrakeLink() {
  const g = part('waz_hamulcowy');
  const y = 0.68, z = 0.32, xf = U - HALF_LEN + 0.05; // kołnierze: x = ±0,37 m, z = ±0,32 m (przewód główny: y = 0,68 m)
  const a = [xf - 0.0125 - 0.02, y, z], b = [-xf + 0.0125 + 0.02, y, -z];
  const pts = [a, [0.22, y - 0.05, 0.24], [0.06, y - 0.08, 0.08], [-0.06, y - 0.08, -0.08], [-0.22, y - 0.05, -0.24], b].map((q) => new THREE.Vector3(...q));
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 80, 0.022, 12, false), M.rubber, { parent: g });
  for (const q of [a, b]) mesh(new THREE.SphereGeometry(0.03, 14, 10), M.steelRaw, { pos: q, parent: g });
  // zawieszenie węża: pętla z linki do drążka (żeby wąż nie zwisał) – SZACUNKOWE
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...coverBuilders,
  ...deckBuilders,
  ...markingBuilders,
  // belka czołowa, belki skrętowe i belka środkowa przy czołach – wspólne bryły ostoi (hopperFrame.js)
  ...hopperFrameBuilders({ half: HALF_LEN, pivot: PIVOT, sillFrom: 4.7, SOLE_Z, UF_TOP: FRAME_TOP(HEAD_X), UF_BOT: 0.87, BUF_Y, BUF_Z, SILL_BOT: 0.93, SILL_TOP: FRAME_TOP(HEAD_X) }, 'hccrrs'),
  hccrrs: buildHccrrs,
  czlon_hccrrs: buildMember,
  ostoja_hccrrs: buildUnderframe,
  ostojnica_hccrrs: buildSoleBar,
  belka_koncowa_hccrrs: buildEndBeam,
  poprzecznice_hccrrs: buildCrossBearers,
  pudlo_hccrrs: buildBody,
  sciana_boczna_hccrrs: buildSideWall,
  dach_hccrrs: buildRoof,
  oslona_przejscia_hccrrs: buildBellows,
  waz_hamulcowy_hccrrs: buildBrakeLink,
};
