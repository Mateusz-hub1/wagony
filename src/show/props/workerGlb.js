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
const FADE = 0.3;          // przejście między animacjami (crossfade, s)
export const WALK_SPEED = 1.35; // prędkość chodu w pokazie (m/s) – animacja chodu dostaje dopasowane tempo
const CROUCH_DROP = 0.42;  // obniżenie bioder przy pełnym kucnięciu (m) – SZACUNKOWE
const CROUCH_IN = 0.5;     // wejście w kucanie i wyjście (s)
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
  // Tempo animacji chodu: prędkość stopy stojącej na ziemi (w klipie „w miejscu” przesuwa się ona do tyłu
  // względem bioder) mierzona z klipu; animacja dostaje takie tempo, żeby ta prędkość = WALK_SPEED.
  // Dzięki temu stopa oparta o ziemię nie ślizga się, gdy postać idzie z prędkością WALK_SPEED.
  // Chód: z klipu (w miejscu) – położenia stóp w układzie postaci, fazy podparcia (stopa na ziemi) i tempo.
  // Tempo: średnia prędkość stopy w fazie podparcia = WALK_SPEED. Blokada stopy (pose): w fazie podparcia
  // stopa stoi tam, gdzie postawiła ją postać w chwili kontaktu – bez ślizgania.
  const N = 120;
  let walkRate = 1;
  const gait = { L: null, R: null };
  if (actions.walk) {
    const a = actions.walk, d = a.getClip().duration;
    for (const x of Object.values(actions)) x.weight = 0;
    a.weight = 1;
    const samp = { L: [], R: [] };
    for (let i = 0; i < N; i++) {
      a.time = (d * i) / N;
      mixer.update(0);
      root.updateMatrixWorld(true);
      for (const side of ['L', 'R']) samp[side].push(root.worldToLocal(bone(`Foot.${side}`).getWorldPosition(new THREE.Vector3())));
    }
    let dist = 0, time = 0;
    for (const side of ['L', 'R']) {
      const pts = samp[side];
      const ground = Math.min(...pts.map((p) => p.y));
      const on = pts.map((p) => p.y < ground + 0.03);
      // początek każdej fazy podparcia (indeks), z zawinięciem cyklu
      const startOf = new Array(N).fill(-1), endOf = new Array(N).fill(-1);
      for (let i = 0; i < N; i++) {
        if (!on[i]) continue;
        let k = i;
        while (on[(k - 1 + N) % N] && (k - 1 + N) % N !== i) k = (k - 1 + N) % N;
        startOf[i] = k;
        let e = i;
        while (on[(e + 1) % N] && (e + 1) % N !== i) e = (e + 1) % N;
        endOf[i] = e;
      }
      gait[side] = { pts, on, startOf, endOf };
      for (let i = 1; i < N; i++) if (on[i] && on[i - 1]) { dist += Math.abs(pts[i].z - pts[i - 1].z); time += d / N; }
    }
    walkRate = THREE.MathUtils.clamp(WALK_SPEED / (time > 0 ? dist / time : WALK_SPEED), 0.6, 1.8);
    a.weight = 0;
  }
  const legs = ['UpperLeg.L', 'UpperLeg.R', 'LowerLeg.L', 'LowerLeg.R', 'Foot.L', 'Foot.R', 'Hips', 'Abdomen'].map(bone);
  const shinEnd = { L: bone('LowerLeg.L_end'), R: bone('LowerLeg.R_end') };
  const arms = { L: ['UpperArm.L', 'LowerArm.L', 'Wrist.L'].map(bone), R: ['UpperArm.R', 'LowerArm.R', 'Wrist.R'].map(bone) };
  const baseY = model.position.y;
  const LATERAL = new THREE.Vector3(1, 0, 0);   // oś poprzeczna postaci (przód = +z, lewa strona = +x modelu)
  const qw = new THREE.Quaternion(), qp = new THREE.Quaternion(), tmpS = new THREE.Vector3(), q = new THREE.Quaternion();

  // Kości zmieniane przez kucanie, sięganie i blokadę stóp. AnimationMixer zapisuje do kości tylko wartości,
  // które zmieniły się od poprzedniej klatki – dlatego przed każdą pozą kości wracają do ostatnich wartości
  // z animacji (zapamiętanych zaraz po mixer.update), a nie do pozy spoczynkowej. Bez tego poprawki z poprzedniej
  // klatki zostawały w kościach (stopa przeskakiwała, tułów pochylał się narastająco).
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

  // IK nogi: stopa (osobna kość – cel IK modelu) i kostka goleni w punkcie "target" (świat), kolano do przodu;
  // w – siła (0..1, płynne przejście od pozy z animacji)
  function legTo(side, target, w) {
    const [up, low] = side === 'L' ? [legs[0], legs[2]] : [legs[1], legs[3]];
    const foot = side === 'L' ? legs[4] : legs[5], end = shinEnd[side];
    if (!up || !low || !end || !foot) return;
    const fw = wp(foot);
    const goal = fw.clone().lerp(target, w);
    const pq = foot.parent.getWorldQuaternion(qp).clone().invert();
    const ps = foot.parent.getWorldScale(tmpS).y;
    foot.position.add(goal.clone().sub(fw).divideScalar(ps).applyQuaternion(pq));
    root.updateMatrixWorld(true);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(qw));
    const H = wp(up), K = wp(low), A = wp(end);
    const l1 = H.distanceTo(K), l2 = K.distanceTo(A);
    const t = goal.clone().add(A.clone().sub(fw)); // kostka goleni względem stopy jak w animacji
    const dd = t.clone().sub(H);
    const dist = THREE.MathUtils.clamp(dd.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
    dd.normalize();
    const n = fwd.clone().sub(dd.clone().multiplyScalar(fwd.dot(dd))).normalize();
    const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
    const knee = H.clone().addScaledVector(dd, l1 * cosA).addScaledVector(n, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
    aim(up, low, knee);
    aim(low, end, t);
  }

  const api = {
    object: root,
    // położenie postaci w chwili T (świat): { pos, yaw } – podaje scenariusz (do blokady stóp)
    rootAt: null,
    walkSpeed: WALK_SPEED,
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
        const rate = key === 'walk' ? walkRate : 1;
        a.time = (((T - start) * rate) % d + d) % d;
      }
      for (const r of touched) { r.b.quaternion.copy(r.q); r.b.position.copy(r.p); }
      mixer.update(0);
      for (const r of touched) { r.q.copy(r.b.quaternion); r.p.copy(r.b.position); }
      root.updateMatrixWorld(true);
      // blokada stóp przy chodzie: w fazie podparcia stopa w miejscu postawienia
      const ww = actions.walk ? actions.walk.weight : 0;
      if (ww > 0.01 && api.rootAt && gait.L) {
        const seg = cur.clip === 'walk' ? cur : prev;
        const d = actions.walk.getClip().duration;
        const phase = (((T - seg.t) * walkRate) % d + d) % d;
        const i = Math.floor((phase / d) * N) % N;
        for (const side of ['L', 'R']) {
          const g = gait[side];
          if (!g.on[i]) continue;
          // chwila postawienia stopy (nie wcześniej niż początek chodu) i położenie postaci w tej chwili
          let back = ((i - g.startOf[i] + N) % N) / N * d / walkRate;
          const Tc = Math.max(seg.t, T - back);
          const k0 = Tc === seg.t ? Math.floor(((((Tc - seg.t) * walkRate) % d) / d) * N) % N : g.startOf[i];
          const r = api.rootAt(Tc);
          const target = g.pts[k0].clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), r.yaw).add(r.pos);
          // pod koniec podparcia (unoszenie pięty) blokada płynnie puszcza – bez przeskoku stopy
          const left = ((g.endOf[i] - i + N) % N + 1) / N * d / walkRate;
          legTo(side, target, ww * THREE.MathUtils.smoothstep(left, 0, 0.16));
        }
        root.updateMatrixWorld(true);
      }
      // kucanie (0..1) ponad animacją: biodra opadają, stopy zostają na ziemi (IK nóg: udo + goleń,
      // kolano do przodu), plecy pochylają się lekko; wejście i wyjście płynne (CROUCH_IN)
      let j = 0;
      while (j < crouchCh.length - 1 && crouchCh[j + 1].t <= T) j++;
      const c0 = crouchCh[j];
      const from = crouchCh[j - 1]?.k ?? 0;
      const kk = THREE.MathUtils.lerp(from, c0.k, THREE.MathUtils.smoothstep(T - c0.t, 0, CROUCH_IN));
      model.position.y = baseY;
      root.updateMatrixWorld(true);
      if (kk > 0.001) {
        const [ulL, ulR, llL, llR, fL, fR, , abdomen] = legs;
        // kostki przed obniżeniem (z animacji) – tu stopy mają zostać
        const ankles = { L: wp(shinEnd.L ?? fL), R: wp(shinEnd.R ?? fR) };
        const drop = CROUCH_DROP * kk;
        model.position.y = baseY - drop;
        model.updateMatrixWorld(true);
        // stopy w tym modelu to osobne kości (cele IK przy Root) – wracają na swoje miejsce
        for (const f of [fL, fR]) {
          if (!f) continue;
          const pq = f.parent.getWorldQuaternion(qp).clone().invert();
          const ps = f.parent.getWorldScale(tmpS).y;
          f.position.add(new THREE.Vector3(0, drop / ps, 0).applyQuaternion(pq));
        }
        root.updateMatrixWorld(true);
        // IK nóg: kolano do przodu postaci
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(qw));
        for (const [side, up, low] of [['L', ulL, llL], ['R', ulR, llR]]) {
          const end = shinEnd[side];
          if (!up || !low || !end) continue;
          const H = wp(up), K = wp(low), A = wp(end);
          const l1 = H.distanceTo(K), l2 = K.distanceTo(A);
          const t = ankles[side];
          const dd = t.clone().sub(H);
          const dist = THREE.MathUtils.clamp(dd.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
          dd.normalize();
          const n = fwd.clone().sub(dd.clone().multiplyScalar(fwd.dot(dd))).normalize();
          const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
          const knee = H.clone().addScaledVector(dd, l1 * cosA).addScaledVector(n, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
          aim(up, low, knee);
          aim(low, end, t);
        }
        // plecy: tylko lekkie pochylenie
        if (abdomen) {
          abdomen.parent.updateMatrixWorld(true);
          const axis = LATERAL.clone().applyQuaternion(root.getWorldQuaternion(qw)).applyQuaternion(abdomen.parent.getWorldQuaternion(qp).clone().invert());
          abdomen.quaternion.premultiply(q.setFromAxisAngle(axis.normalize(), 0.22 * kk));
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
  return api;
}
