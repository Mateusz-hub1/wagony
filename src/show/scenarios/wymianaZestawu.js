// Scenariusz pokazu „Wymiana zestawu kołowego” (Eaos, wózek nr 1, serwis mobilny na bocznicy).
// Treść podpisów: data/pokazy/wymiana_zestawu.json (kroki po id). Tu tylko ruchy i kamera.
// Układ: x wzdłuż toru (wózek nr 1 po stronie +x), samochód z żurawiem po stronie +z.
// Czasy w krokach liczone od początku kroku (s). Położenia rekwizytów i ludzi SZACUNKOWE.
import * as THREE from 'three';
import { Timeline, highlightChannel } from '../player.js';
import { buildTerrain, GROUND_Y } from '../props/terrain.js';
import { buildHDS } from '../props/hds.js';
import { buildWheelsetProp } from '../props/wheelset.js';
import { buildJack } from '../props/jack.js';
import { buildChock, buildSign } from '../props/site.js';
import { buildPowerUnit } from '../props/powerUnit.js';
import { createWorker } from '../props/workerGlb.js';
import { hungQuaternion, buildCouplingHanger } from '../couplingHang.js';
import { tiltMatrix } from '../lift.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Kolejność kroków (id jak w JSON). Kroki jeszcze niezbudowane są pomijane.
export const STEP_IDS = ['wstep', 'dojazd', 'zabezpieczenie', 'odlaczenie', 'podniesienie', 'wytoczenie'];

// Pracownicy w pokazie (model .glb, assets/models/pracownik.glb) – do decyzji, czy zostają
export const WORKERS = true;

// Części wagonu podnoszone razem z pudłem (dzieci korzenia) – jak w src/show/lift.js
export const LIFTED = ['pudlo', 'ostoja', 'ciegla_zderzaki_1', 'ciegla_zderzaki_2', 'hamulec', 'oznakowanie'];
// Kąt podniesienia końca pudła wokół czopu wózka nr 2 – wyliczony przez src/show/lift.js
// (sprzęg na wieszaku, zapas 50 mm SZACUNKOWE); ?debug&props przelicza go z modelu i wypisuje.
export const LIFT_ANGLE = THREE.MathUtils.degToRad(3.207);

const TRUCK = { x: 9.6, z: 5.15, startX: -48 };
const SLEEPER_TOP = -0.179;            // wierzch podkładu (track.js)
const BALLAST_TOP = SLEEPER_TOP - 0.17;
const RAIL_Z = 0.7535;                 // oś szyny
const JACK = { x: 4.8, z: 1.365, contactY: 0.904 }; // pod znakiem ▼, spód ostojnicy (model Eaos)
const ROLL_OUT = 4.5;                  // droga wytaczania wózka nr 1 (m)
const WHEEL_R = 0.46;

// Wysokość terenu pod stopami (podsypka, podkłady, pobocze)
function groundY(z) {
  const a = Math.abs(z);
  if (a <= 1.3) return SLEEPER_TOP;
  if (a <= 1.75) return BALLAST_TOP;
  if (a <= 2.4) return THREE.MathUtils.lerp(BALLAST_TOP, GROUND_Y, (a - 1.75) / 0.65);
  return GROUND_Y + 0.02;
}

export async function setup({ viewer, find, builders, perf }) {
  const scene = viewer.scene;
  const added = [];
  const add = (o, parent = scene) => { parent.add(o); added.push(o); return o; };
  const tl = new Timeline();
  const root = find('pudlo').parent;

  // ---------- Teren i samochód ----------
  add(buildTerrain({ length: 150 }));
  const hds = buildHDS();
  hds.object.position.set(TRUCK.startX, GROUND_Y + 0.02, TRUCK.z);
  add(hds.object);
  const fresh = await buildWheelsetProp(find('wozek_1/zestaw_1'), builders, { worn: false });
  fresh.object.position.set(-3.5, hds.dims.bedY + 0.1 + 0.46, 0);
  hds.object.add(fresh.object);

  // ---------- Rekwizyty stanowiska ----------
  // kliny pod koła wózka nr 2: po zewnętrznej stronie obu zestawów, na obu szynach
  const chocks = [];
  for (const [x, dir] of [[-4.5 + 0.9 + 0.26, -1], [-4.5 - 0.9 - 0.26, 1]]) {
    for (const s of [1, -1]) {
      const c = buildChock();
      c.object.rotation.y = dir > 0 ? 0 : Math.PI;
      c.object.visible = false;
      add(c.object);
      chocks.push({ obj: c.object, final: V(x, 0, s * RAIL_Z), s });
    }
  }
  const sign = buildSign();
  sign.object.rotation.y = 0.7;
  sign.object.visible = false;
  add(sign.object);
  // wieszak sprzęgu na belce czołowej (koniec z wózkiem nr 1) – zawsze na wagonie
  const hanger = buildCouplingHanger();
  add(hanger, find('ciegla_zderzaki_1').object);
  // podnośniki (ze stosami podkładek) i agregat hydrauliczny
  const jacks = [1, -1].map((s) => {
    const j = buildJack({ height: JACK.contactY - SLEEPER_TOP, pack: { x0: 1.31 - JACK.z, h: SLEEPER_TOP - BALLAST_TOP }, inletSide: s });
    j.object.rotation.y = -s * Math.PI / 2;
    j.object.visible = false;
    add(j.object);
    return { ...j, s, final: V(JACK.x, SLEEPER_TOP, s * JACK.z) };
  });
  const unit = buildPowerUnit();
  unit.object.visible = false;
  add(unit.object);
  const UNIT_POS = V(3.85, GROUND_Y + 0.01, 2.95);

  // ---------- Wagon: elementy ruchome ----------
  // oś obrotu przy podnoszeniu: środek dna gniazda skrętu wózka nr 2
  const pivot = find('wozek_2/gniazdo_skretu').object.getWorldPosition(new THREE.Vector3());
  pivot.y += 0.02;
  const liftedObjs = LIFTED.map((id) => find(id).object);
  const liftedBase = liftedObjs.map((o) => ({ p: o.position.clone(), q: o.quaternion.clone() }));
  // wózek nr 2: rama z gniazdem i ślizgami przechyla się razem z pudłem (czop w gnieździe, sprężyny
  // pod jedną osią się uginają); zestawy kołowe zostają na szynach
  const pitched = ['rama', 'gniazdo_skretu', 'slizg_1', 'slizg_2'].map((id) => find(`wozek_2/${id}`).object);
  root.object.updateMatrixWorld(true);
  const pitchedBase = pitched.map((o) => ({ w: o.matrixWorld.clone(), pinv: o.parent.matrixWorld.clone().invert() }));
  const bogie1 = find('wozek_1').object;
  const bogieBaseX = bogie1.position.x;
  // toczące się części zestawów wózka nr 1 (oś i koła; maźnice się nie obracają)
  const rolling = ['zestaw_1', 'zestaw_2'].flatMap((z) => ['os', 'kolo_1', 'kolo_2'].map((p) => find(`wozek_1/${z}/${p}`).object))
    .map((o) => ({ o, q: o.quaternion.clone() }));
  // rękojeści kurków końcowych (łodyżka i czerwona rączka) – obracane o 90° przy zamykaniu
  const cockHandles = ['hamulec/kurek_koncowy_1', 'hamulec/kurek_koncowy_2'].map((p) => {
    const k = find(p).object;
    const pv = new THREE.Group();
    pv.position.set(0, 0.05, 0);
    k.add(pv);
    for (const m of [...k.children]) if (m.isMesh && m.position.y > 0.04) { pv.attach(m); }
    return pv;
  });
  // luzownik: pierścienie cięgła na obu bokach wagonu
  const relRings = find('hamulec/luzownik').object.children.filter((m) => m.isMesh && m.geometry.type === 'TorusGeometry');
  const relRingBase = relRings.map((m) => m.position.clone());
  // belki hamulcowe obu wózków (odsunięcie klocków od kół)
  const beams = ['wozek_1', 'wozek_2'].flatMap((w) => ['belka_1', 'belka_2'].map((b) => find(`${w}/hamulec_wozka/${b}`).object))
    .map((o) => ({ o, x: o.position.x, dir: o.position.x > 0 ? -1 : 1 }));
  // sworzeń łączący cięgło hamulca wagonu z dźwignią wózka nr 1 (rekwizyt, wyjmowany w kroku 3)
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 14).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x9ea3a8, metalness: 1, roughness: 0.35 }));
  pin.castShadow = true;
  add(pin);
  const PIN_POS = V(bogieBaseX - 0.55, 0.5, 0);

  // ---------- Kanały ----------
  const truckX = tl.channel(TRUCK.startX, (x) => { hds.object.position.x = x; hds.roll(x - TRUCK.startX); }, 'samochód.x');
  const outrig = tl.channel([0, 0], ([o, l]) => hds.setOutriggers(o, l), 'podpory');
  const beacon = hds.beacon.children.find((m) => m.material?.emissive && m.material.transparent);
  beacon.material = beacon.material.clone();
  tl.hooks.push((T) => { beacon.material.emissiveIntensity = 0.25 + 1.6 * Math.max(0, Math.sin(T * 7)); });

  // obiekt pojawiający się / przesuwany: pozycja (Vector3) i widoczność
  const posCh = (obj, from, name) => tl.channel(from.clone(), (v) => obj.position.copy(v), name);
  const visCh = (obj, name) => tl.channel(false, (v) => { obj.visible = v; }, name);
  const chockCh = chocks.map((c, i) => ({ pos: posCh(c.obj, c.final.clone().add(V(0, 0.25, c.s * 0.7)), `klin${i}`), vis: visCh(c.obj, `klin${i}.vis`) }));
  const signPos = posCh(sign.object, V(12.0, 0.4, 2.6), 'tablica'), signVis = visCh(sign.object, 'tablica.vis');
  const coupling = find('ciegla_zderzaki_1/sprzeg_srubowy').object;
  const couplingQ = tl.channel(coupling.quaternion.clone(), (q) => coupling.quaternion.copy(q), 'sprzęg');
  const cocks = cockHandles.map((pv, i) => tl.channel(0, (a) => { pv.rotation.y = a; }, `kurek${i}`));
  const relPull = tl.channel(0, (k) => relRings.forEach((m, i) => { m.position.copy(relRingBase[i]); m.position.z += Math.sign(relRingBase[i].z) * 0.06 * k; m.position.y -= 0.03 * k; }), 'luzownik');
  const release = tl.channel(0, (k) => beams.forEach((b) => { b.o.position.x = b.x + b.dir * 0.015 * k; }), 'klocki');
  const pinCh = tl.channel([0, 1], ([out, vis]) => { pin.position.copy(PIN_POS).add(V(0, 0, 0.02 + out * 0.35)); pin.visible = vis > 0.5; }, 'sworzeń');
  const jackPos = jacks.map((j) => posCh(j.object, j.final.clone().add(V(0, 0, j.s * 0.9)), `podnośnik${j.s}`));
  const jackVis = jacks.map((j) => visCh(j.object, `podnośnik${j.s}.vis`));
  const unitPos = posCh(unit.object, UNIT_POS.clone().add(V(-1.6, 0, 0)), 'agregat'), unitVis = visCh(unit.object, 'agregat.vis');
  const unitOn = tl.channel(0, () => {}, 'agregat.praca');
  tl.hooks.push((T) => unit.set(tl.valueAt(unitOn, T), T));
  // węże: trasy liczone raz dla położeń docelowych; widoczne po ustawieniu podnośników
  unit.object.position.copy(UNIT_POS);
  jacks.forEach((j) => { j.object.position.copy(j.final); j.object.updateMatrixWorld(true); });
  const inNear = jacks[0].inletWorld(), inFar = jacks[1].inletWorld();
  unit.routeHose(0, [V(4.35, -0.42, 2.75), V(4.45, -0.36, 1.95), V(4.5, -0.32, 1.5), inNear.clone().add(V(-0.15, -0.02, 0)), inNear]);
  unit.routeHose(1, [V(3.9, -0.43, 2.55), V(2.85, -0.42, 2.25), V(2.7, -0.34, 1.6), V(2.7, -0.16, 1.15), V(2.7, 0.04, 0.75), V(2.7, -0.16, 0.2),
    V(2.7, -0.16, -0.2), V(2.7, 0.04, -0.75), V(2.7, -0.16, -1.15), V(3.1, -0.33, -1.5), V(4.1, -0.32, -1.52), inFar.clone().add(V(-0.15, -0.02, 0)), inFar]);
  const hoseMeshes = unit.object.children.filter((m) => m.isMesh && m.geometry.type === 'TubeGeometry');
  const hosesVis = tl.channel(false, (v) => hoseMeshes.forEach((m) => { m.visible = v; }), 'węże');
  // podniesienie: kąt przechyłu pudła; tłoczyska podnośników idą za ostojnicą
  const tilt = tl.channel(0, (a) => {
    const M = tiltMatrix(pivot, a), q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a);
    liftedObjs.forEach((o, i) => { o.position.copy(liftedBase[i].p).applyMatrix4(M); o.quaternion.copy(liftedBase[i].q).premultiply(q); });
    pitched.forEach((o, i) => {
      const b = pitchedBase[i];
      new THREE.Matrix4().multiplyMatrices(b.pinv, new THREE.Matrix4().multiplyMatrices(M, b.w)).decompose(o.position, o.quaternion, o.scale);
    });
    for (const j of jacks) j.set((JACK.x - pivot.x) * Math.sin(a));
  }, 'przechył');
  // wytoczenie wózka nr 1: przesunięcie wzdłuż toru i obrót kół
  const roll = tl.channel(0, (dx) => {
    bogie1.position.x = bogieBaseX + dx;
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -dx / WHEEL_R);
    for (const r of rolling) r.o.quaternion.copy(r.q).premultiply(q);
  }, 'wózek1');
  // podświetlenia
  const hl = (paths) => highlightChannel(tl, paths.map(find));
  const hlCoupling = hl(['ciegla_zderzaki_1/sprzeg_srubowy']);
  const hlCock = hl(['hamulec/kurek_koncowy_1', 'hamulec/kurek_koncowy_2']);
  const hlRelease = hl(['hamulec/luzownik']);
  const hlBeams = hl(['wozek_1/hamulec_wozka', 'wozek_2/hamulec_wozka']);
  const hlRod = hl(['hamulec/ciegla_hamulcowe', 'wozek_1/hamulec_wozka/dzwignie']);
  const hlMarks = hl(['oznakowanie/podnoszenie_1_1', 'oznakowanie/podnoszenie_2_1']);
  const hlPivot = hl(['ostoja/belka_skretowa_1/czop_skretu', 'wozek_1/gniazdo_skretu'].filter((p) => { try { find(p); return true; } catch { return false; } }));

  // ---------- Pracownicy ----------
  const people = [];
  if (WORKERS) {
    for (let i = 0; i < 2; i++) {
      const w = await createWorker({ shadows: !perf.staticShadows });
      w.object.visible = false;
      add(w.object);
      people.push(w);
    }
    for (const w of people) tl.hooks.push((T) => w.pose(T));
  }
  // Pracownik: kanał położenia (x, z → y z terenu), kierunku (kąt) i widoczności
  const person = (w, start, name) => {
    const pos = tl.channel(start.clone(), (v) => w.object.position.set(v.x, groundY(v.z), v.z), `${name}.pos`);
    const yaw = tl.channel(0, (a) => { w.object.rotation.y = a; }, `${name}.yaw`);
    const vis = tl.channel(false, (v) => { w.object.visible = v; }, `${name}.vis`);
    return { w, pos, yaw, vis, at: start.clone() };
  };
  // Przejście po punktach (prędkość 1,35 m/s); zwraca czas końca (względem kroku)
  const walkTo = (s, p, t0, points) => {
    let t = t0;
    p.w.play(s.start + t0, 'walk');
    for (const q of points) {
      const d = q.clone().sub(p.at);
      const dur = Math.max(0.3, d.length() / 1.35);
      const yaw = Math.atan2(d.x, d.z); // model patrzy w +z
      s.to(p.yaw, t, t + 0.35, yaw, 'inOut');
      s.to(p.pos, t, t + dur, q, 'linear');
      p.at.copy(q);
      t += dur;
    }
    p.w.play(s.start + t, 'idle');
    return t;
  };
  const face = (s, p, t, dir) => s.to(p.yaw, t, t + 0.4, Math.atan2(dir.x, dir.z), 'inOut');
  // sięganie ręką (R / L) albo obiema rękami ('both') do punktu – Vector3 albo funkcja czasu → Vector3
  const reach = (s, p, t0, t1, target, side = 'R') => p.w.reach(s.start + t0, s.start + t1, target, side);
  // punkt na obiekcie sceny (świat), liczony w chwili pozy
  const on = (obj, local = V(0, 0, 0)) => () => { obj.updateWorldMatrix(true, false); return obj.localToWorld(local.clone()); };
  const crouch = (s, p, t0, t1) => { p.w.crouch(s.start + t0, 1); p.w.crouch(s.start + t1, 0); };
  const A = WORKERS ? person(people[0], V(2.4, 0, 3.3), 'pracownik A') : null;
  const B = WORKERS ? person(people[1], V(11.6, 0, 3.45), 'pracownik B') : null;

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

  // ---------- Krok 2: zabezpieczenie stanowiska ----------
  tl.step('zabezpieczenie', 27, (s) => {
    // B: tablica przy torze (przed samochodem), potem sprzęg na wieszak i kurek końcowy nr 1, na końcu luzownik
    // A: kliny pod koła wózka nr 2 i kurek końcowy nr 2
    const signAt = V(12.9, groundY(2.3), 2.3);
    s.set(signVis, 1.4, true);
    s.to(signPos, 1.4, 2.6, V(12.6, 0.5, 2.55), 'inOut');
    s.to(signPos, 2.6, 3.4, signAt, 'inOut');
    if (B) {
      s.set(B.vis, 0, true);
      walkTo(s, B, 0, [V(12.4, 0, 2.75)]);
      face(s, B, 1.1, V(0.6, 0, -0.4));
      reach(s, B, 1.5, 3.2, on(sign.object, V(0, 0.75, 0)), 'both');      // stawia tablicę
      walkTo(s, B, 8, [V(9.2, 0, 2.0), V(7.25, 0, 0.15)]);
      face(s, B, 10.8, V(-1, 0, -0.2));
      reach(s, B, 11.4, 13.9, on(coupling, V(0.55, 0, 0)), 'both');      // zawiesza sprzęg na wieszaku
      reach(s, B, 14.5, 15.9, on(cockHandles[0], V(-0.05, 0.03, 0)), 'R'); // zamyka kurek końcowy
      const t = walkTo(s, B, 16.2, [V(7.8, 0, 1.95), V(-0.95, 0, 1.9)]);
      face(s, B, t - 0.2, V(-0.4, 0, -1));
      reach(s, B, 23.6, 25.6, on(relRings.find((m) => m.position.z > 0)), 'R'); // ciągnie za cięgło luzownika
    }
    // sprzęg śrubowy na wieszak, kurek nr 1 zamknięty (rękojeść w poprzek przewodu)
    s.to(hlCoupling, 11.2, 11.8, 1); s.to(hlCoupling, 14.0, 14.6, 0);
    s.to(couplingQ, 11.8, 13.8, hungQuaternion(), 'inOut');
    s.to(hlCock, 14.4, 14.9, 1); s.to(hlCock, 16.4, 17, 0);
    s.to(cocks[0], 14.8, 15.6, Math.PI / 2, 'inOut');
    s.to(cocks[1], 15.0, 15.8, -Math.PI / 2, 'inOut');
    // kliny: A kładzie klin przy szynie od swojej strony, drugi (po drugiej stronie) – równocześnie
    const tA = [4.6, 10.0];
    if (A) {
      s.set(A.vis, 0, true);
      walkTo(s, A, 0, [V(0.8, 0, 2.6), V(-2.9, 0, 1.95), V(-3.2, 0, 1.62)]);
      face(s, A, 4.1, V(-0.15, 0, -1));
      crouch(s, A, 4.2, 6.3);
      reach(s, A, 4.6, 5.9, on(chocks[0].obj, V(-0.12, 0.1, 0)), 'both');   // dosuwa klin do koła
      walkTo(s, A, 6.6, [V(-3.2, 0, 1.95), V(-5.8, 0, 1.95), V(-5.6, 0, 1.62)]);
      face(s, A, 9.1, V(0.15, 0, -1));
      crouch(s, A, 9.2, 11.3);
      reach(s, A, 9.9, 11.0, on(chocks[2].obj, V(-0.12, 0.1, 0)), 'both');
      walkTo(s, A, 11.6, [V(-5.8, 0, 1.95), V(-7.6, 0, 1.95), V(-7.25, 0, -0.15)]);
      face(s, A, 14.6, V(1, 0, 0.2));
      reach(s, A, 15.0, 16.3, on(cockHandles[1], V(-0.05, 0.03, 0)), 'R');
    }
    chocks.forEach((c, i) => {
      const t = tA[Math.floor(i / 2)] + (c.s > 0 ? 0 : 0.6);
      s.set(chockCh[i].vis, t, true);
      s.to(chockCh[i].pos, t, t + 0.9, c.final, 'out');
    });
    // luzownik: pociągnięcie cięgła, klocki odsuwają się od kół (oba wózki)
    s.to(hlRelease, 23.4, 23.9, 1); s.to(hlRelease, 25.8, 26.4, 0);
    s.to(relPull, 24.0, 24.5, 1, 'out'); s.to(relPull, 25.0, 25.6, 0, 'inOut');
    s.to(hlBeams, 24.4, 24.9, 1); s.to(hlBeams, 26.2, 26.8, 0);
    s.to(release, 24.5, 25.4, 1, 'inOut');
    // kamera: tablica → kliny (wózek nr 2) → sprzęg i kurek (koniec nr 1) → luzownik
    s.cam(1.5, { pos: V(17.4, 2.8, 7.8), target: V(12.5, 0.9, 2.6) });
    s.cam(3.6, { pos: V(17.0, 2.7, 7.6), target: V(12.6, 0.7, 2.4), stop: true });
    s.cam(5.6, { pos: V(-0.3, 1.8, 5.0), target: V(-3.4, 0.1, 1.0) });
    s.cam(8.0, { pos: V(-2.0, 1.8, 5.0), target: V(-4.5, 0.05, 0.9) });
    s.cam(10.5, { pos: V(-3.2, 1.7, 4.8), target: V(-5.7, 0.05, 0.85), stop: true });
    s.cam(12.6, { pos: V(10.6, 1.9, 3.3), target: V(6.9, 0.7, -0.15) });
    s.cam(14.0, { pos: V(10.2, 1.8, 3.0), target: V(6.8, 0.65, -0.25), stop: true });
    s.cam(15.6, { pos: V(6.62, 1.95, 1.05), target: V(6.45, 0.82, 0.3), stop: true });
    s.cam(17.2, { pos: V(6.65, 2.0, 1.1), target: V(6.4, 0.82, 0.3) });
    s.cam(20.0, { pos: V(3.6, 2.4, 6.2), target: V(0.0, 0.7, 1.4) });
    s.cam(23.6, { pos: V(0.2, 2.0, 4.3), target: V(-1.2, 0.75, 1.45), stop: true });
    s.cam(27, { pos: V(0.0, 1.9, 4.2), target: V(-1.6, 0.6, 1.0), stop: true });
  });

  // ---------- Krok 3: odłączenie wózka od pudła ----------
  tl.step('odlaczenie', 10, (s) => {
    if (B) {
      walkTo(s, B, 0.2, [V(3.55, 0, 1.95), V(3.7, 0, 1.6)]);
      face(s, B, 3.9, V(0.2, 0, -1));
      crouch(s, B, 4.0, 7.3);
      reach(s, B, 4.6, 6.6, on(pin), 'R');                                  // wyjmuje sworzeń
    }
    s.to(hlRod, 0.8, 1.4, 1); s.to(hlRod, 8.4, 9.0, 0);
    s.to(pinCh, 5.0, 6.2, [1, 1], 'inOut');
    s.set(pinCh, 6.3, [1, 0]);
    s.cam(2.5, { pos: V(1.6, 0.75, 1.9), target: V(3.9, 0.5, 0.0) });
    s.cam(5.0, { pos: V(2.4, 0.86, -0.3), target: V(3.95, 0.5, 0.08), stop: true });
    s.cam(7.2, { pos: V(2.45, 0.86, -0.25), target: V(3.95, 0.5, 0.12), stop: true });
    s.cam(10, { pos: V(9.0, 2.6, 3.4), target: V(4.8, 0.6, 0.6) });
  });

  // ---------- Krok 4: podnośniki i podniesienie końca pudła ----------
  tl.step('podniesienie', 18, (s) => {
    // agregat i podnośniki wsunięte na miejsce, węże podłączone
    s.set(unitVis, 0.2, true);
    s.to(unitPos, 0.2, 2.2, UNIT_POS, 'inOut');
    jacks.forEach((j, i) => {
      s.set(jackVis[i], 0.4 + i * 0.4, true);
      s.to(jackPos[i], 0.4 + i * 0.4, 2.6 + i * 0.4, j.final, 'inOut');
    });
    s.to(hlMarks, 0.5, 1.0, 1); s.to(hlMarks, 3.4, 4.0, 0);
    s.set(hosesVis, 3.3, true);
    // agregat pracuje, tłoczyska wysuwają się, pudło przechyla się wokół czopu wózka nr 2
    s.to(unitOn, 4.0, 4.4, 1);
    s.to(tilt, 5.0, 13.0, LIFT_ANGLE, 'sine');
    s.to(unitOn, 13.4, 13.8, 0);
    s.to(hlPivot, 12.0, 12.6, 1); s.to(hlPivot, 16.4, 17.0, 0);
    if (B) {
      walkTo(s, B, 0.4, [V(4.62, 0, 2.88)]);
      face(s, B, 1.4, V(-1, 0, 0));
      reach(s, B, 3.6, 13.8, on(unit.object, V(0.36, 0.6, 0.08)), 'R');   // dźwignia zaworu agregatu
    }
    if (A) walkTo(s, A, 0.0, [V(-7.6, 0, -1.95), V(2.2, 0, -2.0)]);
    s.cam(2.2, { pos: V(11.0, 3.2, 3.6), target: V(4.6, 0.5, 0.8) });
    s.cam(4.4, { pos: V(7.4, 1.45, 3.5), target: V(4.75, 0.4, 1.4), stop: true });
    s.cam(7.0, { pos: V(7.2, 1.5, 3.5), target: V(4.8, 0.65, 1.3) });
    s.cam(10.0, { pos: V(-9.5, 6.0, 13.5), target: V(1.5, 1.1, 0.0) });
    s.cam(12.2, { pos: V(-8.5, 5.6, 13.0), target: V(2.0, 1.1, 0.0) });
    s.cam(14.6, { pos: V(6.8, 1.15, 2.6), target: V(4.5, 0.86, 0.0), stop: true });
    s.cam(18, { pos: V(6.9, 1.18, 2.7), target: V(4.5, 0.86, 0.0), stop: true });
  });

  // ---------- Krok 5: wytoczenie wózka nr 1 ----------
  tl.step('wytoczenie', 11, (s) => {
    s.to(roll, 1.2, 9.6, ROLL_OUT, 'inOut');
    if (A) {
      walkTo(s, A, 0.0, [V(5.6, 0, -2.05)]);
      walkTo(s, A, 3.0, [V(9.8, 0, -2.05)]);
    }
    s.cam(2.0, { pos: V(8.0, 1.5, 3.4), target: V(5.6, 0.6, 0.0) });
    s.cam(6.0, { pos: V(10.4, 1.55, 3.3), target: V(7.9, 0.6, 0.0) });
    s.cam(9.6, { pos: V(12.6, 2.1, 3.3), target: V(8.6, 0.7, 0.0) });
    s.cam(11, { pos: V(12.8, 2.2, 3.3), target: V(8.6, 0.7, 0.0), stop: true });
  });

  return {
    tl,
    // do sprawdzania kolizji (src/show/collide.js, ?debug)
    parts: { root, hds, jacks, unit, chocks, sign, hanger, people, pivot },
    dispose() {
      for (const o of added) {
        o.removeFromParent();
        o.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
      }
    },
  };
}
