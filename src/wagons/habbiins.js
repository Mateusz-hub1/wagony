// Wagon Habbiins – SZKIELET etapu 17 (do rozbudowy: ostoja, podłoga, ściany czołowe, dach, słupy
// środkowe, ściany przesuwne i przegrody, hamulec, oznakowanie).
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
// Wymiary ze źródeł (pole "zrodla" w data/habbiins.json): długość ze zderzakami 23 264 mm,
// rozstaw czopów skrętu 17 724 mm, podłoga 1 200 mm nad główką szyny, wysokość 4 265 mm.
// Pozostałe – SZACUNKOWE.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders } from '../components/ostoja/index.js';
import { coverBuilders } from '../components/oslony/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const PIVOT_X = 8.862;   // pół rozstawu czopów skrętu (17 724 / 2)
export const HALF_LEN = 11.012; // lico belki czołowej (23 264 / 2 − 0,62 m zderzaka)
const BUF_Y = 1.06;             // oś zderzaków – SZACUNKOWE

export function buildHabbiins() {
  const g = part('habbiins');
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.6, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.6, 0, 0] });
  // przykład wspólnego modułu etapu 17 (agent serii ustawia ściany na pudle): ściana przesuwna
  // strony 1, połowa +x – gniazdo z openMove [0, 0, 0], ruch robi moduł (onOpen)
  slot(g, 'prowadnice_1', { explode: [0, 0, 0.8] });
  slot(g, 'sciana_przesuwna_1_1', { pos: [5.55, 1.3, 1.4], explode: [0, 0, 1.2], openMove: [0, 0, 0] });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...coverBuilders,
  ...markingBuilders,
  habbiins: buildHabbiins,
};
