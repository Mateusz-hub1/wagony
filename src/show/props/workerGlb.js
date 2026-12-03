// Pracownik z gotowego modelu .glb (assets/models/pracownik.glb – „Worker”, autor Quaternius, licencja CC0 1.0,
// źródło i suma kontrolna w README, sekcja „Zasoby zewnętrzne”). Plik wczytywany dopiero w trybie pokazu.
// Model ma twarz, kask i kamizelkę, szkielet i animacje (m.in. Idle, Walk, Interact). Tu dokładamy:
//  - kamizelkę w kolorze odblaskowym; pasy kamizelki i kask (wspólny materiał w modelu) – jasne, odblaskowe,
//  - rękawice robocze na kościach nadgarstków,
//  - kucanie (zgięcie bioder i nóg ponad bieżącą animacją).
// Animacja jest funkcją czasu pokazu (pose(T)) – przewijanie i pauza działają tak jak reszta pokazu.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const HEIGHT = 1.78;       // wysokość postaci w pokazie (m) – SZACUNKOWE
const FADE = 0.35;         // przejście między animacjami (s)
const CLIPS = { idle: 'Idle_Neutral', walk: 'Walk', work: 'Interact', wave: 'Wave' };

let asset = null;
export function loadWorkerAsset() {
  asset ??= new GLTFLoader().loadAsync(new URL('./assets/models/pracownik.glb', document.baseURI).href);
  return asset;
}

const HIVIS = new THREE.Color(0xf2ff3a);   // kamizelka: żółć fluorescencyjna
const GLOVE = new THREE.MeshStandardMaterial({ color: 0x8c7a4a, roughness: 0.85 });

export async function createWorker({ shadows = true } = {}) {
  const gltf = await loadWorkerAsset();
  const model = cloneSkinned(gltf.scene);
  const root = new THREE.Group();
  root.name = 'pracownik';
  root.add(model);
  // skala do wysokości postaci, stopy na y = 0
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  const k = HEIGHT / (box.max.y - box.min.y);
  model.scale.multiplyScalar(k);
  model.position.y = -box.min.y * k;
  // materiały: własne kopie; kamizelka odblaskowa
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = shadows; o.receiveShadow = true;
    o.frustumCulled = false; // animowana siatka – granice z pozy spoczynkowej bywają za małe
    o.material = o.material.clone();
    // kask i pasy kamizelki mają w modelu wspólny materiał: jasny, odblaskowy (biały kask, srebrne pasy)
    if (o.material.name === 'Worker_Yellow') {
      o.material.color.set(0xe4e7e9);
      o.material.metalness = 0.35;
      o.material.roughness = 0.3;
    }
    if (o.material.name === 'Worker_Vest') {
      o.material.color.copy(HIVIS);
      o.material.emissive = new THREE.Color(0x283000);
      o.material.roughness = 0.6;
    }
  });
  // GLTFLoader usuwa kropki z nazw węzłów (Wrist.R → WristR)
  const bone = (n) => model.getObjectByName(n.replaceAll('.', ''));
  model.updateMatrixWorld(true);

  // dodatki przyczepione do kości (rozmiar w metrach mimo skali kości)
  const attach = (b, geo, mat, offset = [0, 0, 0]) => {
    const ws = b.getWorldScale(new THREE.Vector3()).x;
    const m = new THREE.Mesh(geo, mat);
    m.scale.setScalar(1 / ws);
    m.position.set(...offset.map((v) => v / ws));
    m.castShadow = shadows;
    b.add(m);
    return m;
  };
  // rękawice: na nadgarstkach, wzdłuż dłoni (od nadgarstka do środkowego palca)
  for (const side of ['L', 'R']) {
    const w = bone(`Wrist.${side}`), f = bone(`Middle2.${side}`);
    if (!w || !f) continue;
    const tip = w.worldToLocal(f.getWorldPosition(new THREE.Vector3()));
    const ws = w.getWorldScale(new THREE.Vector3()).x;
    const len = tip.length() * ws;                           // długość dłoni w metrach
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12).scale(0.13, len * 1.45, 0.085), GLOVE);
    glove.scale.setScalar(1 / ws);
    glove.position.copy(tip).multiplyScalar(0.62);
    glove.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().normalize());
    glove.castShadow = shadows;
    w.add(glove);
  }
  // animacje
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const [key, name] of Object.entries(CLIPS)) {
    const clip = gltf.animations.find((a) => a.name.endsWith(`|${name}`) || a.name === name);
    if (!clip) continue;
    const a = mixer.clipAction(clip);
    a.play();
    a.weight = 0;
    actions[key] = a;
  }
  const legs = ['UpperLeg.L', 'UpperLeg.R', 'LowerLeg.L', 'LowerLeg.R', 'Foot.L', 'Foot.R', 'Hips'].map(bone);
  const track = [{ t: -1e9, clip: 'idle' }];  // kolejne animacje: { t – początek (czas pokazu), clip }
  const crouchCh = [{ t: -1e9, k: 0 }];       // kucanie: { t, k } z płynnym przejściem
  const q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), tmpS = new THREE.Vector3();

  return {
    object: root,
    // zaplanuj animację od chwili t (czas pokazu, s)
    play(t, clip) { track.push({ t, clip }); track.sort((a, b) => a.t - b.t); },
    crouch(t, k) { crouchCh.push({ t, k }); crouchCh.sort((a, b) => a.t - b.t); },
    // poza w chwili T: bieżąca animacja (z przejściem z poprzedniej) + kucanie
    pose(T) {
      let i = 0;
      while (i < track.length - 1 && track[i + 1].t <= T) i++;
      const cur = track[i], prev = track[i - 1];
      const w = prev ? Math.min(1, (T - cur.t) / FADE) : 1;
      for (const [key, a] of Object.entries(actions)) {
        const d = a.getClip().duration;
        a.weight = key === cur.clip ? w : prev && key === prev.clip ? 1 - w : 0;
        const start = key === cur.clip ? cur.t : prev && key === prev.clip ? prev.t : 0;
        a.time = ((T - start) % d + d) % d;
      }
      mixer.update(0);
      // kucanie (0..1) ponad animacją: biodra niżej, uda do przodu, kolana zgięte
      let j = 0;
      while (j < crouchCh.length - 1 && crouchCh[j + 1].t <= T) j++;
      const c0 = crouchCh[j];
      const from = crouchCh[j - 1]?.k ?? 0;   // przejście 0,6 s od poprzedniej wartości
      const kk = THREE.MathUtils.lerp(from, c0.k, THREE.MathUtils.smoothstep(T - c0.t, 0, 0.6));
      if (kk > 0.001) {
        const [ulL, ulR, llL, llR, fL, fR, hips] = legs;
        for (const b of [ulL, ulR]) b?.quaternion.multiply(q.setFromAxisAngle(X, -1.3 * kk));
        for (const b of [llL, llR]) b?.quaternion.multiply(q.setFromAxisAngle(X, 2.1 * kk));
        for (const b of [fL, fR]) b?.quaternion.multiply(q.setFromAxisAngle(X, -0.8 * kk));
        // biodra niżej o ok. 0,42 m (przeliczone na jednostki kości)
        if (hips) hips.position.y -= (kk * 0.42) / hips.parent.getWorldScale(tmpS).y;
      }
    },
  };
}
