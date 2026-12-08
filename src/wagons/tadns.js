// Wagon Tadns (czteroosiowy wagon kryty lejowy z dachem wahliwym i wyładunkiem bocznym) –
// pudło z czterema lejami, ostoja, pomosty obsługi z drabinami, zsuwnie z zasuwami obrotowymi
// i zsuwniami ruchomymi, dach wahliwy oraz rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/tadns.json):
//   Rail Cargo (Tadns I 0838, 0839): długość ze zderzakami 21,64 m, rozstaw czopów 16,60 m,
//   długość ładunkowa 16,80 m, szerokość otworu 1,20 m, pojemność 80 m³, wysokość 4,26 m, dach
//   wahliwy, wyładunek boczny, dolna krawędź zsuwni ruchomych 385 mm i stałych 720 mm nad szyną.
//   DB Cargo (Tads 960): osiem zasuw obrotowych (po cztery w każdej ścianie bocznej), zsuwnie
//   stałe szer. 500 mm, ruchome 831 mm, 4 leje, dach otwierany kołem ręcznym z pomostu.
// Pozostałe wymiary (kształt lejów, profile ostoi, wysokości ścian, położenie pomostów i drabin,
// równy podział na cztery leje) – SZACUNKOWE.
//
// Bryły ostoi (ostojnica, belka czołowa, skrętowa, odcinki belki środkowej) – wspólny moduł
// src/components/ostoja/hopperFrame.js (te same co w Facns i Faccpp).
import { THREE, M, paint, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rodGeom, weld, hatV, plateGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, buildPlatform, hopperFrameBuilders } from '../components/ostoja/index.js';
import { dischargeBuilders } from '../components/wyladunek/index.js';
import { roofBuilders } from '../components/dach/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 8.3;     // pół rozstawu czopów skrętu (16 600 / 2)
export const HALF_LEN = 10.2;   // lico belki czołowej (21 640 / 2 − 0,62 m zderzaka)
export const BUF_Y = 1.064;     // oś zderzaków nad główką szyny (jak w innych wagonach, SZACUNKOWE)
export const BUF_Z = 0.875;     // pół rozstawu osi zderzaków (1750 / 2, UIC 528)

// ---------- Wymiary pudła (SZACUNKOWE poza długością ładunkową i szerokością otworu) ----------
const XE = 8.4;                 // pół długości ładunkowej (Rail Cargo: 16,80 m)
const ZI = 1.44;                // wnętrze ściany bocznej
const ZB = ZI + 0.008;          // zewnętrzna powierzchnia ściany bocznej
const OPEN_Z = 0.6;             // pół szerokości otworu w dachu (Rail Cargo: 1,20 m)
const EAVE_Y = 3.2;             // załamanie ściana boczna / nadstawa
const TOP_Y = 3.9;              // górna krawędź nadstawy (pod dolną krawędzią dachu 3,98 m)
const RIM_Z = 0.64;             // zewnętrzna krawędź obrzeża otworu
const YB = 1.2;                 // poziom wlotów zsuwni (dolna krawędź stałej 0,72 m = 1,2 − 0,48)
const ZC = 0.42, ZO = 0.82;     // otwór zsuwni w dnie leja (jak w Facns)
const TH = 1.0;                 // nachylenie dna (45°)
const YW = YB + (ZI - ZO) * TH; // dno przy ścianie bocznej
const YR = YB + ZC * TH;        // grzbiet dna w osi wagonu
const HOOD_K = (ZI - RIM_Z) / (TOP_Y - EAVE_Y);
const hoodZ = (y) => ZI - (y - EAVE_Y) * HOOD_K; // zewnętrzna powierzchnia nadstawy
const CX = [-6.3, -2.1, 2.1, 6.3];               // środki lejów i zsuwni (cztery równe leje po 4,2 m)
const BND = [-XE, -4.2, 0, 4.2, XE];             // granice lejów
const CHUTE_W = 0.5;            // szerokość zsuwni stałej (DB Cargo: 500 mm)
const P_SLOPE = paint(0x6a3a28, { edges: false, rust: 0.55 }); // farba na pochyłych blachach

// Ostoja (SZACUNKOWE, jak w Facns)
const SOLE_Z = 1.4, UF_TOP = 1.16;
export const HEAD_X = HALF_LEN - 0.2;
const BEARER_X = [-8.25, -4.2, 0, 4.2, 8.25];

// ======================= WAGON =======================

export function buildTadns() {
  const g = part('tadns');
  slot(g, 'pudlo', { explode: [0, 1.8, 0] });
  slot(g, 'ostoja', { explode: [0, 0.6, 0] });
  slot(g, 'wyladunek', { explode: [0, -0.75, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // dach wahliwy (wspólny moduł): części w układzie wagonu, ruch robi moduł
  slot(g, 'dach', { explode: [0, 1.6, 0], openMove: [0, 0, 0] });
  slot(g, 'hamulec', { explode: [0, -0.1, 0] });
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= PUDŁO =======================

export function buildBody() {
  const g = part('pudlo');
  for (let k = 1; k <= 4; k++) slot(g, `lej_${k}`, { explode: [0, -0.4, 0] });
  slot(g, 'sciana_boczna_1', { explode: [0, 0, 0.9] });
  slot(g, 'sciana_boczna_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.9] });
  slot(g, 'sciana_czolowa_1', { explode: [0.9, 0.1, 0] });
  slot(g, 'sciana_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.9, 0.1, 0] });
  slot(g, 'nadstawa_1', { explode: [0, 0.6, 0.6] });
  slot(g, 'nadstawa_2', { rot: [0, Math.PI, 0], explode: [0, 0.6, -0.6] });
  slot(g, 'obrzeze_otworu', { explode: [0, 1.0, 0] });
  slot(g, 'drabina_1', { explode: [0.9, 0.3, 0] });
  slot(g, 'drabina_2', { rot: [0, Math.PI, 0], explode: [-0.9, 0.3, 0] });
  return g;
}

// Cienka płyta czworokątna (a, b, c, d – narożniki w kolejności po obwodzie) o grubości t
// – blacha leja pochylona w dwóch kierunkach; normalna liczona z trójkąta a-b-c
function slab(a, b, c, d, t) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c);
  const n = new THREE.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A)).normalize().multiplyScalar(t);
  const lo = [a, b, c, d].map((p) => p), hi = lo.map((p) => [p[0] + n.x, p[1] + n.y, p[2] + n.z]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...lo, ...hi].flat(), 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  const ng = g.toNonIndexed();
  // objętość ze znakiem: gdy ujemna (zwroty ścian do wewnątrz), odwracamy kolejność wierzchołków
  const p = ng.attributes.position, va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  let vol = 0;
  for (let i = 0; i < p.count; i += 3) {
    va.fromBufferAttribute(p, i); vb.fromBufferAttribute(p, i + 1); vc.fromBufferAttribute(p, i + 2);
    vol += va.dot(vb.clone().cross(vc));
  }
  if (vol < 0) {
    for (let i = 0; i < p.count; i += 3) {
      const x = p.getX(i + 1), y = p.getY(i + 1), z = p.getZ(i + 1);
      p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
      p.setXYZ(i + 2, x, y, z);
    }
  }
  ng.computeVertexNormals();
  return ng;
}

// Lej nr k (1–4, od końca −x): dno złożone z czterech pochylonych blach (po dwie na każdy z dwóch
// otworów zsuwni – po jednym na stronę), z grzbietem w osi wagonu i granicami lejów w kształcie V.
// Otwór zsuwni: z od ZC do ZO, długość wzdłuż x = szerokość zsuwni.
export function buildHopper(node) {
  const g = part('lej');
  const k = Number(node.id.split('_').pop()) - 1;
  const b0 = BND[k], b1 = BND[k + 1], x0 = CX[k] - CHUTE_W / 2, x1 = CX[k] + CHUTE_W / 2, t = 0.008;
  const geoms = [];
  for (const s of [1, -1]) {
    const Z = (z) => s * z;
    // blacha wewnętrzna (od grzbietu do otworu) i zewnętrzna (od otworu do ściany bocznej)
    geoms.push(slab([b0, YR, Z(0)], [b1, YR, Z(0)], [x1, YB, Z(ZC)], [x0, YB, Z(ZC)], s * t));
    geoms.push(slab([b0, YW, Z(ZI)], [x0, YB, Z(ZO)], [x1, YB, Z(ZO)], [b1, YW, Z(ZI)], s * t));
    // blachy czołowe leja (od granicy do otworu)
    geoms.push(slab([b1, YR, Z(0)], [b1, YW, Z(ZI)], [x1, YB, Z(ZO)], [x1, YB, Z(ZC)], s * t));
    geoms.push(slab([b0, YR, Z(0)], [x0, YB, Z(ZC)], [x0, YB, Z(ZO)], [b0, YW, Z(ZI)], s * t));
  }
  merged(geoms, P_SLOPE, { parent: g });
  // spoiny blach przy otworach i na grzbiecie
  for (const s of [1, -1]) weld([x0, YB + 0.01, s * (ZO + 0.004)], [x1, YB + 0.01, s * (ZO + 0.004)], 0.005, { parent: g });
  return g;
}

// Ściana boczna (strona +z; druga obrócona o 180°): pionowa blacha nad dnem leja z pionowymi
// profilami kapeluszowymi (pola między nimi – miejsce na oznakowanie), belka okapowa.
const RIBS_X = [-6.4, -3.2, 0, 3.2, 6.4];
export function buildSideWall() {
  const g = part('sciana_boczna');
  const P = M.paintBody;
  const y0 = YW - 0.05;
  mesh(plateGeom([[-XE + 0.01, y0], [XE - 0.01, y0], [XE - 0.01, EAVE_Y], [-XE + 0.01, EAVE_Y]], 0, 0.008, (u, v, w) => [u, v, ZI + w]), P, { parent: g });
  boxFromTo([-XE + 0.01, XE - 0.01], [EAVE_Y - 0.07, EAVE_Y + 0.01], [ZB, ZB + 0.05], P, { r: 0.01, parent: g });
  boxFromTo([-XE + 0.01, XE - 0.01], [y0, y0 + 0.09], [ZB, ZB + 0.04], P, { r: 0.008, parent: g });
  const ribs = [];
  for (const x of RIBS_X) ribs.push(...hatV(x, y0 + 0.09, EAVE_Y - 0.07, ZB, 0.08, 0.03));
  merged(ribs, P, { parent: g });
  for (const sx of [1, -1]) boxFromTo(sorted(sx * (XE - 0.06), sx * (XE - 0.01)), [y0 + 0.09, EAVE_Y - 0.07], [ZB, ZB + 0.05], P, { r: 0.006, parent: g });
  weld([-XE + 0.1, EAVE_Y - 0.072, ZB + 0.004], [XE - 0.1, EAVE_Y - 0.072, ZB + 0.004], 0.004, { parent: g });
  return g;
}
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);

// Ściana czołowa (koniec +x; druga obrócona o 180°): blacha zamykająca leje od końca – obrys:
// dno leja, ściany boczne, nadstawy do obrzeża otworu.
export function buildEndWall() {
  const g = part('sciana_czolowa');
  const toX = (u, v, w) => [XE + w, v, u];
  const outline = [
    [-ZI, YW], [-ZO, YB], [-ZC, YB], [0, YR], [ZC, YB], [ZO, YB], [ZI, YW],
    [ZI, EAVE_Y], [RIM_Z, TOP_Y], [-RIM_Z, TOP_Y], [-ZI, EAVE_Y],
  ];
  mesh(plateGeom(outline, 0, 0.008, toX), P_SLOPE, { parent: g });
  const ribs = [];
  for (const y of [2.2, 2.7, 3.2]) {
    const hw = (y <= EAVE_Y ? ZI : hoodZ(y)) - 0.04;
    ribs.push(plateGeom([[-hw, y - 0.006], [hw, y - 0.006], [hw, y + 0.006], [-hw, y + 0.006]], 0.008, 0.07, toX));
  }
  for (const z of [-0.45, 0.45]) ribs.push(plateGeom([[z - 0.006, YB + 0.5], [z + 0.006, YB + 0.5], [z + 0.006, TOP_Y - 0.06], [z - 0.006, TOP_Y - 0.06]], 0.008, 0.07, toX));
  merged(ribs, P_SLOPE, { parent: g });
  return g;
}

// Nadstawa – pochyła górna część ściany bocznej (strona +z), zwęża otwór ładunkowy do 1,2 m
export function buildHood() {
  const g = part('nadstawa');
  const map = (u, v, w) => [u, v, hoodZ(v) + w];
  mesh(plateGeom([[-XE + 0.01, EAVE_Y], [XE - 0.01, EAVE_Y], [XE - 0.01, TOP_Y], [-XE + 0.01, TOP_Y]], 0, 0.006, map), P_SLOPE, { parent: g });
  const ribs = [];
  for (let x = -7.2; x <= 7.21; x += 2.4) {
    ribs.push(plateGeom([[x - 0.006, EAVE_Y + 0.03], [x + 0.006, EAVE_Y + 0.03], [x + 0.006, TOP_Y - 0.06], [x - 0.006, TOP_Y - 0.06]], 0.006, 0.05, map));
  }
  merged(ribs, P_SLOPE, { parent: g });
  return g;
}

// Obrzeże otworu ładunkowego: prostokątna rama z kątowników wokół otworu 1,2 × 16,8 m,
// na której leży dach (uszczelnienie fartuchami powłoki)
export function buildCoaming() {
  const g = part('obrzeze_otworu');
  const P = M.paintBody;
  const y0 = TOP_Y, y1 = TOP_Y + 0.05, L = XE + 0.04;
  for (const s of [1, -1]) boxFromTo([-L, L], [y0, y1], sorted(s * OPEN_Z, s * RIM_Z), P, { r: 0.004, parent: g });
  for (const s of [1, -1]) boxFromTo(sorted(s * (L - 0.04), s * L), [y0, y1], [-RIM_Z, RIM_Z], P, { r: 0.004, parent: g });
  weld([-L + 0.1, y1 + 0.003, OPEN_Z + 0.01], [L - 0.1, y1 + 0.003, OPEN_Z + 0.01], 0.004, { parent: g });
  return g;
}

// Drabina z pomostu na dach (koniec +x; druga obrócona o 180°): na ścianie czołowej, po stronie −z
// (koło ręczne dachu jest po stronie +z). Szczeble i stojaki – SZACUNKOWE.
export function buildLadder() {
  const g = part('drabina');
  const x = XE + 0.2, y0 = 1.25, y1 = TOP_Y - 0.02, zs = [-0.95, -0.55];
  const geoms = [];
  for (const z of zs) geoms.push(rodGeom([x, y0, z], [x, y1, z], 0.013, 10));
  for (let y = y0 + 0.2; y < y1 - 0.05; y += 0.3) geoms.push(rodGeom([x, y, zs[0]], [x, y, zs[1]], 0.011, 10));
  merged(geoms, M.paintDark, { parent: g });
  const st = [];
  for (const z of zs) for (const y of [1.7, 2.5, 3.3]) st.push(rodGeom([x, y, z], [XE + 0.008, y, z], 0.01, 8));
  merged(st, M.paintDark, { parent: g });
  return g;
}

// ======================= WYŁADUNEK =======================
// Osiem zsuwni (po cztery na stronę) – bryły ze wspólnego modułu (src/components/wyladunek/chutes.js).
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
  slot(g, 'wiazary_lejow', { explode: [0, 0.45, 0] });
  slot(g, 'pomost_1', { explode: [0.8, 0.3, 0] });
  slot(g, 'pomost_2', { rot: [0, Math.PI, 0], explode: [-0.8, 0.3, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Wiązary lejów: poprzeczne blachy pod dnem lejów na granicach lejów (grzbiety V), oparte na ostojnicach
export function buildHopperBearers() {
  const g = part('wiazary_lejow');
  const z1 = SOLE_Z - 0.02, e = 0.012;
  const outline = [[-z1, UF_TOP], [z1, UF_TOP], [z1, YW - e], [0, YR - e], [-z1, YW - e]];
  merged(BEARER_X.map((x) => plateGeom(outline, -0.005, 0.005, (u, v, w) => [x + w, v, u])), M.paintBody, { parent: g });
  return g;
}

// ======================= WSPÓLNE =======================

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...dischargeBuilders,
  ...roofBuilders,
  ...markingBuilders,
  ...hopperFrameBuilders({ half: HALF_LEN, pivot: PIVOT_X, sillFrom: 7.2 }, 'tadns'),
  tadns: buildTadns,
  pudlo_tadns: buildBody,
  lej_tadns: buildHopper,
  sciana_boczna_tadns: buildSideWall,
  sciana_czolowa_tadns: buildEndWall,
  nadstawa_tadns: buildHood,
  obrzeze_otworu_tadns: buildCoaming,
  drabina_tadns: buildLadder,
  wyladunek_tadns: buildDischarge,
  ostoja_tadns: buildUnderframe,
  wiazary_lejow_tadns: buildHopperBearers,
};
