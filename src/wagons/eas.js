// Wagon Eas – SZKIELET (etap 11): tylko wózki i wspólne ściany czołowe.
// Pełny model (pudło / podłoga, ostoja, podzespoły) dopisuje sesja tej serii – zmienia tylko ten plik i data/eas.json.
import { part, slot } from '../lib/geom.js';
import { y25Builders } from '../components/y25/index.js';
import { bodyBuilders } from '../components/pudlo/index.js';

export const PIVOT_X = 4.5; // pół rozstawu czopów skrętu (zob. data/wagons.json)

export function buildEas() {
  const g = part('eas');
  slot(g, 'pudlo', { explode: [0, 1.6, 0] });
  slot(g, 'wozek_1', { pos: [PIVOT_X, 0, 0], explode: [1.8, 0, 0] });
  slot(g, 'wozek_2', { pos: [-PIVOT_X, 0, 0], rot: [0, Math.PI, 0], explode: [-1.8, 0, 0] });
  return g;
}

// Pudło (szkielet): na razie tylko wspólne uchylne ściany czołowe (src/components/pudlo)
export function buildBody() {
  const g = part('pudlo');
  slot(g, 'sciana_czolowa_1', { explode: [0.9, 0, 0] });
  slot(g, 'sciana_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.9, 0, 0] });
  return g;
}

export const builders = {
  ...y25Builders,
  ...bodyBuilders,
  pudlo_eas: buildBody,
  eas: buildEas,
};
