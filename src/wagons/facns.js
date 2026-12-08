// Wagon Facns (czteroosiowy wagon samowyładowczy do tłucznia z wyładunkiem sterowanym) –
// pudło z lejem, ostoja, zsuwnie z zasuwami obrotowymi i rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/facns.json) – wzór Facns 133:
//   NME (broszura): długość ze zderzakami 16 000 mm, rozstaw czopów skrętu 10 960 mm, tara 22 t.
//   DB Cargo (katalog): wewnętrzna szerokość leja 1 952 mm, wewnętrzna długość leja 11 030 mm,
//   trzy zasuwy obrotowe w każdej ścianie bocznej, zsuwnie stałe szer. 500 mm (dolna krawędź
//   720 mm nad główką szyny, odległość wysypu od osi toru 520 mm), zsuwnie ruchome (dolna krawędź
//   385 mm nad szyną, odległość wysypu 950 mm), zderzaki: talerz 450 × 340 mm.
// Pozostałe wymiary (wysokości ścian, nachylenie leja, profile ostoi, pomost) – SZACUNKOWE.
//
// Ten plik eksportuje też frameBuilders() – bryły ostoi (ostojnica, belka czołowa, skrętowa,
// odcinki belki środkowej) dla zadanych wymiarów; korzysta z nich także Faccpp (ta sama seria prac).
import { THREE, M, paint, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rod, rodGeom, bolts, weld, hatV, hatH, plateGeom, beamGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, buildPlatform } from '../components/ostoja/index.js';
import { dischargeBuilders } from '../components/wyladunek/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 5.48;   // pół rozstawu czopów skrętu (10 960 / 2)
export const HALF_LEN = 7.38;  // lico belki czołowej (długość ze zderzakami 16 000 / 2 − 0,62 m zderzaka)
export const BUF_Y = 1.064;    // oś zderzaków nad główką szyny (jak w innych wagonach, SZACUNKOWE)
export const BUF_Z = 0.875;    // pół rozstawu osi zderzaków (1750 / 2, UIC 528)

// ---------- Wymiary leja (SZACUNKOWE poza szerokością i długością wewnętrzną) ----------
const XE = 11.03 / 2;           // pół długości wewnętrznej leja (DB Cargo: 11 030 mm)
const TOP_Z = 1.952 / 2;        // pół szerokości otworu ładunkowego u góry (DB Cargo: 1 952 mm)
const ZI = 1.44;                // wnętrze ściany bocznej (połowa szerokości skrzyni)
const ZB = ZI + 0.008;          // zewnętrzna powierzchnia ściany bocznej
const EAVE_Y = 3.0;             // załamanie ściana boczna / nadstawa
const TOP_Y = 3.35;             // górna krawędź blach nadstawy
const RIM_TOP = 3.39;           // górna krawędź pasa górnego
const YB = 1.2;                 // poziom dolnych otworów leja (wlot zsuwni); zsuwnia ma 0,48 m → dolna krawędź 720 mm
const ZC = 0.42, ZO = 0.82;     // otwór zsuwni w dnie leja: od ZC do ZO (środek 0,62; wylot 0,52 – DB Cargo)
const TH = Math.tan((42 * Math.PI) / 180); // nachylenie dna leja (SZACUNKOWE – tłuczeń musi się zsuwać)
const YW = YB + (ZI - ZO) * TH; // dno leja przy ścianie bocznej
const YR = YB + ZC * TH;        // grzbiet dna w osi wagonu
const HOOD_K = (ZI - TOP_Z - 0.03) / (TOP_Y - EAVE_Y);
const hoodZ = (y) => ZI - (y - EAVE_Y) * HOOD_K; // zewnętrzna powierzchnia nadstawy
const CX = [-3.4, 0, 3.4];      // położenia wzdłużne zsuwni (po trzy na stronę – DB Cargo; rozstaw SZACUNKOWY)
const CHUTE_W = 0.5;            // szerokość zsuwni stałej (DB Cargo: 500 mm)
const P_SLOPE = paint(0x6a3a28, { edges: false, rust: 0.55 }); // farba na pochyłych blachach

// Ostoja (SZACUNKOWE)
const SOLE_Z = 1.4, UF_TOP = 1.16, UF_BOT = 0.92;
export const HEAD_X = HALF_LEN - 0.2;
const WIAZARY_X = [-5.05, -1.7, 1.7, 5.05];

// Zakres wzdłużny dna w otworach zsuwni: segmenty poziomej blachy między zsuwniami
const BOTTOM_SEG = (() => {
  const cuts = CX.flatMap((c) => [c - CHUTE_W / 2, c + CHUTE_W / 2]);
  const xs = [-XE, ...cuts, XE];
  const out = [];
  for (let i = 0; i < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
})();

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);

// ======================= BRYŁY OSTOI (wspólne dla Facns i Faccpp) =======================
// c: { half – lico belki czołowej, pivot – pół rozstawu czopów, sillFrom – początek odcinków belki środkowej }
export function frameBuilders(c, suf) {
  const half = c.half, pivot = c.pivot, headX = half - 0.2;
  const P = M.paintBody;

  // Ostojnica (strona +z): ceownik z przeponami – tu przenosi też siły pociągowe i zderzakowe
  function buildSoleBar() {
    const g = part('ostojnica');
    const t = 0.012, fl = 0.1;
    boxFromTo([-headX, headX], [UF_BOT, UF_TOP], [SOLE_Z - t, SOLE_Z], P, { r: 0.004, parent: g });
    boxFromTo([-headX, headX], [UF_BOT, UF_BOT + t], [SOLE_Z - fl, SOLE_Z], P, { r: 0.004, parent: g });
    boxFromTo([-headX, headX], [UF_TOP - t, UF_TOP], [SOLE_Z - fl, SOLE_Z], P, { r: 0.004, parent: g });
    const ribs = [];
    for (let x = -headX + 0.4; x < headX - 0.3; x += 0.9) ribs.push(boxGeom(0.01, UF_TOP - UF_BOT - 2 * t, fl - t, [x, (UF_BOT + UF_TOP) / 2, SOLE_Z - t - (fl - t) / 2]));
    merged(ribs, P, { parent: g });
    weld([-headX, UF_TOP - 0.004, SOLE_Z - fl - 0.003], [headX, UF_TOP - 0.004, SOLE_Z - fl - 0.003], 0.005, { parent: g });
    // uchwyty do podnoszenia wagonu nad belkami skrętowymi
    for (const sx of [1, -1]) box(0.3, 0.05, 0.03, M.paintDark, { pos: [sx * (pivot + 0.35), UF_BOT + 0.03, SOLE_Z + 0.016], r: 0.006, parent: g });
    return g;
  }

  // Belka czołowa (koniec +x): blacha czołowa z półkami, nakładki pod zderzaki, otwór haka
  function buildHeadstock() {
    const g = part('belka_czolowa');
    const y0 = 0.84, t = 0.012, xf = half - 0.012;
    const zr = [-(SOLE_Z + 0.04), SOLE_Z + 0.04];
    boxFromTo([xf - t, xf], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
    boxFromTo([headX, xf - t], [UF_TOP - t, UF_TOP], zr, P, { r: 0.004, parent: g });
    boxFromTo([headX, xf - t], [y0, y0 + t], zr, P, { r: 0.004, parent: g });
    boxFromTo([headX, headX + t], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
    for (const s of [1, -1]) {
      boxFromTo([xf, half], [BUF_Y - 0.19, Math.min(BUF_Y + 0.19, UF_TOP)], [s * BUF_Z - 0.2, s * BUF_Z + 0.2], P, { r: 0.004, parent: g });
      merged([-0.12, 0.12].map((dz) => boxGeom(0.18, UF_TOP - y0 - 2 * t, 0.01, [(headX + xf) / 2, (y0 + UF_TOP) / 2, s * BUF_Z + dz])), P, { parent: g });
    }
    const hy = [BUF_Y - 0.1, BUF_Y + 0.08], hz = 0.08;
    merged([
      boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[1] + 0.015, 0]),
      boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
      boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, hz + 0.015]),
      boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, -hz - 0.015]),
    ], P, { parent: g });
    box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, (hy[0] + hy[1]) / 2, 0], r: 0.002, parent: g });
    for (const s of [1, -1]) weld([headX, y0 + 0.01, s * (SOLE_Z - 0.006)], [headX, UF_TOP - 0.01, s * (SOLE_Z - 0.006)], 0.006, { parent: g });
    return g;
  }

  // Belka skrętowa: belka skrzynkowa w poprzek wagonu nad wózkiem. Początek: oś czopa skrętu.
  function buildBolster() {
    const g = part('belka_skretowa');
    slot(g, 'czop_skretu', { pos: [0, 0.865, 0], explode: [0, -0.35, 0] });
    const sh = new THREE.Shape();
    const zc = 0.95, ze = SOLE_Z - 0.012, yb = 0.95, ye = 1.06;
    sh.moveTo(-ze, UF_TOP); sh.lineTo(ze, UF_TOP); sh.lineTo(ze, ye); sh.lineTo(zc, yb);
    sh.lineTo(-zc, yb); sh.lineTo(-ze, ye); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
    geo.translate(0, 0, -0.18);
    geo.rotateY(Math.PI / 2);
    mesh(geo, P, { parent: g });
    for (const z of [0.82, -0.82]) {
      box(0.2, 0.13, 0.12, P, { pos: [0, 0.88, z], r: 0.008, parent: g });
      box(0.18, 0.012, 0.1, M.steelMachined, { pos: [0, 0.809, z], r: 0.002, parent: g });
    }
    for (const s of [1, -1]) for (const dx of [-0.186, 0.186]) weld([dx, ye, s * (ze - 0.004)], [dx, UF_TOP - 0.01, s * (ze - 0.004)], 0.006, { parent: g });
    return g;
  }

  // Belka środkowa: dwa ceowniki wzdłuż osi tylko przy czołownicach (wewnątrz – urządzenie
  // cięgłowe); między nimi pod lejem miejsce na zsuwnie, siły przenoszą ostojnice (SZACUNKOWE)
  function buildCenterSill() {
    const g = part('belka_srodkowa');
    const y0 = 0.92, y1 = 1.22, t = 0.01, fl = 0.08;
    for (const e of [1, -1]) for (const s of [1, -1]) {
      const xs = sorted(e * c.sillFrom, e * headX);
      boxFromTo(xs, [y0, y1], sorted(s * 0.13, s * (0.13 + t)), P, { r: 0.003, parent: g });
      boxFromTo(xs, [y0, y0 + t], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
      boxFromTo(xs, [y1 - t, y1], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
    }
    const ties = [];
    for (const e of [1, -1]) for (let x = c.sillFrom + 0.5; x < headX - 0.4; x += 1.0) ties.push(boxGeom(0.08, 0.01, 0.26, [e * x, y0 - 0.005, 0]));
    merged(ties, P, { parent: g });
    return g;
  }

  return {
    [`ostojnica_${suf}`]: buildSoleBar,
    [`belka_czolowa_${suf}`]: buildHeadstock,
    [`belka_skretowa_${suf}`]: buildBolster,
    [`belka_srodkowa_${suf}`]: buildCenterSill,
  };
}

// ======================= WAGON =======================

export function buildFacns() {
  const g = part('facns');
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
  slot(g, 'nadstawa_1', { explode: [0, 0.6, 0.6] });
  slot(g, 'nadstawa_2', { rot: [0, Math.PI, 0], explode: [0, 0.6, -0.6] });
  slot(g, 'pas_gorny_1', { explode: [0, 1.0, 0.3] });
  slot(g, 'pas_gorny_2', { rot: [0, Math.PI, 0], explode: [0, 1.0, -0.3] });
  slot(g, 'drabinka', { explode: [-0.9, 0.3, 0] });
  return g;
}

// Lej: dno z blach pochylonych ku otworom zsuwni (po obu stronach), grzbiet w osi wagonu
// i poziome blachy między zsuwniami. Otwory zsuwni: z od ZC do ZO, długość = szerokość zsuwni.
export function buildHopper() {
  const g = part('lej');
  for (const s of [1, -1]) {
    // blacha zewnętrzna: od otworu (ZO) do ściany bocznej (ZI), pochylona o TH
    mesh(plateGeom([[-XE, ZO], [XE, ZO], [XE, ZI], [-XE, ZI]], 0, 0.008, (u, v, w) => [u, YB + (v - ZO) * TH + w, s * v]), P_SLOPE, { parent: g });
    // blacha wewnętrzna: od otworu (ZC) do grzbietu (0)
    mesh(plateGeom([[-XE, 0], [XE, 0], [XE, ZC], [-XE, ZC]], 0, 0.008, (u, v, w) => [u, YB + (ZC - v) * TH + w, s * v]), P_SLOPE, { parent: g });
    // poziome blachy między zsuwniami (obramowanie otworów)
    for (const [x0, x1] of BOTTOM_SEG) boxFromTo([x0, x1], [YB, YB + 0.008], sorted(s * ZC, s * ZO), P_SLOPE, { r: 0.002, parent: g });
    // spoiny blacha – blacha przy otworze
    weld([-XE + 0.05, YB + 0.01, s * (ZO + 0.004)], [XE - 0.05, YB + 0.01, s * (ZO + 0.004)], 0.005, { parent: g });
  }
  // nakładka grzbietowa
  cylinder(0.03, 2 * XE - 0.04, P_SLOPE, { axis: 'x', pos: [0, YR + 0.015, 0], seg: 16, parent: g });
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
export function buildSideWall() {
  const g = part('sciana_boczna');
  const P = M.paintBody;
  const y0 = YW - 0.05;
  mesh(plateGeom([[-XE + 0.01, y0], [XE - 0.01, y0], [XE - 0.01, EAVE_Y], [-XE + 0.01, EAVE_Y]], 0, 0.008, (u, v, w) => [u, v, ZI + w]), P, { parent: g });
  // belka okapowa (profil zamknięty) na załamaniu ściany i nadstawy oraz belka dolna przy dnie
  boxFromTo([-XE + 0.01, XE - 0.01], [EAVE_Y - 0.07, EAVE_Y + 0.01], [ZB, ZB + 0.05], P, { r: 0.01, parent: g });
  boxFromTo([-XE + 0.01, XE - 0.01], [y0, y0 + 0.09], [ZB, ZB + 0.04], P, { r: 0.008, parent: g });
  // użebrowanie pionowe (profile kapeluszowe) co 1,8 m
  const ribs = [];
  for (const x of [-4.5, -2.7, -0.9, 0.9, 2.7, 4.5]) ribs.push(...hatV(x, y0 + 0.09, EAVE_Y - 0.07, ZB, 0.08, 0.03));
  merged(ribs, P, { parent: g });
  // narożne słupki przy ścianach czołowych
  for (const sx of [1, -1]) boxFromTo(sorted(sx * (XE - 0.06), sx * (XE - 0.01)), [y0 + 0.09, EAVE_Y - 0.07], [ZB, ZB + 0.05], P, { r: 0.006, parent: g });
  weld([-XE + 0.1, EAVE_Y - 0.072, ZB + 0.004], [XE - 0.1, EAVE_Y - 0.072, ZB + 0.004], 0.004, { parent: g });
  return g;
}

// Ściana czołowa (koniec +x; druga obrócona o 180°): pionowa blaca zamykająca lej od końca,
// obrys: dno leja (z grzbietem), ściany boczne, nadstawy.
export function buildEndWall() {
  const g = part('sciana_czolowa');
  const toX = (u, v, w) => [XE + w, v, u];
  const hz = hoodZ(TOP_Y);
  // obrys w płaszczyźnie (z, y); wklęsły przy grzbiecie – triangulacja w Three.js to obsługuje
  const outline = [
    [-ZI, YW], [-ZO, YB], [-ZC, YB], [0, YR], [ZC, YB], [ZO, YB], [ZI, YW],
    [ZI, EAVE_Y], [hz, TOP_Y], [-hz, TOP_Y], [-ZI, EAVE_Y],
  ];
  mesh(plateGeom(outline, 0, 0.008, toX), P_SLOPE, { parent: g });
  // użebrowanie zewnętrzne: poziome i pionowe płaskowniki na krawędź
  const ribs = [];
  for (const y of [2.1, 2.6, 3.1]) {
    const hw = (y <= EAVE_Y ? ZI : hoodZ(y)) - 0.04;
    ribs.push(plateGeom([[-hw, y - 0.006], [hw, y - 0.006], [hw, y + 0.006], [-hw, y + 0.006]], 0.008, 0.07, toX));
  }
  for (const z of [-0.5, 0.5]) ribs.push(plateGeom([[z - 0.006, YB + 0.5], [z + 0.006, YB + 0.5], [z + 0.006, TOP_Y - 0.06], [z - 0.006, TOP_Y - 0.06]], 0.008, 0.07, toX));
  merged(ribs, P_SLOPE, { parent: g });
  // górna krawędź (rura)
  cylinder(0.03, 2 * hz + 0.04, M.paintBody, { axis: 'z', pos: [XE + 0.015, TOP_Y + 0.015, 0], seg: 16, parent: g });
  return g;
}

// Nadstawa – pochyła górna część ściany bocznej (strona +z), zwęża otwór ładunkowy do 1 952 mm
export function buildHood() {
  const g = part('nadstawa');
  const map = (u, v, w) => [u, v, hoodZ(v) + w];
  const outline = [[-XE + 0.01, EAVE_Y], [XE - 0.01, EAVE_Y], [XE - 0.01, TOP_Y], [-XE + 0.01, TOP_Y]];
  mesh(plateGeom(outline, 0, 0.006, map), P_SLOPE, { parent: g });
  const ribs = [];
  for (let x = -4.5; x <= 4.51; x += 1.8) {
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

// Drabinka z pomostu do skrzyni – na ścianie czołowej przy końcu 2 (NME: pomost obsługi
// z drabinką do skrzyni). Szczeble i stojaki – SZACUNKOWE.
export function buildLadder() {
  const g = part('drabinka');
  const x = -(XE + 0.1), y0 = 1.2, y1 = RIM_TOP + 0.15, zs = [-0.9, -0.5];
  const geoms = [];
  for (const z of zs) geoms.push(rodGeom([x, y0, z], [x, y1, z], 0.013, 10));
  for (let y = y0 + 0.2; y < y1 - 0.1; y += 0.3) geoms.push(rodGeom([x, y, zs[0]], [x, y, zs[1]], 0.011, 10));
  merged(geoms, M.paintDark, { parent: g });
  // wsporniki do ściany czołowej
  const st = [];
  for (const z of zs) for (const y of [1.6, 2.4, 3.2]) st.push(rodGeom([x, y, z], [-(XE + 0.008), y, z], 0.01, 8));
  merged(st, M.paintDark, { parent: g });
  return g;
}

// ======================= WYŁADUNEK =======================
// Sześć zsuwni (po trzy na stronę) – bryły ze wspólnego modułu (src/components/wyladunek/chutes.js).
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
  slot(g, 'wiazary_leja', { explode: [0, 0.45, 0] });
  slot(g, 'pomost_2', { rot: [0, Math.PI, 0], explode: [-0.8, 0.3, 0] });
  for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
    slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
    slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
  }
  return g;
}

// Wiązary leja: poprzeczne blachy pod dnem leja, oparte na ostojnicach (rozstaw SZACUNKOWY)
export function buildHopperBearers() {
  const g = part('wiazary_leja');
  const z1 = SOLE_Z - 0.02, yb = UF_TOP, e = 0.012;
  const yF = (z) => (z >= ZO ? YB + (z - ZO) * TH : z >= ZC ? YB : YB + (ZC - z) * TH) - e; // spód dna leja
  const top = [[0, yF(0)], [ZC, yF(ZC)], [ZO, yF(ZO)], [z1, yF(z1)]];
  const outline = [[-z1, yb], [z1, yb], ...top.slice().reverse(), ...top.slice(1).map(([z, y]) => [-z, y])];
  const geoms = WIAZARY_X.map((x) => plateGeom(outline, -0.005, 0.005, (u, v, w) => [x + w, v, u]));
  merged(geoms, M.paintBody, { parent: g });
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
  ...frameBuilders({ half: HALF_LEN, pivot: PIVOT_X, sillFrom: 4.4 }, 'facns'),
  facns: buildFacns,
  pudlo_facns: buildBody,
  lej_facns: buildHopper,
  sciana_boczna_facns: buildSideWall,
  sciana_czolowa_facns: buildEndWall,
  nadstawa_facns: buildHood,
  pas_gorny_facns: buildTopChord,
  drabinka_facns: buildLadder,
  wyladunek_facns: buildDischarge,
  ostoja_facns: buildUnderframe,
  wiazary_leja_facns: buildHopperBearers,
  pomost_facns: buildPlatform,
};
