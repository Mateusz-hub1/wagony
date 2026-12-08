// Wagon Faccpp – SZKIELET etapu 16 (do rozbudowy: pudło / ostoja, hamulec, oznakowanie).
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
// Wymiary ze źródeł (pole "zrodla" w data/faccpp.json): długość ze zderzakami 11190 mm,
// rozstaw czopów skrętu 6650 mm. Pozostałe – SZACUNKOWE.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { dischargeBuilders } from '../components/wyladunek/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 3.325;   // pół rozstawu czopów skrętu
export const HALF_LEN = 4.975;  // lico belki czołowej (długość ze zderzakami / 2 − 0,62 m zderzaka)
const BUF_Y = 1.06;             // oś zderzaków – SZACUNKOWE

export function buildFaccpp() {
  const g = part('faccpp');
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // przykład wspólnego modułu etapu 16 (agent serii ustawia go na pudle / ostoi)
  slot(g, 'zsuwnia_srodkowa', { pos: [0.8, 0.85, 0], explode: [0, -0.4, 0] });
  slot(g, 'zsuwnia_boczna', { pos: [-0.8, 0.85, 0.75], explode: [0, -0.4, 0.6] });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...dischargeBuilders,
  ...coverBuilders,
  ...markingBuilders,
  faccpp: buildFaccpp,
};
