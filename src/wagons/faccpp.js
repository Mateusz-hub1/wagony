// Wagon Faccpp (czteroosiowy wagon samowyładowczy do tłucznia z dozowanym wysypem na tor) –
// pudło z lejem, ostoja, zsuwnie środkowe i boczne z zamknięciami segmentowymi, napęd zamknięć,
// siłowniki pneumatyczne, pulpit dozowania na pomoście i rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/faccpp.json) – wzór Faccpp 411V (ŽOS Zvolen):
//   długość ze zderzakami 11 190 mm, rozstaw czopów skrętu 6 650 mm, szerokość 3 114 mm,
//   wysokość maks. 3 196 mm, długość otworu ładunkowego 6 870 mm, pojemność 38 m³.
//   Oryginał ma wózki 2XTa – w atlasie wersja typowa na wózkach Y25.
// Pozostałe wymiary (nachylenie leja, położenie i wymiary zsuwni, wysokości ścian, napęd, pomosty) – SZACUNKOWE.
//
// Bryły ostoi (ostojnica, belka czołowa, skrętowa, odcinki belki środkowej) – wspólny moduł
// src/components/ostoja/hopperFrame.js (te same co w Facns).
import { THREE, M, paint, part, slot, mesh, box, boxFromTo, merged, cylinder, rodGeom, weld, hatV, plateGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, buildPlatform, hopperFrameBuilders } from '../components/ostoja/index.js';
import { dischargeBuilders } from '../components/wyladunek/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 3.325;   // pół rozstawu czopów skrętu (6 650 / 2)
export const HALF_LEN = 4.975;  // lico belki czołowej (11 190 / 2 − 0,62 m zderzaka)
const BUF_Y = 1.064;            // oś zderzaków – SZACUNKOWE

// ---------- Lej (SZACUNKOWE poza długością otworu, szerokością i wysokością) ----------
const XE = 6.87 / 2;            // pół długości otworu ładunkowego (ŽOS Zvolen: 6 870 mm)
const ZI = 1.55;                // wnętrze ściany bocznej (szerokość wagonu 3 114 mm → połowa 1 557 mm z blachą)
const ZB = ZI + 0.008;          // zewnętrzna powierzchnia ściany bocznej
const RIM_TOP = 3.196;          // najwyższy punkt wagonu (ŽOS Zvolen: 3 196 mm)
const TOP_Y = 3.15;             // górna krawędź blach ściany
const TH = Math.tan((42 * Math.PI) / 180); // nachylenie dna leja
const YC = 1.25, ZCe = 0.25;    // otwór zsuwni środkowej: poziom wlotu, pół szerokości
const YO = 1.3, ZO0 = 0.755, ZO1 = 1.205; // otwór zsuwni bocznej: poziom wlotu, od–do (środek 0,98)
const OUT_Z = (ZO0 + ZO1) / 2;  // środek otworu zsuwni bocznej
const YW = YO + (ZI - ZO1) * TH;               // dno przy ścianie bocznej
const ZR = (YO - YC + TH * (ZO0 + ZCe)) / (2 * TH); // grzbiet między otworami (przecięcie spadków)
const YR = YC + (ZR - ZCe) * TH;
const CX = [-1.3, 1.3];         // położenia wzdłużne zsuwni (po dwie w rzędzie) – SZACUNKOWE
const CHUTE_W = 0.7;            // długość zsuwni wzdłuż wagonu
const P_SLOPE = paint(0x6a3a28, { edges: false, rust: 0.55 });
const WIAZARY_X = [-2.75, 0, 2.75];
const UF_TOP = 1.16, SOLE_Z = 1.4;
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);

// Spód dna leja na danej wysokości z (dla wiązarów)
const floorY = (z) => {
  const a = Math.abs(z);
  if (a <= ZCe) return YC;
  if (a <= ZR) return YC + (a - ZCe) * TH;
  if (a <= ZO0) return YO + (ZO0 - a) * TH;
  if (a <= ZO1) return YO;
  return YO + (a - ZO1) * TH;
};

// ======================= WAGON =======================

export function buildFaccpp() {
  const g = part('faccpp');
  slot(g, 'pudlo', { explode: [0, 1.8, 0] });
  slot(g, 'ostoja', { explode: [0, 0.6, 0] });
  slot(g, 'wyladunek', { explode: [0, -0.75, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  slot(g, 'hamulec', { explode: [0, -0.1, 0] });
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= PUDŁO =======================

export function buildBody() {
  const g = part('pudlo');
  slot(g, 'lej', { explode: [0, -0.4, 0] });
  slot(g, 'sciana_boczna_1', { explode: [0, 0, 0.9] });
  slot(g, 'sciana_boczna_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.9] });
  slot(g, 'sciana_czolowa_1', { explode: [0.9, 0.1, 0] });
  slot(g, 'sciana_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.9, 0.1, 0] });
  slot(g, 'pas_gorny_1', { explode: [0, 1.0, 0.3] });
  slot(g, 'pas_gorny_2', { rot: [0, Math.PI, 0], explode: [0, 1.0, -0.3] });
  return g;
}

// Lej: dno o przekroju w kształcie litery W – trzy rynny (środkowa i dwie boczne), spadki 42°,
// poziome obramowania otworów między zsuwniami. Otwory: środkowy |z| < 0,25, boczne 0,755–1,205.
export function buildHopper() {
  const g = part('lej');
  const cuts = CX.flatMap((c) => [c - CHUTE_W / 2, c + CHUTE_W / 2]);
  const xs = [-XE, ...cuts, XE];
  const seg = [];
  for (let i = 0; i < xs.length; i += 2) seg.push([xs[i], xs[i + 1]]);
  const slopes = [
    [ZCe, ZR, (v) => YC + (v - ZCe) * TH],      // od otworu środkowego do grzbietu
    [ZR, ZO0, (v) => YO + (ZO0 - v) * TH],      // od grzbietu do otworu bocznego
    [ZO1, ZI, (v) => YO + (v - ZO1) * TH],      // od otworu bocznego do ściany
  ];
  for (const s of [1, -1]) {
    for (const [a, b, f] of slopes) {
      mesh(plateGeom([[-XE, a], [XE, a], [XE, b], [-XE, b]], 0, 0.008, (u, v, w) => [u, f(v) + w, s * v]), P_SLOPE, { parent: g });
    }
    // poziome blachy między zsuwniami (obramowania otworów)
    for (const [x0, x1] of seg) {
      boxFromTo([x0, x1], [YO, YO + 0.008], sorted(s * ZO0, s * ZO1), P_SLOPE, { r: 0.002, parent: g });
    }
    // grzbiet między rynnami (nakładka)
    cylinder(0.025, 2 * XE - 0.04, P_SLOPE, { axis: 'x', pos: [0, YR + 0.01, s * ZR], seg: 14, parent: g });
  }
  // poziome blachy środkowe między zsuwniami
  for (const [x0, x1] of seg) boxFromTo([x0, x1], [YC, YC + 0.008], [-ZCe, ZCe], P_SLOPE, { r: 0.002, parent: g });
  return g;
}

// Ściana boczna (strona +z; druga obrócona o 180°): pionowa blacha z profilami kapeluszowymi
export function buildSideWall() {
  const g = part('sciana_boczna');
  const P = M.paintBody;
  const y0 = YW - 0.05;
  mesh(plateGeom([[-XE + 0.01, y0], [XE - 0.01, y0], [XE - 0.01, TOP_Y], [-XE + 0.01, TOP_Y]], 0, 0.008, (u, v, w) => [u, v, ZI + w]), P, { parent: g });
  boxFromTo([-XE + 0.01, XE - 0.01], [TOP_Y - 0.08, TOP_Y + 0.01], [ZB, ZB + 0.05], P, { r: 0.01, parent: g });
  boxFromTo([-XE + 0.01, XE - 0.01], [y0, y0 + 0.09], [ZB, ZB + 0.04], P, { r: 0.008, parent: g });
  const ribs = [];
  for (const x of [-2.3, 0, 2.3]) ribs.push(...hatV(x, y0 + 0.09, TOP_Y - 0.08, ZB, 0.08, 0.03));
  merged(ribs, P, { parent: g });
  for (const sx of [1, -1]) boxFromTo(sorted(sx * (XE - 0.06), sx * (XE - 0.01)), [y0 + 0.09, TOP_Y - 0.08], [ZB, ZB + 0.05], P, { r: 0.006, parent: g });
  weld([-XE + 0.1, TOP_Y - 0.082, ZB + 0.004], [XE - 0.1, TOP_Y - 0.082, ZB + 0.004], 0.004, { parent: g });
  return g;
}

// Ściana czołowa (koniec +x; druga obrócona o 180°): obrys leja z dnem w kształcie W
export function buildEndWall() {
  const g = part('sciana_czolowa');
  const toX = (u, v, w) => [XE + w, v, u];
  const outline = [
    [-ZI, YW], [-ZO1, YO], [-ZO0, YO], [-ZR, YR], [-ZCe, YC], [ZCe, YC], [ZR, YR], [ZO0, YO], [ZO1, YO], [ZI, YW],
    [ZI, TOP_Y], [-ZI, TOP_Y],
  ];
  mesh(plateGeom(outline, 0, 0.008, toX), P_SLOPE, { parent: g });
  const ribs = [];
  for (const y of [2.0, 2.5, 3.0]) ribs.push(plateGeom([[-ZI + 0.04, y - 0.006], [ZI - 0.04, y - 0.006], [ZI - 0.04, y + 0.006], [-ZI + 0.04, y + 0.006]], 0.008, 0.07, toX));
  for (const z of [-0.9, 0, 0.9]) ribs.push(plateGeom([[z - 0.006, 1.7], [z + 0.006, 1.7], [z + 0.006, TOP_Y - 0.06], [z - 0.006, TOP_Y - 0.06]], 0.008, 0.07, toX));
  merged(ribs, P_SLOPE, { parent: g });
  cylinder(0.03, 2 * ZI + 0.04, M.paintBody, { axis: 'z', pos: [XE + 0.015, TOP_Y + 0.015, 0], seg: 16, parent: g });
  return g;
}

// Pas górny: rura wzdłuż górnej krawędzi ściany bocznej (strona +z)
export function buildTopChord() {
  const g = part('pas_gorny');
  const r = (RIM_TOP - TOP_Y) / 2 + 0.003;
  const len = 2 * XE - 0.02;
  cylinder(r, len, M.paintBody, { axis: 'x', pos: [0, RIM_TOP - r, ZI + 0.03], seg: 20, parent: g });
  weld([-len / 2 + 0.05, TOP_Y - 0.004, ZI + 0.014], [len / 2 - 0.05, TOP_Y - 0.004, ZI + 0.014], 0.004, { parent: g });
  return g;
}

// ======================= WYŁADUNEK =======================
// Zsuwnie: środkowe (między szyny) i boczne (na zewnątrz toru) – bryły ze wspólnego modułu.
// Napęd zamknięć, siłowniki, przewody i pulpit – części wspólnych typów, parametry w JSON.
export function buildDischarge() {
  const g = part('wyladunek');
  CX.forEach((x, k) => {
    slot(g, `zsuwnia_srodkowa_${k + 1}`, { pos: [x, YC, 0], explode: [0, -0.5, 0] });
    slot(g, `zsuwnia_boczna_1_${k + 1}`, { pos: [x, YO, OUT_Z], explode: [0, -0.5, 0.6] });
    slot(g, `zsuwnia_boczna_2_${k + 1}`, { pos: [x, YO, -OUT_Z], rot: [0, Math.PI, 0], explode: [0, -0.5, -0.6] });
  });
  // napęd i siłownik linii: „Otwórz” bez przesuwu całości – rusza się wał, dźwignie, cięgła
  // i tłoczysko (onOpen), razem z zamknięciami tej linii (param grupa_otwierania w JSON)
  for (const n of [1, 2, 3]) {
    slot(g, `naped_${n}`, { explode: [0, -0.3, n === 1 ? 0 : (n === 2 ? 0.3 : -0.3)], openMove: [0, 0, 0] });
    slot(g, `silownik_${n}`, { explode: [0, -0.45, n === 1 ? 0 : (n === 2 ? 0.4 : -0.4)], openMove: [0, 0, 0] });
  }
  slot(g, 'zawor_sterujacy', { explode: [0.3, 0.2, 0.5] });
  slot(g, 'przewody_sterujace', { explode: [0, -0.35, 0] });
  slot(g, 'pulpit', { explode: [0.6, 0.4, 0] });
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
  slot(g, 'wiazary_leja', { explode: [0, 0.45, 0] });
  slot(g, 'pomost_1', { explode: [0.8, 0.3, 0] });
  slot(g, 'pomost_2', { rot: [0, Math.PI, 0], explode: [-0.8, 0.3, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Wiązary leja: poprzeczne blachy pod dnem (rozstaw SZACUNKOWY), spód przy górnej półce ostojnic
export function buildHopperBearers() {
  const g = part('wiazary_leja');
  const z1 = SOLE_Z - 0.02, e = 0.012;
  const zs = [0, ZCe, ZR, ZO0, ZO1, z1];
  const top = zs.map((z) => [z, floorY(z) - e]);
  const outline = [[-z1, UF_TOP], [z1, UF_TOP], ...top.slice().reverse(), ...top.slice(1).map(([z, y]) => [-z, y])];
  merged(WIAZARY_X.map((x) => plateGeom(outline, -0.005, 0.005, (u, v, w) => [x + w, v, u])), M.paintBody, { parent: g });
  return g;
}

// ======================= WSPÓLNE =======================

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...dischargeBuilders,
  ...markingBuilders,
  ...hopperFrameBuilders({ half: HALF_LEN, pivot: PIVOT_X, sillFrom: 2.7 }, 'faccpp'),
  faccpp: buildFaccpp,
  pudlo_faccpp: buildBody,
  lej_faccpp: buildHopper,
  sciana_boczna_faccpp: buildSideWall,
  sciana_czolowa_faccpp: buildEndWall,
  pas_gorny_faccpp: buildTopChord,
  wyladunek_faccpp: buildDischarge,
  ostoja_faccpp: buildUnderframe,
  wiazary_leja_faccpp: buildHopperBearers,
  pomost_faccpp: buildPlatform,
};
