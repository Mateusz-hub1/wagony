// Wagon Facns – SZKIELET etapu 16 (do rozbudowy: pudło / ostoja, hamulec, oznakowanie).
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
// Wymiary ze źródeł (pole "zrodla" w data/facns.json): długość ze zderzakami 16000 mm,
// rozstaw czopów skrętu 10960 mm. Pozostałe – SZACUNKOWE.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { dischargeBuilders } from '../components/wyladunek/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 5.48;   // pół rozstawu czopów skrętu
export const HALF_LEN = 7.38;  // lico belki czołowej (długość ze zderzakami / 2 − 0,62 m zderzaka)
const BUF_Y = 1.06;             // oś zderzaków – SZACUNKOWE

export function buildFacns() {
  const g = part('facns');
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // przykład wspólnego modułu etapu 16 (agent serii ustawia go na pudle / ostoi)
  slot(g, 'zsuwnia_1', { pos: [0, 0.95, 0.9], explode: [0, -0.4, 0.6] });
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
  facns: buildFacns,
};
