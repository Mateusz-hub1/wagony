// Wagon Fcs (wagon samowyładowczy dwuosiowy z wyładunkiem bocznym dozowanym, typ 6453) – pudło z lejem,
// ostoja dwuosiowa, zsuwnie z zasuwami obrotowymi i rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródła (Rail Cargo Group, karta Fcs, typ 6453, 05.2019 – zob. data/fcs.json):
//   rozstaw osi 6 000 mm, długość ze zderzakami 9 640 mm, tara 12,1–12,5 t, pojemność 40 m³,
//   otwór ładunkowy 8,80 × 1,94 m, największy przekrój otwarcia zasuw obrotowych 1 495 × 430 mm,
//   dolna krawędź zsuwni ruchomych 385 mm, stałych 720 mm nad główką szyny, promień łuku min. 35 m.
//   Z rysunku wymiarowego: szerokość 3 070 mm, wysokość 4 000 mm, zsuwnie od osi zestawu 1 220 mm
//   (zewnętrzny koniec zsuwni w odległości 3 560 / 2 = 1 780 mm od środka wagonu), po dwie na stronę.
// Pozostałe wymiary (nachylenie dna leja, wysokości ścian i nadstawy, profile ostoi) – SZACUNKOWE;
// załamanie ściany boczne / nadstawa (3,0 m) dobrane tak, by objętość do załamania ≈ 40 m³.
// Hamulec ręczny: źródło milczy, więc obsługiwany z ziemi (koło przy ostojnicy między zsuwnią a zestawem).
import { THREE, M, paint, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, weld, hatV, plateGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, twoAxleFrameBuilders } from '../components/ostoja/index.js';
import { runningGearBuilders } from '../components/podwozie_dwuosiowe/index.js';
import { dischargeBuilders } from '../components/wyladunek/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const LEN = 9.64;           // długość ze zderzakami [m]
export const AXLE_X = 3.0;          // pół rozstawu osi [m]
export const HALF_LEN = 4.2;       // lico belki czołowej: LEN / 2 − 0,62 (długość zderzaka SZACUNKOWA)
export const UF_TOP = 1.16;        // góra ostoi – SZACUNKOWE (jak Facns)
export const BUF_Y = 1.03;         // oś zderzaków i haka – SZACUNKOWE (jak Eaos)
// Ostoja dwuosiowa (src/components/ostoja/twoAxleFrame.js): ostojnice nad widłami maźnicowymi, bez belki
// krawędziowej (zsuwnie leżą tuż za ostojnicą); belka środkowa tylko przy czołach – pod lejem przerwa
const FRAME = { half: HALF_LEN, rozstaw: 2 * AXLE_X, UF_TOP, EDGE_Z: null, BUF_Y, sill: 1.4 };

// ---------- Wymiary leja ----------
const XE = 4.4;                 // pół długości otworu ładunkowego (8,80 m)
const XB = 4.33;                // pół długości leja nisko – rysunek karty: ściana czołowa prawie pionowa, ok. 1,3 m nad
                                // szyną 4,33 m od środka (górna krawędź 4,40 m); wystaje poza czołownicę (4,20 m) – SZACUNKOWE
const Y1 = 1.8, Y2 = 2.5;       // lekkie pochylenie ścian czołowych (8 cm): pionowo do Y1, skos do Y2, dalej pionowo (SZACUNKOWE)
const TOP_Z = 1.94 / 2;         // pół szerokości otworu ładunkowego u góry (1,94 m)
const ZI = 1.49;                // wnętrze ściany bocznej (szerokość całkowita 3 070 mm z użebrowaniem)
const ZB = ZI + 0.008;          // zewnętrzna powierzchnia ściany bocznej
const EAVE_Y = 3.0;             // załamanie ściana boczna / nadstawa (objętość do tego poziomu ≈ 40 m³)
const TOP_Y = 3.9;              // górna krawędź blach nadstawy
const RIM_TOP = 3.94;           // górna krawędź pasa górnego (całość poniżej 4 000 mm)
const YB = 1.2;                 // poziom dolnych otworów leja; zsuwnia 0,48 m → dolna krawędź 720 mm
const ZC = 0.96, ZO = 1.39;     // otwór zsuwni w dnie leja: od ZC do ZO (szerokość 430 mm)
const TH = Math.tan((40 * Math.PI) / 180); // nachylenie dna leja (SZACUNKOWE)
const YW = YB + (ZI - ZO) * TH; // dno leja przy ścianie bocznej
const YR = YB + ZC * TH;        // grzbiet dna w osi wagonu
const HOOD_K = (ZI - TOP_Z - 0.03) / (TOP_Y - EAVE_Y);
const hoodZ = (y) => ZI - (y - EAVE_Y) * HOOD_K; // zewnętrzna powierzchnia nadstawy
const CHUTE_X = 1.78 - 1.495 / 2;  // środek zsuwni od środka wagonu (koniec zewnętrzny 1 780 mm)
const CX = [-CHUTE_X, CHUTE_X];    // położenia wzdłużne zsuwni (po dwie na stronę)
const CHUTE_L = 1.52;           // długość zsuwni u góry (zasuwa 1 495 mm + obramowanie)
const P_SLOPE = paint(0x6a3a28, { edges: false, rust: 0.55 }); // farba na pochyłych blachach
const WIAZARY_X = [-3.6, -2.2, 0, 2.2, 3.6];  // wiązary leja (rozstaw SZACUNKOWY)

// Zakres wzdłużny dna w otworach zsuwni: segmenty poziomej blachy między zsuwniami
const BOTTOM_SEG = (() => {
  const cuts = CX.flatMap((c) => [c - CHUTE_L / 2, c + CHUTE_L / 2]);
  const xs = [-XB, ...cuts, XB];
  const out = [];
  for (let i = 0; i < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
})();
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
// połowa długości pudła na danej wysokości (pochylenie ścian czołowych)
const xe = (y) => (y <= Y1 ? XB : y >= Y2 ? XE : XB + ((XE - XB) * (y - Y1)) / (Y2 - Y1));

// ======================= WAGON =======================

export function buildFcs() {
  const g = part('fcs');
  slot(g, 'pudlo', { explode: [0, 1.8, 0] });
  slot(g, 'ostoja', { explode: [0, 0.6, 0] });
  slot(g, 'wyladunek', { explode: [0, -0.75, 0] });
  slot(g, 'podwozie', {});
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.0, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.0, 0, 0] });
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
  slot(g, 'nadstawa_1', { explode: [0, 0.6, 0.6] });
  slot(g, 'nadstawa_2', { rot: [0, Math.PI, 0], explode: [0, 0.6, -0.6] });
  slot(g, 'pas_gorny_1', { explode: [0, 1.0, 0.3] });
  slot(g, 'pas_gorny_2', { rot: [0, Math.PI, 0], explode: [0, 1.0, -0.3] });
  return g;
}

// Lej: dno z blach pochylonych ku otworom zsuwni (po obu stronach), grzbiet w osi wagonu
// i poziome blachy między zsuwniami. Otwory zsuwni: z od ZC do ZO, długość = długość zsuwni.
export function buildHopper() {
  const g = part('lej');
  for (const s of [1, -1]) {
    // blacha zewnętrzna: od otworu (ZO) do ściany bocznej (ZI), pochylona o TH
    mesh(plateGeom([[-XB, ZO], [XB, ZO], [XB, ZI], [-XB, ZI]], 0, 0.008, (u, v, w) => [u, YB + (v - ZO) * TH + w, s * v]), P_SLOPE, { parent: g });
    // blacha wewnętrzna: od otworu (ZC) do grzbietu (0)
    mesh(plateGeom([[-XB, 0], [XB, 0], [XB, ZC], [-XB, ZC]], 0, 0.008, (u, v, w) => [u, YB + (ZC - v) * TH + w, s * v]), P_SLOPE, { parent: g });
    // poziome blachy między zsuwniami (obramowanie otworów)
    for (const [x0, x1] of BOTTOM_SEG) boxFromTo([x0, x1], [YB, YB + 0.008], sorted(s * ZC, s * ZO), P_SLOPE, { r: 0.002, parent: g });
    // spoiny blacha – blacha przy otworze
    weld([-XB + 0.05, YB + 0.01, s * (ZO + 0.004)], [XB - 0.05, YB + 0.01, s * (ZO + 0.004)], 0.005, { parent: g });
  }
  // nakładka grzbietowa
  cylinder(0.03, 2 * XB - 0.04, P_SLOPE, { axis: 'x', pos: [0, YR + 0.015, 0], seg: 16, parent: g });
  // żebra dna (płaskowniki na krawędź wzdłuż spadku) pod blachą zewnętrzną
  const ribs = [];
  for (const s of [1, -1]) for (const x of [-3.4, 0, 3.4]) {
    ribs.push(plateGeom([[ZO + 0.05, 0], [ZI - 0.04, 0], [ZI - 0.04, 0.1], [ZO + 0.05, 0.1]], x - 0.006, x + 0.006, (u, v, w) => [w, YB + (u - ZO) * TH + 0.008 + v - 0.1, s * u]));
  }
  merged(ribs, P_SLOPE, { parent: g });
  return g;
}

// Ściana boczna (strona +z; druga obrócona o 180°): pionowa blacha nad dnem leja z pionowymi
// profilami kapeluszowymi (pola między nimi – miejsce na oznakowanie), belka okapowa.
// Obrys w płaszczyźnie x–y zawiera pochylone końce (jak ściany czołowe).
export function buildSideWall() {
  const g = part('sciana_boczna');
  const P = M.paintBody;
  const y0 = YW - 0.05, e = 0.01;
  const outline = [[XB - e, y0], [XB - e, Y1], [XE - e, Y2], [XE - e, EAVE_Y], [-XE + e, EAVE_Y], [-XE + e, Y2], [-XB + e, Y1], [-XB + e, y0]];
  mesh(plateGeom(outline, 0, 0.008, (u, v, w) => [u, v, ZI + w]), P, { parent: g });
  // belka okapowa (profil zamknięty) na załamaniu ściany i nadstawy oraz belka dolna przy dnie
  boxFromTo([-XE + e, XE - e], [EAVE_Y - 0.07, EAVE_Y + 0.01], [ZB, ZB + 0.05], P, { r: 0.01, parent: g });
  boxFromTo([-XB + e, XB - e], [y0, y0 + 0.09], [ZB, ZB + 0.04], P, { r: 0.008, parent: g });
  // użebrowanie pionowe (profile kapeluszowe) – między nimi pola na oznakowanie
  const ribs = [];
  for (const x of [-3.3, -1.1, 1.1, 3.3]) ribs.push(...hatV(x, y0 + 0.09, EAVE_Y - 0.07, ZB, 0.08, 0.03));
  merged(ribs, P, { parent: g });
  weld([-XE + 0.1, EAVE_Y - 0.072, ZB + 0.004], [XE - 0.1, EAVE_Y - 0.072, ZB + 0.004], 0.004, { parent: g });
  return g;
}

// Ściana czołowa (koniec +x; druga obrócona o 180°): trzy blachy – dolna pionowa (nad czołownicą, jak na
// rysunku karty), środkowa lekko pochylona na zewnątrz i górna pionowa; obrys: dno leja (z grzbietem), ściany
// boczne, nadstawy.
export function buildEndWall() {
  const g = part('sciana_czolowa');
  const hz = hoodZ(TOP_Y);
  const at = (x) => (u, v, w) => [x + w, v, u];
  // dolna: od dna leja do Y1 (x = XB)
  const low = [[-ZI, YW], [-ZO, YB], [-ZC, YB], [0, YR], [ZC, YB], [ZO, YB], [ZI, YW], [ZI, Y1], [-ZI, Y1]];
  mesh(plateGeom(low, 0, 0.008, at(XB)), P_SLOPE, { parent: g });
  // środkowa pochylona: x rośnie liniowo z wysokością
  const slope = (u, v, w) => [xe(v) + w, v, u];
  mesh(plateGeom([[-ZI, Y1], [ZI, Y1], [ZI, Y2], [-ZI, Y2]], 0, 0.008, slope), P_SLOPE, { parent: g });
  // górna: od Y2 do górnej krawędzi (nadstawy zwężają obrys)
  const up = [[-ZI, Y2], [ZI, Y2], [ZI, EAVE_Y], [hz, TOP_Y], [-hz, TOP_Y], [-ZI, EAVE_Y]];
  mesh(plateGeom(up, 0, 0.008, at(XE)), P_SLOPE, { parent: g });
  // użebrowanie zewnętrzne: poziome i pionowe płaskowniki na krawędź (górna część i skos)
  const ribs = [];
  for (const y of [2.15, 2.8, 3.4]) {
    const hw = (y <= EAVE_Y ? ZI : hoodZ(y)) - 0.04;
    ribs.push(plateGeom([[-hw, y - 0.006], [hw, y - 0.006], [hw, y + 0.006], [-hw, y + 0.006]], 0.008, 0.07, (u, v, w) => [xe(v) + w, v, u]));
  }
  for (const z of [-0.6, 0.6]) ribs.push(plateGeom([[z - 0.006, Y2 + 0.05], [z + 0.006, Y2 + 0.05], [z + 0.006, TOP_Y - 0.06], [z - 0.006, TOP_Y - 0.06]], 0.008, 0.07, at(XE)));
  merged(ribs, P_SLOPE, { parent: g });
  // górna krawędź (rura)
  cylinder(0.03, 2 * hz + 0.04, M.paintBody, { axis: 'z', pos: [XE + 0.015, TOP_Y + 0.015, 0], seg: 16, parent: g });
  return g;
}

// Nadstawa – pochyła górna część ściany bocznej (strona +z), zwęża otwór ładunkowy do 1,94 m
export function buildHood() {
  const g = part('nadstawa');
  const map = (u, v, w) => [u, v, hoodZ(v) + w];
  const e = 0.01;
  mesh(plateGeom([[-XE + e, EAVE_Y], [XE - e, EAVE_Y], [XE - e, TOP_Y], [-XE + e, TOP_Y]], 0, 0.006, map), P_SLOPE, { parent: g });
  const ribs = [];
  for (let x = -3.3; x <= 3.31; x += 1.1) {
    ribs.push(plateGeom([[x - 0.006, EAVE_Y + 0.03], [x + 0.006, EAVE_Y + 0.03], [x + 0.006, TOP_Y - 0.06], [x - 0.006, TOP_Y - 0.06]], 0.006, 0.05, map));
  }
  merged(ribs, P_SLOPE, { parent: g });
  return g;
}

// Pas górny: rura wzdłuż krawędzi otworu ładunkowego (strona +z)
export function buildTopChord() {
  const g = part('pas_gorny');
  const r = (RIM_TOP - TOP_Y) / 2 + 0.003;
  const len = 2 * XE - 0.02;
  cylinder(r, len, M.paintBody, { axis: 'x', pos: [0, RIM_TOP - r, hoodZ(TOP_Y) - 0.01], seg: 20, parent: g });
  weld([-len / 2 + 0.05, TOP_Y - 0.004, hoodZ(TOP_Y) + 0.012], [len / 2 - 0.05, TOP_Y - 0.004, hoodZ(TOP_Y) + 0.012], 0.004, { parent: g });
  return g;
}

// ======================= WYŁADUNEK =======================
// Cztery zsuwnie (po dwie na stronę) – bryły ze wspólnego modułu (src/components/wyladunek/chutes.js).
export function buildDischarge() {
  const g = part('wyladunek');
  for (const [a, sgn] of [[1, 1], [2, -1]]) {
    CX.forEach((x, k) => {
      slot(g, `zsuwnia_${a}_${k + 1}`, {
        pos: [x, YB, sgn * (ZC + ZO) / 2], rot: [0, sgn > 0 ? 0 : Math.PI, 0], explode: [0, -0.5, sgn * 0.6],
      });
    });
  }
  return g;
}

// ======================= OSTOJA =======================
// Wiązary leja: poprzeczne blachy między ostojnicami pod dnem leja (rozstaw SZACUNKOWY)
export function buildHopperBearers() {
  const g = part('wiazary_leja');
  const z1 = 0.9, yb = UF_TOP, e = 0.012;
  const yF = (z) => YB + (ZC - z) * TH - e; // spód dna leja (strefa wewnętrzna – od grzbietu do otworu)
  const outline = [[-z1, yb], [z1, yb], [z1, yF(z1)], [0, yF(0)], [-z1, yF(z1)]];
  merged(WIAZARY_X.map((x) => plateGeom(outline, -0.005, 0.005, (u, v, w) => [x + w, v, u])), M.paintBody, { parent: g });
  return g;
}

// Opis ostoi: gniazdo wiązarów leja dokładam do ostoi wspólnej (twoAxleFrame) w builderze poniżej
const frameBuilders = twoAxleFrameBuilders(FRAME, 'fcs');
function buildUnderframe(node) {
  const g = frameBuilders.ostoja_fcs(node);
  slot(g, 'wiazary_leja', { explode: [0, 0.45, 0] });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...runningGearBuilders,
  ...dischargeBuilders,
  ...markingBuilders,
  ...frameBuilders,
  fcs: buildFcs,
  pudlo_fcs: buildBody,
  lej_fcs: buildHopper,
  sciana_boczna_fcs: buildSideWall,
  sciana_czolowa_fcs: buildEndWall,
  nadstawa_fcs: buildHood,
  pas_gorny_fcs: buildTopChord,
  wyladunek_fcs: buildDischarge,
  ostoja_fcs: buildUnderframe,
  wiazary_leja_fcs: buildHopperBearers,
};
