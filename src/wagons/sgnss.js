// Wagon Sgnss – SZKIELET (etap 11): tylko wózki.
// Pełny model (pudło / podłoga, ostoja, podzespoły) dopisuje sesja tej serii – zmienia tylko ten plik i data/sgnss.json.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';

export const PIVOT_X = 6.9; // pół rozstawu czopów skrętu (zob. data/wagons.json)

export function buildSgnss() {
  const g = part('sgnss');
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  return g;
}

export const builders = {
  ...y25Builders,
  sgnss: buildSgnss,
};
