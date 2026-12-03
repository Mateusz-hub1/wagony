// Pracownik z gotowego modelu .glb (assets/models/pracownik.glb – „Worker”, autor Quaternius, licencja CC0 1.0,
// źródło i suma kontrolna w README, sekcja „Zasoby zewnętrzne”). Plik wczytywany dopiero w trybie pokazu.
// Model ma twarz, kask i kamizelkę, szkielet i animacje (używamy Idle_Neutral i Walk). Tu dokładamy:
//  - gładkie cieniowanie (wierzchołki połączone, normalne przeliczone – bez widocznych płaskich trójkątów),
//  - rękawice robocze: dłonie przebarwione (wierzchołki przypisane do kości dłoni i palców),
//  - kamizelkę w kolorze odblaskowym; pasy kamizelki i kask (wspólny materiał w modelu) – jasne, odblaskowe,
//  - sięganie rękami do punktu (IK dwóch odcinków: ramię i przedramię) – przy kurku, klinie, dźwigni,
//  - kucanie (zgięcie bioder i nóg ponad bieżącą animacją).
// Animacja jest funkcją czasu pokazu (pose(T)) – przewijanie i pauza działają tak jak reszta pokazu.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const HEIGHT = 1.78;       // wysokość postaci w pokazie (m) – SZACUNKOWE
const FADE = 0.35;         // przejście między animacjami (s)
const REACH_FADE = 0.5;    // włączanie / wyłączanie sięgania (s)
const CLIPS = { idle: 'Idle_Neutral', walk: 'Walk' };
const HIVIS = new THREE.Color(0xf2ff3a);   // kamizelka: żółć fluorescencyjna
const GLOVE = new THREE.Color(0x6f6338);   // rękawice robocze (oliwkowo-brązowe)
const HAND_BONE = /^(Wrist|Index|Middle|Ring|Pinky|Thumb)/;

let asset = null;
export function loadWorkerAsset() {
  asset ??= new GLTFLoader().loadAsync(new URL('./assets/models/pracownik.glb', document.baseURI).href).then(prepare);
  return asset;
}

// Raz dla wczytanego modelu (geometria jest wspólna dla wszystkich kopii postaci)
function prepare(gltf) {
  gltf.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    // gładkie cieniowanie: łączymy wierzchołki o tym samym położeniu (normalne usunięte przed łączeniem)
    const g = o.geometry.clone();
    g.deleteAttribute('normal');
    const merged = mergeVertices(g, 1e-7);
    merged.computeVertexNormals();
    o.geometry = merged;
    // dłonie w kolorze rękawic: kolory wierzchołków (materiał biały, kolor skóry w wierzchołkach)
    if (o.material.name === 'Skin') {
      const skin = o.material.color.clone();
      const idx = merged.attributes.skinIndex, wgt = merged.attributes.skinWeight;
      const col = new Float32Array(idx.count * 3);
      for (let i = 0; i < idx.count; i++) {
        let hand = 0;
        for (let k = 0; k < 4; k++) if (HAND_BONE.test(o.skeleton.bones[idx.getComponent(i, k)]?.name ?? '')) hand += wgt.getComponent(i, k);
        const c = hand > 0.5 ? GLOVE : skin;
        col.set([c.r, c.g, c.b], i * 3);
      }
      merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
      o.material.color.set(0xffffff);
      o.material.vertexColors = true;
    }
  });
  return gltf;
}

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
    o.material.flatShading = false;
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
  const legs = ['UpperLeg.L', 'UpperLeg.R', 'LowerLeg.L', 'LowerLeg.R', 'Foot.L', 'Foot.R', 'Hips', 'Abdomen'].map(bone);
  const arms = { L: ['UpperArm.L', 'LowerArm.L', 'Wrist.L'].map(bone), R: ['UpperArm.R', 'LowerArm.R', 'Wrist.R'].map(bone) };
  // długość uda (≈ goleni) w metrach – do obniżenia bioder przy kucaniu
  const LEG = legs[0] && legs[2] ? legs[0].getWorldPosition(new THREE.Vector3()).distanceTo(legs[2].getWorldPosition(new THREE.Vector3())) : 0.42;
  const baseY = model.position.y;
  const LATERAL = new THREE.Vector3(1, 0, 0);   // oś poprzeczna postaci (przód = +z, lewa strona = +x modelu)
  const qw = new THREE.Quaternion(), qp = new THREE.Quaternion(), tmpS = new THREE.Vector3(), q = new THREE.Quaternion();

  // kości zmieniane przez kucanie i sięganie – przed każdą pozą wracają do pozy spoczynkowej
  // (nie wszystkie mają klucze w animacjach, np. Abdomen – bez tego zmiany by się sumowały z klatki na klatkę)
  const touched = [...legs, ...arms.L, ...arms.R].filter(Boolean).map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone() }));
  const track = [{ t: -1e9, clip: 'idle' }];  // kolejne animacje: { t – początek (czas pokazu), clip }
  const crouchCh = [{ t: -1e9, k: 0 }];       // kucanie: { t, k } z płynnym przejściem
  const reaches = [];                          // sięganie: { t0, t1, side: 'L'|'R'|'both', target }

  // obrót kości tak, żeby jej dziecko (child) znalazło się w kierunku punktu "to" (świat)
  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  function aim(b, child, to) {
    const p = wp(b);
    const cur = wp(child).sub(p).normalize(), des = to.clone().sub(p).normalize();
    const qWorld = new THREE.Quaternion().setFromUnitVectors(cur, des);
    const pq = b.parent.getWorldQuaternion(qp).clone();
    const local = pq.clone().invert().multiply(qWorld).multiply(pq);
    b.quaternion.premultiply(local);
    b.updateMatrixWorld(true);
  }
  // IK ręki: łokieć z twierdzenia cosinusów (w dół i na zewnątrz), potem ramię i przedramię
  function reachArm(side, target, w) {
    const [up, low, wrist] = arms[side];
    if (!up || !low || !wrist) return;
    const q0 = up.quaternion.clone(), q1 = low.quaternion.clone();
    const S = wp(up), E = wp(low), W = wp(wrist);
    const l1 = S.distanceTo(E), l2 = E.distanceTo(W);
    const d = target.clone().sub(S);
    const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
    d.normalize();
    const rq = root.getWorldQuaternion(qw).clone();
    const out = LATERAL.clone().multiplyScalar(side === 'L' ? 1 : -1).applyQuaternion(rq);
    const pole = new THREE.Vector3(0, -1, 0).addScaledVector(out, 0.7).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(rq), 0.3);
    const n = pole.sub(d.clone().multiplyScalar(pole.dot(d))).normalize();
    const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
    const elbow = S.clone().addScaledVector(d, l1 * cosA).addScaledVector(n, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
    aim(up, low, elbow);
    aim(low, wrist, S.clone().addScaledVector(d, dist));
    // płynne włączanie: między pozą z animacji a pozą sięgania
    up.quaternion.copy(q0.slerp(up.quaternion, w));
    low.quaternion.copy(q1.slerp(low.quaternion, w));
    up.updateMatrixWorld(true);
  }

  return {
    object: root,
    // zaplanuj animację od chwili t (czas pokazu, s): 'idle' | 'walk'
    play(t, clip) { track.push({ t, clip }); track.sort((a, b) => a.t - b.t); },
    crouch(t, k) { crouchCh.push({ t, k }); crouchCh.sort((a, b) => a.t - b.t); },
    // sięganie od t0 do t1 do punktu (Vector3 albo funkcja czasu pokazu → Vector3, w układzie świata)
    reach(t0, t1, target, side = 'R') { reaches.push({ t0, t1, target, side }); },
    // poza w chwili T: animacja (z przejściem), kucanie, sięganie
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
      for (const r of touched) { r.b.quaternion.copy(r.q); r.b.position.copy(r.p); }
      mixer.update(0);
      // kucanie (0..1) ponad animacją: biodra niżej, uda do przodu, kolana zgięte
      let j = 0;
      while (j < crouchCh.length - 1 && crouchCh[j + 1].t <= T) j++;
      const c0 = crouchCh[j];
      const from = crouchCh[j - 1]?.k ?? 0;   // przejście 0,6 s od poprzedniej wartości
      const kk = THREE.MathUtils.lerp(from, c0.k, THREE.MathUtils.smoothstep(T - c0.t, 0, 0.6));
      model.position.y = baseY;
      root.updateMatrixWorld(true);
      if (kk > 0.001) {
        // obrót kości wokół poprzecznej osi postaci (w układzie rodzica kości – niezależnie od osi kości modelu)
        const th = 1.05 * kk;                          // kąt uda (rad)
        const bend = (b, ang) => {
          if (!b) return;
          b.parent.updateMatrixWorld(true);
          const axis = LATERAL.clone().applyQuaternion(root.getWorldQuaternion(qw)).applyQuaternion(b.parent.getWorldQuaternion(qp).invert());
          b.quaternion.premultiply(q.setFromAxisAngle(axis.normalize(), ang));
        };
        const [ulL, ulR, llL, llR, fL, fR, , abdomen] = legs;
        bend(ulL, -th); bend(ulR, -th);
        bend(llL, 2 * th); bend(llR, 2 * th);
        bend(abdomen, -0.45 * kk);                    // pochylenie tułowia do przodu
        // biodra niżej tyle, żeby stopy zostały na ziemi: 2 · długość nogi · (1 − cos θ)
        const drop = 2 * LEG * (1 - Math.cos(th));
        model.position.y = baseY - drop;
        // stopy w tym modelu to osobne kości (cele IK przy Root), nie dzieci goleni – podnosimy je
        // o tyle samo w górę (w układzie ich rodzica), żeby zostały na ziemi
        model.updateMatrixWorld(true);
        for (const f of [fL, fR]) {
          if (!f) continue;
          const pq = f.parent.getWorldQuaternion(qp).invert();
          const ps = f.parent.getWorldScale(tmpS).y;
          f.position.add(new THREE.Vector3(0, drop / ps, 0).applyQuaternion(pq));
        }
        root.updateMatrixWorld(true);
      }
      // sięganie rękami (po kucaniu – barki są już na właściwej wysokości)
      for (const r of reaches) {
        if (T < r.t0 - REACH_FADE || T > r.t1 + REACH_FADE) continue;
        const wgt = THREE.MathUtils.smoothstep(T, r.t0 - REACH_FADE, r.t0) * (1 - THREE.MathUtils.smoothstep(T, r.t1, r.t1 + REACH_FADE));
        if (wgt <= 0.001) continue;
        const target = typeof r.target === 'function' ? r.target(T) : r.target;
        if (r.side === 'both') {
          // obie ręce: punkty po bokach celu (rozstaw dłoni ok. 0,3 m, w poprzek postaci)
          const lat = LATERAL.clone().applyQuaternion(root.getWorldQuaternion(qw)).multiplyScalar(0.15);
          reachArm('L', target.clone().add(lat), wgt);
          reachArm('R', target.clone().sub(lat), wgt);
        } else reachArm(r.side, target, wgt);
      }
    },
  };
}
