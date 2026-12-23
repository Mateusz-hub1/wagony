// Wagon testowy wspólnego podwozia dwuosiowego – tylko w trybie ?debug (data/wagony_testowe.json),
// nie ma go na liście wagonów. Prosta ostoja (ostojnice, belki czołowe, poprzecznice) z miejscami
// mocowania wideł, wsporników resorów i wieszaków belek hamulcowych; podwozie i hamulec ze wspólnych modułów.
// Wszystkie wymiary – SZACUNKOWE (wagon nie istnieje, służy do sprawdzania modułów).
import { M, part, slot, boxFromTo, merged, boxGeom } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { runningGearBuilders, BEAM_OFF } from '../components/podwozie_dwuosiowe/index.js';
import { LEG_Z } from '../components/podwozie_dwuosiowe/config.js';
import { bodyBuilders } from '../components/pudlo/index.js';
import { coverBuilders } from '../components/oslony/index.js';

const HALF_LEN = 4.5;       // lico belki czołowej (param.dlugosc hamulca = 9,0)
const AXLE_X = 3.0;         // pół rozstawu osi (param.rozstaw_osi = 6,0)
const Y_SOLE = 0.95;        // spód ostojnicy (param.y_ostojnicy podwozia)
const TOP = 1.25;           // góra ostoi
const WEB_Z = LEG_Z;        // środnik ostojnicy nad płaszczyzną wideł (ostojnica dopasowana do maźnic)

export function buildTestWagon() {
  const g = part('test_dwuosiowy');
  slot(g, 'ostoja', { explode: [0, 0.8, 0] });
  slot(g, 'podwozie', {});
  slot(g, 'hamulec', { explode: [0, 0.1, 0] });
  // wspólne części pudła etapu 19 (tylko do sprawdzenia): burty opuszczane, drzwi przesuwne, klapa
  slot(g, 'burta_boczna', { pos: [1.5, TOP - 0.035, 1.3], explode: [0, 0.15, 0.35], removeRot: [Math.PI / 2, 0, 0] });
  slot(g, 'burta_czolowa', { pos: [HALF_LEN + 0.09, TOP - 0.035, 0], // burta przed licem czołownicy (blacha i ramy nie wchodzą w belkę) – SZACUNKOWE
    explode: [0.4, 0.2, 0], removeRot: [0, 0, -Math.PI / 2] });
  slot(g, 'drzwi', { pos: [-1.5, TOP + 0.1, -1.25], rot: [0, Math.PI, 0], explode: [0, 0, -0.4], openMove: [2.5, 0, 0] });
  slot(g, 'prowadnice_drzwi', { pos: [-1.5, TOP + 0.1, -1.25], rot: [0, Math.PI, 0], explode: [0, 0.3, -0.3] });
  slot(g, 'klapa', { pos: [2.5, TOP + 1.6, -1.25], rot: [0, Math.PI, 0], explode: [0, 0, -0.3], removeRot: [-1.0, 0, 0] });
  return g;
}

// Ostoja: ostojnice (ceownik: środnik + półki na zewnątrz), belki czołowe, poprzecznice
export function buildTestFrame() {
  const g = part('ostoja');
  const P = M.paintBody, geoms = [];
  for (const s of [1, -1]) {
    const z = (a, b) => [s * a, s * b].sort((p, q) => p - q);
    geoms.push(boxGeom(2 * HALF_LEN, TOP - Y_SOLE, 0.012, [0, (TOP + Y_SOLE) / 2, s * WEB_Z]));
    for (const y of [Y_SOLE + 0.007, TOP - 0.007]) {
      const [z0, z1] = z(WEB_Z - 0.006, 1.2);
      geoms.push(boxGeom(2 * HALF_LEN, 0.014, z1 - z0, [0, y, (z0 + z1) / 2]));
    }
  }
  // belki czołowe
  for (const s of [1, -1]) geoms.push(boxGeom(0.2, TOP - 0.95, 2.4, [s * (HALF_LEN - 0.1), (TOP + 0.95) / 2, 0]));
  // poprzecznice: zwykłe (spód 1,05 – mocowanie hamulca) i nad belkami hamulcowymi (do spodu ostojnicy)
  for (const x of [-1.6, -0.7, 0.8, 1.6]) geoms.push(boxGeom(0.1, TOP - 1.05, 2 * WEB_Z - 0.012, [x, (TOP + 1.05) / 2, 0]));
  for (const s of [1, -1]) geoms.push(boxGeom(0.12, TOP - Y_SOLE, 2 * WEB_Z - 0.012, [s * (AXLE_X - BEAM_OFF), (TOP + Y_SOLE) / 2, 0]));
  merged(geoms, P, { parent: g });
  // pomost (blacha podłogi)
  boxFromTo([-HALF_LEN, HALF_LEN], [TOP, TOP + 0.006], [-1.2, 1.2], M.steelRaw, { parent: g });
  return g;
}

export const builders = {
  ...y25Builders,
  ...airBrakeBuilders,
  ...runningGearBuilders,
  ...bodyBuilders,
  ...coverBuilders,
  test_dwuosiowy: buildTestWagon,
  ostoja_test_dwuosiowy: buildTestFrame,
};
