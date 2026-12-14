// Wspólne elementy pudła wagonów odkrytych: uchylna ściana czołowa (klapa czołowa) – np. Eas
// (wagon bez litery „o” = można go wywracać przez czoło). Klucz = "typ" części
// w data/components/pudlo.json. Wagon wstawia ją przez
//   "ref": "components/pudlo.json#sciana_czolowa_uchylna"
// i podaje wymiary w param.sciana_uchylna (szukane w górę drzewa przez inheritedParam):
//   x_wew  – wewnętrzna powierzchnia klapy od środka wagonu [m] (pół długości ładunkowej)
//   w      – pół szerokości wnętrza [m]
//   y_dol  – góra podłogi nad główką szyny [m]
//   y_gora – górna krawędź pudła (góra belki nad klapą) [m]
//   zebra  – wysięg użebrowania klapy na zewnątrz [m]
// Ściana budowana jest w układzie wagonu dla końca +x; koniec 2 = gniazdo z obrotem [0, Math.PI, 0].
//
// Budowa wg DB Cargo (katalog wagonów, Eas 066 i Eas 073): ściany czołowe są klapami; klapa wisi
// w dwóch łożyskach przyspawanych u góry pudła, trzymają ją dwa zamknięcia (zaczepy) przy dolnych
// narożnikach, otwiera się ją dźwignią kolanową. Przy wywrocie wagonu przez czoło klapa odchyla się
// dołem na zewnątrz. Wartości domyślne: DB Cargo Eas 066 (długość ładunkowa 12 800 mm, szerokość
// 2 760 mm), Srbija Kargo Eas-z (wysokość ścian 2,00 m, podłoga 1,19–1,23 m nad główką szyny).
// Profile, łożyska, zamknięcia i kąt otwarcia – SZACUNKOWE.
import { M, part, slot, box, boxFromTo, boxGeom, merged, mesh, cylinder, ringGeom, rod, bolts, weld, inheritedParam } from '../../lib/geom.js';
import { dropSideBuilders } from './dropSide.js';

const DEF = { x_wew: 6.4, w: 1.38, y_dol: 1.2, y_gora: 3.2, zebra: 0.07 };
const HINGE_DX = 0.035;   // oś łożysk na zewnątrz od wewnętrznej powierzchni klapy (SZACUNKOWE)
const BEAM_H = 0.1;       // wysokość belki górnej nad klapą (SZACUNKOWE)
const OPEN = 0.75;        // kąt otwarcia klapy przy pokazie [rad] (ok. 43°, SZACUNKOWE)

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);

// Wymiary pochodne wspólne dla wszystkich części ściany
function dims(node) {
  const q = { ...DEF, ...(inheritedParam(node, {}).sciana_uchylna ?? {}) };
  const xh = q.x_wew + HINGE_DX;                 // oś łożysk (x)
  const yh = q.y_gora - BEAM_H - 0.06;           // oś łożysk (y)
  const zb = q.w - 0.3;                          // łożyska w poprzek: ±zb (SZACUNKOWE)
  const xo = xh + q.zebra + 0.05;                // zewnętrzna płaszczyzna słupków narożnych
  return { ...q, xh, yh, zb, xo };
}

// Ściana czołowa uchylna (zespół): rama z łożyskami, klapa, dwa zamknięcia
export function buildHingedEndWall(node) {
  const g = part('sciana_czolowa_uchylna');
  const d = dims(node);
  slot(g, 'rama_klapy', { explode: [0.25, 0.35, 0] });
  // klapa: początek części na osi łożysk – „otwarcie” obraca ją dołem na zewnątrz (+x)
  slot(g, 'klapa_czolowa', { pos: [d.xh, d.yh, 0], explode: [0.8, 0, 0], removeRot: [0, 0, OPEN] });
  slot(g, 'zamkniecie_klapy_1', { pos: [d.xo + 0.012, d.y_dol + 0.08, d.w + 0.05], explode: [0.5, -0.2, 0.4] });
  slot(g, 'zamkniecie_klapy_2', { pos: [d.xo + 0.012, d.y_dol + 0.08, -(d.w + 0.05)], explode: [0.5, -0.2, -0.4] });
  return g;
}

// Rama klapy (stała, przyspawana do pudła): słupki narożne, belka górna i dwa łożyska klapy
export function buildFlapFrame(node) {
  const g = part('rama_klapy');
  const d = dims(node);
  const P = M.paintBody;
  const yb = d.y_dol - 0.01, yt = d.y_gora;
  // słupki narożne (profil zamknięty) – łączą ramę ze ścianami bocznymi
  for (const s of [1, -1]) {
    boxFromTo([d.x_wew - 0.12, d.xo], [yb, yt], sorted(s * (d.w + 0.004), s * (d.w + 0.1)), P, { r: 0.01, parent: g });
    weld([d.x_wew - 0.12, yb + 0.02, s * (d.w + 0.1)], [d.x_wew - 0.12, yt - 0.02, s * (d.w + 0.1)], 0.005, { parent: g });
  }
  // belka górna nad klapą (profil zamknięty)
  boxFromTo([d.x_wew - 0.05, d.xo], [yt - BEAM_H, yt], [-(d.w + 0.02), d.w + 0.02], P, { r: 0.012, parent: g });
  // łożyska klapy: wspornik przyspawany pod belką + tuleja
  for (const s of [1, -1]) {
    const z = s * d.zb;
    boxFromTo([d.xh - 0.04, d.xh + 0.04], [d.yh, yt - BEAM_H], [z - 0.035, z + 0.035], P, { r: 0.005, parent: g });
    mesh(ringGeom(0.021, 0.045, z - 0.04, z + 0.04, 32), M.steelRaw, { pos: [d.xh, d.yh, 0], parent: g });
    weld([d.xh - 0.04, yt - BEAM_H - 0.003, z - 0.035], [d.xh - 0.04, yt - BEAM_H - 0.003, z + 0.035], 0.004, { parent: g });
    weld([d.xh + 0.04, yt - BEAM_H - 0.003, z - 0.035], [d.xh + 0.04, yt - BEAM_H - 0.003, z + 0.035], 0.004, { parent: g });
  }
  return g;
}

// Klapa czołowa. Początek: oś łożysk. Klapa wisi w dół (−y), wnętrze wagonu po stronie −x.
export function buildFlap(node) {
  const g = part('klapa_czolowa');
  const d = dims(node);
  const P = M.paintBody;
  const H = d.yh - d.y_dol - 0.012;        // od osi łożysk do dolnej krawędzi klapy
  const x0 = -HINGE_DX, t = 0.005;         // wewnętrzna powierzchnia i grubość blachy (SZACUNKOWE)
  const W = d.w - 0.01;
  const dep = d.zebra;
  // blacha klapy
  boxFromTo([x0, x0 + t], [-H, -0.05], [-W, W], P, { r: 0.0015, parent: g });
  // użebrowanie pionowe (profile kapeluszowe w płaszczyźnie YZ)
  const ribsZ = [-0.68, -0.25, 0.25, 0.68].map((k) => k * W);
  const yr0 = -H + 0.07, yr1 = -0.07;
  const geoms = [];
  for (const z of ribsZ) {
    geoms.push(boxGeom(t, yr1 - yr0, 0.1, [x0 + t + dep - t / 2, (yr0 + yr1) / 2, z]));
    for (const sz of [-1, 1]) geoms.push(boxGeom(dep - t, yr1 - yr0, t, [x0 + t + (dep - t) / 2, (yr0 + yr1) / 2, z + sz * 0.048]));
  }
  // dwa żebra poziome
  for (const y of [-H * 0.36, -H * 0.7]) {
    geoms.push(boxGeom(t, 0.08, 2 * W - 0.06, [x0 + t + dep * 0.7, y, 0]));
    for (const sy of [-1, 1]) geoms.push(boxGeom(dep * 0.7, t, 2 * W - 0.06, [x0 + t + dep * 0.35, y + sy * 0.038, 0]));
  }
  // kątownik dolny (krawędź, o którą opierają się zaczepy zamknięć)
  geoms.push(boxGeom(dep, 0.06, 2 * W, [x0 + t + dep / 2, -H + 0.03, 0]));
  merged(geoms, P, { parent: g });
  // zawias: pas łączący blachę z rurą zawiasową + odcinki rury między łożyskami
  const segs = [[-(W - 0.02), -d.zb - 0.05], [-d.zb + 0.05, d.zb - 0.05], [d.zb + 0.05, W - 0.02]];
  merged(segs.flatMap(([a, b]) => [
    boxGeom(0.02, 0.05, b - a, [x0 + 0.01, -0.045, (a + b) / 2]),
    ringGeom(0.021, 0.04, a, b, 32),
  ]), P, { parent: g });
  // wał (sworzeń) klapy przez rurę zawiasową i tuleje łożysk
  cylinder(0.019, 2 * W + 0.04, M.steelMachined, { axis: 'z', seg: 24, parent: g });
  // spoiny żeber z blachą
  for (const z of ribsZ) for (const sz of [-1, 1]) weld([x0 + t + 0.003, yr0 + 0.02, z + sz * 0.052], [x0 + t + 0.003, yr1 - 0.02, z + sz * 0.052], 0.003, { parent: g });
  return g;
}

// Zamknięcie klapy (przy dolnym narożniku, na słupku narożnym): wspornik, obrotowy zaczep na sworzniu
// i dźwignia. param.sz = +1 / −1 – strona wagonu. Początek: oś sworznia zaczepu.
export function buildFlapLock(node) {
  const g = part('zamkniecie_klapy');
  const d = dims(node);
  const s = node?.param?.sz ?? 1;
  // od sworznia do zewnętrznej powierzchni kątownika dolnego klapy (−x), z luzem 4 mm
  const reach = d.xo + 0.012 - (d.xh - HINGE_DX + 0.005 + d.zebra + 0.004);
  // wspornik przyspawany do lica słupka narożnego
  boxFromTo([-0.012, 0], [-0.06, 0.06], [-0.04, 0.04], M.paintDark, { r: 0.004, parent: g });
  bolts([-0.035, 0.035].map((y) => ({ pos: [0, y, 0], dir: [1, 0, 0] })), 0.014, M.bolt, { parent: g });
  // sworzeń
  cylinder(0.011, 0.05, M.steelMachined, { axis: 'x', pos: [0.022, 0, 0], seg: 16, parent: g });
  // zaczep: ramię w stronę klapy (−s·z) i pazur, który dociska kątownik dolny klapy
  merged([
    boxGeom(0.018, 0.04, 0.18, [0.012, 0, -s * 0.07]),
    boxGeom(reach + 0.012, 0.04, 0.03, [0.003 - (reach + 0.012) / 2 + 0.006, 0, -s * 0.145]),
  ], M.steelRaw, { parent: g });
  // dźwignia (kolanowa) z rękojeścią
  rod([0.03, 0, 0], [0.05, -0.2, s * 0.03], 0.011, M.paintDark, { seg: 10, parent: g });
  box(0.03, 0.06, 0.03, M.paintDark, { pos: [0.05, -0.22, s * 0.03], r: 0.008, parent: g });
  // zawleczka zabezpieczająca
  cylinder(0.004, 0.06, M.steelRaw, { axis: 'z', pos: [0.045, 0, 0], seg: 8, parent: g });
  return g;
}

export const bodyBuilders = {
  ...dropSideBuilders,
  sciana_czolowa_uchylna: buildHingedEndWall,
  rama_klapy: buildFlapFrame,
  klapa_czolowa: buildFlap,
  zamkniecie_klapy: buildFlapLock,
};
