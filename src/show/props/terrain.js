// Teren pokazu: bocznica w terenie – dłuższy tor z podsypką, grunt i droga technologiczna
// z tłucznia wzdłuż toru (dla samochodu z żurawiem). Oszczędnie, w stylu atlasu: bez drzew i budynków.
// Wymiary SZACUNKOWE.
import * as THREE from 'three';
import { buildTrack } from '../../lib/track.js';
import { grunge } from '../../lib/materials.js';
import { noPick } from './common.js';

export const GROUND_Y = -0.45;      // poziom gruntu (spód podsypki, jak w scene.js)
export const ROAD = { z: [3.1, 7.2], y: GROUND_Y + 0.02 };

export function buildTerrain({ length = 70, dark = false } = {}) {
  const g = new THREE.Group();
  g.name = 'teren';
  const track = buildTrack(length);
  // w motywie ciemnym tor przyciemniony tak samo jak w zwykłym widoku (scene.js, applyTrackTone)
  if (dark) track.traverse((o) => { if (o.isMesh) { o.material.color.multiplyScalar(0.5); o.material.envMapIntensity = 0.6; } });
  g.add(track);

  const tex = (repeat) => {
    if (!grunge.map) return {};
    const map = grunge.map.clone(); map.repeat.set(repeat, repeat); map.needsUpdate = true;
    const rough = grunge.rough.clone(); rough.repeat.set(repeat, repeat); rough.needsUpdate = true;
    return { map, roughnessMap: rough };
  };
  // grunt (ubita ziemia z trawą – matowy, szarozielony)
  const soil = new THREE.MeshStandardMaterial({ color: dark ? 0x3c3e34 : 0x5f6150, roughness: 1, metalness: 0, ...tex(220) });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), soil);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y - 0.002;
  ground.receiveShadow = true;
  g.add(ground);
  // droga technologiczna z tłucznia
  const gravel = new THREE.MeshStandardMaterial({ color: dark ? 0x5c5950 : 0x8b8678, roughness: 1, metalness: 0, ...tex(30) });
  const w = ROAD.z[1] - ROAD.z[0];
  const road = new THREE.Mesh(new THREE.BoxGeometry(length, 0.04, w), gravel);
  road.position.set(0, ROAD.y - 0.02, (ROAD.z[0] + ROAD.z[1]) / 2);
  road.receiveShadow = true;
  g.add(road);
  // pas pobocza między podsypką a drogą (lekko wyżej niż grunt)
  const verge = new THREE.Mesh(new THREE.BoxGeometry(length, 0.02, ROAD.z[0] - 2.4), new THREE.MeshStandardMaterial({ color: dark ? 0x4a483f : 0x6e6b5e, roughness: 1, ...tex(30) }));
  verge.position.set(0, GROUND_Y + 0.008, (2.4 + ROAD.z[0]) / 2);
  verge.receiveShadow = true;
  g.add(verge);
  noPick(g);
  return g;
}
