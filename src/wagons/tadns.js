// Wagon Tadns – SZKIELET etapu 17 (do rozbudowy: pudło z lejami, ostoja, pomosty, zsuwnie,
// dach wahliwy, hamulec, oznakowanie).
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
// Wymiary ze źródeł (pole "zrodla" w data/tadns.json): długość ze zderzakami 21 640 mm,
// rozstaw czopów skrętu 16 600 mm, wysokość 4 260 mm, otwór ładunkowy 16 800 × 1 200 mm,
// dolna krawędź zsuwni stałych 720 mm, ruchomych 385 mm nad główką szyny. Pozostałe – SZACUNKOWE.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { dischargeBuilders } from '../components/wyladunek/index.js';
import { roofBuilders } from '../components/dach/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 8.3;     // pół rozstawu czopów skrętu (16 600 / 2)
export const HALF_LEN = 10.2;   // lico belki czołowej (21 640 / 2 − 0,62 m zderzaka)
const BUF_Y = 1.06;             // oś zderzaków – SZACUNKOWE

export function buildTadns() {
  const g = part('tadns');
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // przykład wspólnego modułu etapu 17: dach wahliwy – części w układzie wagonu, gniazdo bez
  // przesunięcia z openMove [0, 0, 0] (ruch robi moduł)
  slot(g, 'dach', { explode: [0, 1.2, 0], openMove: [0, 0, 0] });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...dischargeBuilders,
  ...roofBuilders,
  ...markingBuilders,
  tadns: buildTadns,
};
