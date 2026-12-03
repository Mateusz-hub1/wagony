// Scenariusz pokazu „Wymiana zestawu kołowego” (Eaos, wózek nr 1, serwis mobilny na bocznicy).
// Treść podpisów: data/pokazy/wymiana_zestawu.json (kroki po id). Tu tylko ruchy i kamera.
// Układ: x wzdłuż toru (wózek nr 1 po stronie +x), samochód z żurawiem po stronie +z.
// Czasy w krokach liczone od początku kroku (s). Położenia rekwizytów SZACUNKOWE.
import * as THREE from 'three';
import { Timeline } from '../player.js';
import { buildTerrain, GROUND_Y } from '../props/terrain.js';
import { buildHDS } from '../props/hds.js';
import { buildWheelsetProp } from '../props/wheelset.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Kolejność kroków (id jak w JSON). Kroki jeszcze niezbudowane są pomijane.
export const STEP_IDS = ['wstep', 'dojazd'];

// Położenie samochodu: oś kolumny żurawia przy końcu wagonu z wózkiem nr 1, na drodze wzdłuż toru
const TRUCK = { x: 9.6, z: 5.15, startX: -48 };

export async function setup({ viewer, find, builders }) {
  const scene = viewer.scene;
  const added = [];
  const add = (o) => { scene.add(o); added.push(o); return o; };
  const tl = new Timeline();

  // ---------- Teren i rekwizyty ----------
  add(buildTerrain({ length: 150 }));
  const hds = buildHDS();
  hds.object.position.set(TRUCK.startX, GROUND_Y + 0.02, TRUCK.z);
  add(hds.object);
  // nowy zestaw kołowy na skrzyni samochodu (na podkładkach) – ten sam builder co w wagonie
  const fresh = await buildWheelsetProp(find('wozek_1/zestaw_1'), builders, { worn: false });
  fresh.object.position.set(-3.5, hds.dims.bedY + 0.1 + 0.46, 0);
  hds.object.add(fresh.object);

  // ---------- Kanały ----------
  const truckX = tl.channel(TRUCK.startX, (x) => {
    hds.object.position.x = x;
    hds.roll(x - TRUCK.startX);
  }, 'samochód.x');
  const outrig = tl.channel([0, 0], ([o, l]) => hds.setOutriggers(o, l), 'podpory');
  // kogut: miga, gdy samochód jedzie i pracuje
  const beacon = hds.beacon.children.find((m) => m.material?.emissive && m.material.transparent);
  beacon.material = beacon.material.clone();
  tl.hooks.push((T) => { beacon.material.emissiveIntensity = 0.25 + 1.6 * Math.max(0, Math.sin(T * 7)); });

  // ---------- Krok 0: wstęp ----------
  tl.step('wstep', 5, (s) => {
    s.cam(0, { pos: V(-17, 8.5, 22), target: V(0, 1.2, 0), stop: true });
    s.cam(5, { pos: V(12, 2.8, 10), target: V(4.5, 0.9, 0.6) });
  });

  // ---------- Krok 1: dojazd samochodu i podpory ----------
  tl.step('dojazd', 12, (s) => {
    s.to(truckX, 0, 7.5, TRUCK.x, 'inOut');
    s.to(outrig, 8, 9.6, [1, 0]);
    s.to(outrig, 9.6, 11.2, [1, 1]);
    const x = (t) => s.valueAt(truckX, t);
    s.cam(2.5, { pos: V(15, 3.4, 13.5), target: V(x(2.5) + 2, 1.7, 5) });
    s.cam(5, { pos: V(16, 3.6, 13.5), target: V(x(5) + 2, 1.7, 5) });
    s.cam(7.5, { pos: V(16.5, 3.8, 13), target: V(TRUCK.x + 1, 1.6, 5) });
    s.cam(9.5, { pos: V(17, 4.8, 14.5), target: V(TRUCK.x - 1.5, 1.2, 4) });
    s.cam(12, { pos: V(16.5, 5.5, 16), target: V(TRUCK.x - 2.5, 1.0, 3), stop: true });
  });

  return {
    tl,
    dispose() {
      for (const o of added) {
        scene.remove(o);
        o.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
      }
    },
  };
}
