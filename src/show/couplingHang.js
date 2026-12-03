// Zawieszenie sprzęgu śrubowego na wieszaku przy belce czołowej (pokaz, krok 2).
// Wieszak to rekwizyt pokazu (płaskownik z haczykiem opuszczony spod belki czołowej, od strony
// bez sprzęgu hamulcowego) – w drzewie części atlasu go nie ma. Wymiary i położenie SZACUNKOWE.
// Układ: urządzenia cięgłowo-zderzakowe jednego końca (początek na licu belki czołowej w osi
// zderzaków, +x na zewnątrz) – tak jak w src/components/ciegla_zderzaki.
import * as THREE from 'three';
import { PIN_X } from '../components/ciegla_zderzaki/coupling.js';
import { M, P, mesh, noPick } from './props/common.js';
import { boxFromTo, rodGeom } from '../lib/geom.js';

const BEAM_BOTTOM = -0.19;                 // spód belki czołowej względem osi zderzaków (Eaos)
// punkt zaczepu kabłąka na wieszaku: ok. 0,83 m od sworznia (długość sprzęgu do łuku kabłąka)
export const HANGER = new THREE.Vector3(PIN_X, -0.55, -0.62);

// Obrót sprzęgu (w układzie złożenia) – oś sprzęgu od sworznia do wieszaka
export function hungQuaternion() {
  const d = HANGER.clone().sub(new THREE.Vector3(PIN_X, 0, 0)).normalize();
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d);
}

// Wieszak: płytka przyspawana do spodu belki, płaskownik w dół, haczyk na końcu
export function buildCouplingHanger() {
  const g = new THREE.Group();
  g.name = 'wieszak_sprzegu';
  const z = HANGER.z, x0 = 0.02, x1 = 0.06;
  boxFromTo([-0.06, x1], [BEAM_BOTTOM - 0.012, BEAM_BOTTOM], [z - 0.05, z + 0.05], P.chassis, { r: 0.003, parent: g });
  boxFromTo([x0, x1], [HANGER.y + 0.03, BEAM_BOTTOM - 0.01], [z - 0.025, z + 0.025], P.chassis, { r: 0.004, parent: g });
  // haczyk: zagięty pręt wychodzący na zewnątrz (+x), kabłąk opiera się na nim od góry
  mesh(rodGeom([x1, HANGER.y + 0.05, z], [x1 + 0.07, HANGER.y + 0.02, z], 0.012), M.steelRaw, { parent: g });
  mesh(rodGeom([x1 + 0.07, HANGER.y + 0.02, z], [x1 + 0.08, HANGER.y + 0.07, z], 0.012), M.steelRaw, { parent: g });
  noPick(g);
  return g;
}
