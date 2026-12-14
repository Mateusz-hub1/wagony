// Wagon Fcs (wagon samowyładowczy dwuosiowy z wyładunkiem bocznym dozowanym) – szkielet etapu 19: ostoja dwuosiowa, podwozie, hamulec,
// urządzenia cięgłowo-zderzakowe ze wspólnych modułów. Pudło, ładunek i oznakowanie – do dopisania.
// Układ: x wzdłuż wagonu (0 = środek), y w górę (0 = główka szyny), z w poprzek.
// Wymiary ze źródeł – patrz data/fcs.json (zrodla). Długość zderzaka 620 mm, wysokości ostoi,
// oś zderzaków – SZACUNKOWE (jak w innych wagonach).
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { drawGearBuilders } from '../components/ciegla_zderzaki/index.js';
import { airBrakeBuilders } from '../components/hamulec/index.js';
import { underframeBuilders, twoAxleFrameBuilders } from '../components/ostoja/index.js';
import { runningGearBuilders } from '../components/podwozie_dwuosiowe/index.js';
import { markingBuilders } from '../components/oznakowanie/index.js';

export const LEN = 9.64;           // długość ze zderzakami [m]
export const AXLE_X = 3.0;          // pół rozstawu osi [m]
export const HALF_LEN = 4.2;      // lico belki czołowej: LEN / 2 − 0,62 (długość zderzaka SZACUNKOWA)
export const UF_TOP = 1.2;        // góra ostoi – SZACUNKOWE
export const BUF_Y = 1.03;        // oś zderzaków i haka – SZACUNKOWE (jak Eaos)
// Ostoja dwuosiowa (src/components/ostoja/twoAxleFrame.js) – ostojnice nad widłami maźnicowymi
const FRAME = { half: HALF_LEN, rozstaw: 2 * AXLE_X, UF_TOP, EDGE_Z: 1.4, BUF_Y, sill: 1.4 }; // EDGE_Z – SZACUNKOWE

export function buildFcs() {
  const g = part('fcs');
  slot(g, 'ostoja', { explode: [0, 0.7, 0] });
  slot(g, 'podwozie', {});
  slot(g, 'ciegla_zderzaki_1', { pos: [HALF_LEN, BUF_Y, 0], explode: [2.0, 0, 0] });
  slot(g, 'ciegla_zderzaki_2', { pos: [-HALF_LEN, BUF_Y, 0], rot: [0, Math.PI, 0], explode: [-2.0, 0, 0] });
  slot(g, 'hamulec', { explode: [0, 0.1, 0] });
  return g;
}

export const builders = {
  ...y25Builders,
  ...drawGearBuilders,
  ...airBrakeBuilders,
  ...underframeBuilders,
  ...runningGearBuilders,
  ...markingBuilders,
  ...twoAxleFrameBuilders(FRAME, 'fcs'),
  fcs: buildFcs,
};
