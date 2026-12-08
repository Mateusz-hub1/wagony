// Wagon Sggmrss 90' – SZKIELET etapu 17 (do rozbudowy: ostoje członów, zaczepy 20'/30'/40'/45',
// przegub, hamulec, oznakowanie).
// Układ wagonu: x wzdłuż (0 = oś przegubu, czop wózka środkowego), y w górę (0 = główka szyny), z w poprzek.
// Wymiary ze źródeł (pole "zrodla" w data/sggmrss.json): długość ze zderzakami 29 590 mm,
// odległość czopów wózków 12 025 mm (skrajny – środkowy), wózki Y25. Pozostałe – SZACUNKOWE.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { cargoBuilders } from '../components/ladunek/index.js';
import { articulationBuilders } from '../components/przegub/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 12.025;  // czop wózka skrajnego od osi przegubu
export const END_X = 14.175;    // lico belki czołowej (29 590 / 2 − 0,62 m zderzaka)
const BUF_Y = 1.06;             // oś zderzaków – SZACUNKOWE

export function buildSggmrss() {
  const g = part('sggmrss');
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [0, 0, 0], explode: [0, -0.6, 0] });
  slot(g, 'wozek_3', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [END_X, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-END_X, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...cargoBuilders,
  ...articulationBuilders,
  ...markingBuilders,
  sggmrss: buildSggmrss,
};
