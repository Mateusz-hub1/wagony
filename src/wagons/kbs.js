// Wagon Kbs (dwuosiowa platforma z kłonicami i opuszczanymi burtami) – nadwozie (podłoga, burty
// boczne i czołowe, kłonice), ostoja dwuosiowa i rozmieszczenie wspólnych podzespołów.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Wymiary ze źródeł (zob. pole "zrodla" w data/kbs.json):
//   Rail Cargo – karta techniczna Kbs, typ 3340–3341 (05.2019): rozstaw osi 8 000 mm, długość ze
//   zderzakami 13 860 mm, tara 12,80 (13,10 z hamulcem ręcznym) t, długość ładunkowa 12 500 mm,
//   szerokość ładunkowa 2 770 mm, wysokość burt 440 mm, wysokość kłonic 2 030 mm, wysokość podłogi
//   1 238 mm nad główką szyny, wysokość ładunkowa 3 270 mm (= 1 238 + 2 030), 12 kłonic zdejmowanych.
// Lico belki czołowej: 13 860 / 2 − 620 mm (długość zderzaka z buffer.js – tam SZACUNKOWA) = 6 310 mm.
// Pozostałe wymiary (grubość desek podłogi, liczba i podział burt, profile, zawiasy, zamknięcia,
// kieszenie kłonic, położenie koła hamulca ręcznego) – SZACUNKOWE.
import { M, part, slot, merged, boxGeom, cylinder, rivets } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, twoAxleFrameBuilders } from '../components/ostoja/index.js';
import { runningGearBuilders } from '../components/podwozie_dwuosiowe/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { bodyBuilders } from '../components/pudlo/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const LEN = 13.86;           // długość ze zderzakami [m]
export const AXLE_X = 4.0;          // pół rozstawu osi [m]
export const HALF_LEN = 6.31;       // lico belki czołowej: LEN / 2 − 0,62 (długość zderzaka SZACUNKOWA)
export const BUF_Y = 1.03;          // oś zderzaków i haka – SZACUNKOWE (jak Eaos)
export const FLOOR_Y = 1.238;       // góra podłogi (karta Rail Cargo: 1 238 mm)
export const UF_TOP = 1.175;        // góra ostoi = spód desek (deski 63 mm – SZACUNKOWE)
const IN_X = 6.25;                  // pół długości ładunkowej (12 500 mm)
const IN_Z = 1.385;                 // pół szerokości ładunkowej (2 770 mm)
const EDGE_Z = IN_Z;                // zewnętrzna ściana belki krawędziowej ostoi = brzeg podłogi
// Ostoja dwuosiowa (src/components/ostoja/twoAxleFrame.js) – ostojnice nad widłami maźnicowymi,
// belka krawędziowa na wspornikach pod szerokim pudłem
const FRAME = { half: HALF_LEN, rozstaw: 2 * AXLE_X, UF_TOP, EDGE_Z, BUF_Y, sill: true };

// Burty boczne (SZACUNKOWE): 7 na stronę, między nimi szczeliny z kłonicami (6 kłonic na stronę)
const N_SIDE = 7;
const GAP = 0.19;                   // szczelina między burtami (miejsce na kłonicę)
const GLEB = 0.1;                   // wewnętrzna blacha burty bocznej – odległość od osi zawiasów (do środka)
const HINGE_Y = FLOOR_Y - 0.03;     // oś zawiasów burt (bocznych i czołowych); spód burty 25 mm niżej = 1,183 m
const HINGE_Z = IN_Z + 0.002 + GLEB;       // oś zawiasów burt bocznych w poprzek
const PX = IN_X - 0.005;            // skrajny koniec burt bocznych
const PL = (2 * PX - (N_SIDE - 1) * GAP) / N_SIDE; // długość jednej burty
const PITCH = PL + GAP;
const panelX = (i) => -PX + PL / 2 + i * PITCH;    // środek burty i (0..6)
const HINGE_DX = 0.6;               // zawiasy: środek burty ± 0,6 m (domyślne w dropSide.js)
// Burty czołowe: oś zawiasów tuż przed licem belki czołowej, blacha od strony ładunku
const END_HX = HALF_LEN - 0.005;
const END_GLEB = 0.06;              // blacha burty czołowej – 12,49 m między blachami (≈ 12,5 m ładunkowej)
const END_HZ = 0.45;                // zawiasy burty czołowej ± z (domyślne w dropSide.js)
// Kłonice: kieszenie na zewnętrznej ścianie belki krawędziowej, górna krawędź kieszeni równo z ostoją
const STAKE_X = Array.from({ length: N_SIDE - 1 }, (_, k) => panelX(k) + PITCH / 2);
const POCKET_Y = UF_TOP;

export function buildKbs() {
  const g = part('kbs');
  slot(g, 'nadwozie', { explode: [0, 1.3, 0] });
  slot(g, 'ostoja', { explode: [0, 0.5, 0] });
  slot(g, 'podwozie', {});
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.0, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.0, 0, 0] });
  slot(g, 'hamulec', { explode: [0, -0.15, 0] });
  // oznakowanie – położenia w data/kbs.json (znaki boczne na belce krawędziowej, pod burtami)
  slot(g, 'oznakowanie', {});
  return g;
}

// ======================= NADWOZIE =======================

export function buildBody() {
  const g = part('nadwozie');
  slot(g, 'podloga', { explode: [0, 0.35, 0] });
  slot(g, 'ucha_zawiasow', { explode: [0, 0.15, 0] });
  slot(g, 'burty_1', { explode: [0, 0.25, 0.9] });
  slot(g, 'burty_2', { rot: [0, Math.PI, 0], explode: [0, 0.25, -0.9] });
  // burty czołowe opuszczane do poziomu (obrót o 90° wokół zawiasu przed belką czołową)
  slot(g, 'burta_czolowa_1', { pos: [END_HX, HINGE_Y, 0], explode: [0.9, 0.3, 0], removeRot: [0, 0, -Math.PI / 2] });
  slot(g, 'burta_czolowa_2', { pos: [-END_HX, HINGE_Y, 0], rot: [0, Math.PI, 0], explode: [-0.9, 0.3, 0], removeRot: [0, 0, -Math.PI / 2] });
  slot(g, 'klonice_1', { explode: [0, 0.6, 1.0] });
  slot(g, 'klonice_2', { rot: [0, Math.PI, 0], explode: [0, 0.6, -1.0] });
  return g;
}

// Podłoga: deski w poprzek wagonu (źródło nie podaje materiału – typowa podłoga platform UIC,
// SZACUNKOWE), przykręcone do ostojnic, poprzecznic i belki krawędziowej łbami grzybkowymi.
export function buildFloor() {
  const g = part('podloga');
  const n = 83;                          // liczba desek (SZACUNKOWE – szerokość deski ok. 150 mm)
  const pitch = (2 * IN_X) / n;
  const w = pitch - 0.004;               // szczelina między deskami 4 mm
  const t = FLOOR_Y - UF_TOP;
  const light = [], dark = [], heads = [];
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    const x = -IN_X + pitch / 2 + i * pitch;
    const pg = boxGeom(w, t - rnd() * 0.002, 2 * IN_Z, [x, UF_TOP + t / 2 - 0.001, 0], 0.004);
    (i % 9 === 4 || rnd() < 0.08 ? dark : light).push(pg);
    for (const z of [-1.31, -0.88, -0.14, 0.14, 0.88, 1.31]) heads.push({ pos: [x, FLOOR_Y - 0.001, z], dir: [0, 1, 0] });
  }
  merged(light, M.wood, { parent: g });
  merged(dark, M.woodWorn, { parent: g });
  rivets(heads, 0.013, M.bolt, { parent: g });
  return g;
}

// Zespół burt jednej strony (strona +z; druga obrócona o 180°). burta_1 – przy końcu +x.
export function buildSideGroup(node) {
  const g = part('burty_boczne');
  for (const ch of node.children) {
    const i = Number(ch.id.split('_').pop()) - 1;
    slot(g, ch.id, { pos: [panelX(N_SIDE - 1 - i), HINGE_Y, HINGE_Z], explode: [0, 0.15, 0.35], removeRot: [Math.PI / 2, 0, 0] });
  }
  return g;
}

// Zespół kłonic jednej strony: kieszeń na ścianie belki krawędziowej, słupek zdejmowany do góry
export function buildStakeGroup(node) {
  const g = part('klonice');
  node.children.forEach((ch, i) => slot(g, ch.id, { pos: [STAKE_X[i], POCKET_Y, EDGE_Z], explode: [0, 0.2, 0.3] }));
  return g;
}

// Ucha zawiasów burt: płytki z otworem przyspawane do belki krawędziowej (burty boczne) i do
// belek czołowych (burty czołowe), ze sworzniami. Początek wagonu. Kolanka zawiasów są na burtach.
export function buildHingeLugs() {
  const g = part('ucha_zawiasow');
  const lugs = [], pins = [];
  const t = 0.012, dx = 0.066;           // grubość ucha i odległość od środka kolanka (kolanko ±0,055)
  const y0 = UF_TOP - 0.07, y1 = HINGE_Y + 0.028;
  // burty boczne: ucho od ściany belki krawędziowej do osi zawiasu (obie strony wagonu)
  for (const s of [1, -1]) for (let i = 0; i < N_SIDE; i++) for (const hx of [-HINGE_DX, HINGE_DX]) {
    const x0 = panelX(i) + hx;
    for (const e of [-1, 1]) {
      lugs.push(boxGeom(t, y1 - y0, HINGE_Z + 0.028 - EDGE_Z - 0.001, [x0 + e * dx, (y0 + y1) / 2, s * (EDGE_Z + 0.001 + HINGE_Z + 0.028) / 2], 0.003));
      pins.push({ pos: [x0 + e * (dx + 0.011), HINGE_Y, s * HINGE_Z], dir: [e, 0, 0] });
    }
  }
  // burty czołowe: ucho od belki czołowej (nad półką górną) do osi zawiasu
  for (const s of [1, -1]) for (const hz of [-END_HZ, END_HZ]) for (const e of [-1, 1]) {
    const z0 = hz + e * dx, xa = HALF_LEN - 0.1, xb = END_HX + 0.028;
    lugs.push(boxGeom(xb - xa, y1 - UF_TOP, t, [s * (xa + xb) / 2, (UF_TOP + y1) / 2, z0], 0.003));
    pins.push({ pos: [s * END_HX, HINGE_Y, z0 + e * 0.011], dir: [0, 0, e] });
  }
  merged(lugs, M.paintDark, { parent: g });
  // sworznie (łby z obu stron ucha) – krótkie walce
  for (const p of pins) {
    const [px, py, pz] = p.pos, [dxp, , dzp] = p.dir;
    cylinder(0.011, 0.016, M.steelRaw, { axis: dxp ? 'x' : 'z', pos: [px, py, pz], seg: 10, parent: g });
  }
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...runningGearBuilders,
  ...cargoBuilders,
  ...bodyBuilders,
  ...markingBuilders,
  ...twoAxleFrameBuilders(FRAME, 'kbs'),
  kbs: buildKbs,
  nadwozie_kbs: buildBody,
  podloga_kbs: buildFloor,
  burty_boczne_kbs: buildSideGroup,
  klonice_kbs: buildStakeGroup,
  ucha_zawiasow_kbs: buildHingeLugs,
};
