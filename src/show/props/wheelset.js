// Zestaw kołowy jako rekwizyt pokazu (nowy albo stary), budowany tym samym builderem co w wagonie
// (wspólny moduł src/components/y25) – bez kopiowania kodu. Zmienia się tylko wygląd materiałów:
//  nowy  – czysta farba osi, bez zabrudzeń, błyszcząca powierzchnia toczna,
//  stary – przyciemniony, z nalotem rdzy i smaru, zmatowiała powierzchnia toczna.
import * as THREE from 'three';
import { buildModel } from '../../engine/partRegistry.js';
import { noPick } from './common.js';

// Kopia węzła drzewa (bez obiektów 3D) – osobny model z tych samych danych
function cloneNode(n, parent = null) {
  const c = { ...n, parent, object: null, meshes: null, children: [], exploded: false, hidden: false, removed: false, lazy: false };
  c.path = parent ? `${parent.path}/${n.id}` : `pokaz_${n.id}`;
  c.children = n.children.map((ch) => cloneNode(ch, c));
  return c;
}

const RUST = new THREE.Color(0x4a2a17);
const GRIME = new THREE.Color(0x2a2520);

// Wygląd zużytego zestawu (brud, nalot rdzy, mniej połysku) – także dla zestawu w wagonie
export function weatherObject(obj) {
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    m.color.lerp(m.metalness > 0.8 && m.roughness < 0.3 ? GRIME : RUST, m.metalness > 0.8 ? 0.35 : 0.3);
    m.roughness = Math.min(1, m.roughness + 0.2);
  });
}

export async function buildWheelsetProp(node, builders, { worn = false } = {}) {
  const copy = cloneNode(node);
  const obj = await buildModel(copy, builders, { lazy: false });
  if (worn) weatherObject(obj); // stary: brud i nalot rdzy, mniej połysku
  else obj.traverse((o) => {
    if (!o.isMesh) return;
    // nowy: bez zabrudzeń z kolorów wierzchołków
    o.material.vertexColors = false;
    o.material.color.offsetHSL(0, 0, 0.03);
    o.material.needsUpdate = true;
  });
  obj.name = worn ? 'zestaw_stary' : 'zestaw_nowy';
  noPick(obj);
  return { object: obj, node: copy };
}
