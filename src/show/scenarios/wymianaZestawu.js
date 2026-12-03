// Scenariusz pokazu „Wymiana zestawu kołowego” (Eaos, wózek nr 1, serwis mobilny na bocznicy).
// Treść podpisów: data/pokazy/wymiana_zestawu.json (kroki po id). Tu tylko ruchy i kamera.
// Układ: x wzdłuż toru (wózek nr 1 po stronie +x), samochód z żurawiem po stronie +z.
// Czasy w krokach liczone od początku kroku (s). Położenia rekwizytów i ludzi SZACUNKOWE.
import * as THREE from 'three';
import { Timeline, highlightChannel } from '../player.js';
import { buildTerrain, GROUND_Y } from '../props/terrain.js';
import { buildHDS } from '../props/hds.js';
import { buildWheelsetProp, weatherObject } from '../props/wheelset.js';
import { buildJack } from '../props/jack.js';
import { buildChock, buildSign, buildTrestle, buildProfileGauge } from '../props/site.js';
import { buildBrakeTester } from '../props/brakeTester.js';
import { buildPowerUnit } from '../props/powerUnit.js';
import { createWorker } from '../props/workerGlb.js';
import { hungQuaternion, buildCouplingHanger } from '../couplingHang.js';
import { tiltMatrix } from '../lift.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Kolejność kroków (id jak w JSON). Kroki jeszcze niezbudowane są pomijane.
export const STEP_IDS = ['wstep', 'dojazd', 'zabezpieczenie', 'odlaczenie', 'podniesienie', 'wytoczenie', 'wyjecie_zestawu', 'przeladunek', 'montaz_zestawu',
  'wtoczenie', 'podlaczenie_hamulca', 'proba_hamulca', 'pomiary_odjazd'];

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
const FRAME_UP = 0.45;                 // podniesienie ramy wózka żurawiem nad maźnice (SZACUNKOWE)
const SET_OUT = 1.6;                   // wytoczenie zestawu spod ramy (m) – koło przechodzi pod końcem ramy
const BED_OLD = -5.45, BED_NEW = -3.5; // położenia zestawów na skrzyni (x w układzie samochodu, między podkładkami)
const WHEEL_R = 0.46;

// Wysokość terenu pod stopami (podkłady, podsypka, pobocze) – ciągła, bez skoków na krawędziach
// (skok wysokości przy końcu podkładów dawał przeskakiwanie postaci)
function groundY(z) {
  const a = Math.abs(z);
  const s1 = THREE.MathUtils.smoothstep(a, 1.22, 1.45);        // z podkładów na podsypkę
  const s2 = THREE.MathUtils.smoothstep(a, 1.75, 2.4);         // skarpa podsypki do pobocza
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(SLEEPER_TOP, BALLAST_TOP, s1), GROUND_Y + 0.02, s2);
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
  fresh.object.position.set(BED_NEW, hds.dims.bedY + 0.1 + 0.46, 0);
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
    // położenie postaci w dowolnej chwili – do blokady stóp przy chodzie (src/show/props/workerGlb.js)
    w.rootAt = (T) => { const v = tl.valueAt(pos, T); return { pos: V(v.x, groundY(v.z), v.z), yaw: tl.valueAt(yaw, T) }; };
    return { w, pos, yaw, vis, at: start.clone() };
  };
  // Przejście po punktach z prędkością chodu postaci (WALK_SPEED – animacja ma do niej dopasowane tempo,
  // więc stopa na ziemi się nie ślizga); zwraca czas końca (względem kroku)
  const walkTo = (s, p, t0, points) => {
    let t = t0;
    p.w.play(s.start + t0, 'walk');
    const speed = p.w.walkSpeed;
    for (const q of points) {
      const d = q.clone().sub(p.at);
      const dur = Math.max(0.3, d.length() / speed);
      const yaw = Math.atan2(d.x, d.z); // model patrzy w +z
      s.to(p.yaw, t, t + 0.35, yaw, 'inOut');
      s.to(p.pos, t, t + dur, q, 'linear');
      p.at.copy(q);
      t += dur;
    }
    p.w.play(s.start + t - 0.15, 'idle'); // przejście do stania zaczyna się tuż przed dojściem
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


  // =================== Kroki 7–9: żuraw, wymiana zestawu ===================
  // Stary zestaw: wagonowy zestaw_1 ma od początku wygląd zużytego; przy wytaczaniu spod ramy zastępuje go
  // identyczny rekwizyt w scenie (przenoszony żurawiem). Nowy zestaw: na skrzyni (dziecko samochodu) →
  // w scenie (przenoszony) → w wózku (dziecko wózka, toczy się razem z nim w kroku 10).
  const z1 = find('wozek_1/zestaw_1');
  weatherObject(z1.object);
  const oldSet = await buildWheelsetProp(z1, builders, { worn: true });
  const newWorld = await buildWheelsetProp(z1, builders, { worn: false });
  const newInBogie = await buildWheelsetProp(z1, builders, { worn: false });
  for (const o of [oldSet.object, newWorld.object]) { o.visible = false; add(o); }
  newInBogie.object.visible = false;
  newInBogie.object.position.copy(z1.object.position);
  add(newInBogie.object, bogie1);
  const spinParts = (o) => o.children.filter((c) => /os|kolo/.test(c.name.split('/').pop()) || /\/(os|kolo_\d)$/.test(c.name)).map((c) => ({ o: c, q: c.quaternion.clone() }));
  const oldSpin = spinParts(oldSet.object), newSpin = spinParts(newWorld.object);
  rolling.push(...spinParts(newInBogie.object));
  const spin = (parts, a) => { const q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a); for (const r of parts) r.o.quaternion.copy(r.q).premultiply(q); };
  // położenia w świecie (wózek po wytoczeniu)
  const BX = bogieBaseX + ROLL_OUT;                 // środek wózka nr 1
  const SET_X = BX + 0.9;                           // zestaw_1 w wózku
  const truckW = (lx, ly = 0) => V(TRUCK.x + lx, GROUND_Y + 0.02 + ly, TRUCK.z);
  const BED_Y = hds.dims.bedY + 0.1 + WHEEL_R;      // środek zestawu na podkładkach na skrzyni (układ samochodu)
  const oldCh = tl.channel({ p: V(SET_X, WHEEL_R, 0), a: -ROLL_OUT / WHEEL_R, v: 0 }, ({ p, a, v }) => {
    oldSet.object.position.copy(p); spin(oldSpin, a); oldSet.object.visible = v > 0.5; z1.object.visible = v < 0.5;
  }, 'zestaw stary');
  const newCh = tl.channel({ p: truckW(BED_NEW, BED_Y), a: 0, v: 0 }, ({ p, a, v }) => {
    newWorld.object.position.copy(p); spin(newSpin, a);
    newWorld.object.visible = v > 0.5 && v < 1.5; fresh.object.visible = v < 0.5; newInBogie.object.visible = v > 1.5;
  }, 'zestaw nowy'); // v: 0 – na skrzyni, 1 – w scenie, 2 – w wózku
  // rama wózka nr 1 z usprężynowaniem i hamulcem wózka – podnoszona żurawiem
  const frameParts = ['rama', 'gniazdo_skretu', 'slizg_1', 'slizg_2', 'usprezynowanie_1', 'usprezynowanie_2', 'usprezynowanie_3', 'usprezynowanie_4', 'hamulec_wozka']
    .map((id) => find(`wozek_1/${id}`).object).map((o) => ({ o, y: o.position.y }));
  const frameUp = tl.channel(0, (u) => frameParts.forEach((f) => { f.o.position.y = f.y + u; }), 'rama w górę');
  const frame = find('wozek_1/rama').object;
  // kozły pod ramą (cztery, pod środkową częścią ostojnic ramy)
  const TRESTLE_H = 0.5 + FRAME_UP - SLEEPER_TOP;   // spód ostojnicy ramy (0,50 m) podniesiony – od wierzchu podkładu
  const trestles = [];
  for (const dx of [-0.45, 0.45]) for (const sz of [1, -1]) {
    const t = buildTrestle({ height: TRESTLE_H });
    t.object.visible = false;
    add(t.object);
    trestles.push({ obj: t.object, final: V(BX + dx, SLEEPER_TOP, sz * 1.0), sz });
  }
  const trestleCh = trestles.map((t, i) => tl.channel([0, 0], ([k, v]) => { t.obj.visible = v > 0.5; t.obj.position.copy(t.final).add(V(0, 0, t.sz * 1.1 * (1 - k))); }, `kozioł${i}`));
  // żuraw: płynnie od złożenia (k = 0) do pozy, w której gardziel haka jest w punkcie hook (k = 1)
  const fold = { ...hds.foldPose };
  let lastIK = null;
  const crane = tl.channel({ k: 0, hook: V(BX, 2.4, 0.5), b: -0.05 }, ({ k, hook, b }) => {
    const ik = hds.solve(hook, { b }) ?? lastIK;
    if (!ik) return;
    lastIK = ik;
    const pose = {};
    for (const key of ['slew', 'a', 'b', 'ext', 'rope']) pose[key] = fold[key] + (ik[key] - fold[key]) * k;
    hds.setPose(pose);
  }, 'żuraw');
  // zawiesie: do czego przypięte (punkty zaczepu w świecie, liczone w chwili pozy)
  const world = (o, p) => { o.updateWorldMatrix(true, false); return o.localToWorld(p.clone()); };
  const slingTo = {
    rama: () => [world(frame, V(0.05, 0.82, 1.0)), world(frame, V(0.05, 0.82, -1.0))],
    stary: () => [world(oldSet.object, V(0, 0.08, 0.5)), world(oldSet.object, V(0, 0.08, -0.5))],
    nowy: () => [world(newWorld.object, V(0, 0.08, 0.5)), world(newWorld.object, V(0, 0.08, -0.5))],
  };
  const sling = tl.channel('', (mode) => hds.setSlings(slingTo[mode]?.() ?? null), 'zawiesie');
  const hlBoxes = hl(['wozek_1/zestaw_1/maznica_1', 'wozek_1/zestaw_1/maznica_2']);
  const hlGuides = hl(['wozek_1/rama']);
  // gardziel haka nad punktem zaczepu: rama – nad środkiem (zawiesie ok. 1,1 m), zestaw – nad osią (ok. 1,0 m)
  const hookOverFrame = (up) => V(BX + 0.05, 0.82 + up + 1.15, 0);
  const hookOverSet = (p) => V(p.x, p.y + 0.08 + 1.0, p.z);
  const LIFT_Y = 1.95;                                  // środek zestawu przy przenoszeniu (nad burtami skrzyni)
  const VIA = V(7.9, LIFT_Y, 2.7);                      // punkt pośredni: za czołem wagonu, przed skrzynią
  const OLD_ON_TRACK = V(SET_X + SET_OUT, WHEEL_R, 0);
  const OLD_ON_BED = truckW(BED_OLD, BED_Y), NEW_ON_BED = truckW(BED_NEW, BED_Y);
  const NEW_ON_TRACK = V(SET_X + SET_OUT, WHEEL_R, 0);
  const rollA = (dx) => -dx / WHEEL_R;

  // ---------- Krok 7: wyjęcie starego zestawu z wózka Y25 ----------
  tl.step('wyjecie_zestawu', 24, (s) => {
    // pracownicy: elementy mocujące maźnice (obie strony), potem z dala od ładunku; kozły pod ramę
    if (B) {
      walkTo(s, B, 0.0, [V(8.0, 0, 2.6), V(SET_X, 0, 1.75)]);
      face(s, B, 4.2, V(0, 0, -1)); crouch(s, B, 4.3, 6.6);
      reach(s, B, 4.8, 6.2, () => world(z1.object, V(0, 0.1, 1.0)), 'both');
      walkTo(s, B, 7.0, [V(BX - 1.4, 0, 2.6)]);
      walkTo(s, B, 16.4, [V(BX + 0.45, 0, 1.75)]);
      face(s, B, 17.4, V(0, 0, -1)); crouch(s, B, 17.4, 19.6);
      reach(s, B, 17.8, 19.2, () => trestles[0].obj.position.clone().add(V(0, 0.6, 0.1)), 'both');
      walkTo(s, B, 20.0, [V(BX + 2.2, 0, 2.6)]);
    }
    if (A) {
      walkTo(s, A, 0.0, [V(SET_X, 0, -1.75)]);
      face(s, A, 0.5, V(0, 0, 1));
      s.to(A.yaw, 0.5, 0.9, 0, 'inOut');
      crouch(s, A, 4.3, 6.6);
      reach(s, A, 4.8, 6.2, () => world(z1.object, V(0, 0.1, -1.0)), 'both');
      walkTo(s, A, 7.0, [V(BX - 1.4, 0, -2.6)]);
      walkTo(s, A, 16.4, [V(BX - 0.45, 0, -1.75)]);
      face(s, A, 17.4, V(0, 0, 1)); crouch(s, A, 17.4, 19.6);
      reach(s, A, 17.8, 19.2, () => trestles[3].obj.position.clone().add(V(0, 0.6, -0.1)), 'both');
      walkTo(s, A, 20.0, [V(BX - 2.2, 0, -2.6)]);
    }
    s.to(hlBoxes, 4.3, 4.8, 1); s.to(hlBoxes, 6.4, 7.0, 0);
    // żuraw rozkłada się nad ramę, zawiesie na ramę, rama w górę (z usprężynowaniem i hamulcem wózka)
    s.to(crane, 2.0, 7.0, { k: 1, hook: hookOverFrame(0).add(V(0, 0.8, 0)), b: -0.05 }, 'inOut');
    s.to(crane, 7.0, 8.4, { k: 1, hook: hookOverFrame(0), b: -0.05 }, 'inOut');
    s.set(sling, 8.6, 'rama');
    s.to(crane, 9.2, 11.4, { k: 1, hook: hookOverFrame(FRAME_UP), b: -0.05 }, 'inOut');
    s.to(frameUp, 9.2, 11.4, FRAME_UP, 'inOut');
    // stary zestaw wytaczany spod ramy (koło przechodzi pod końcem ramy)
    s.set(oldCh, 11.6, { p: V(SET_X, WHEEL_R, 0), a: -ROLL_OUT / WHEEL_R, v: 1 });
    s.to(oldCh, 11.8, 15.8, { p: OLD_ON_TRACK, a: -ROLL_OUT / WHEEL_R + rollA(SET_OUT), v: 1 }, 'inOut');
    // kozły pod ramę, rama oparta na kozłach, zawiesie odpięte, hak w górę
    trestles.forEach((t, i) => { s.set(trestleCh[i], 16.6 + i * 0.3, [0, 1]); s.to(trestleCh[i], 16.6 + i * 0.3, 18.2 + i * 0.3, [1, 1], 'out'); });
    s.to(crane, 20.0, 20.6, { k: 1, hook: hookOverFrame(FRAME_UP - 0.04), b: -0.05 }, 'inOut');
    s.set(sling, 20.8, '');
    s.to(crane, 21.2, 23.6, { k: 1, hook: hookOverFrame(FRAME_UP + 0.9), b: -0.05 }, 'inOut');
    // kamera
    s.cam(2.2, { pos: V(13.0, 1.9, -4.2), target: V(SET_X, 0.5, -0.3) });
    s.cam(4.6, { pos: V(12.6, 1.8, -3.9), target: V(SET_X, 0.5, -0.4), stop: true });
    s.cam(7.6, { pos: V(14.5, 6.0, -11.0), target: V(BX + 0.5, 1.8, 1.5) });
    s.cam(10.6, { pos: V(14.0, 2.8, -6.0), target: V(BX + 0.3, 1.1, 0.0) });
    s.cam(13.6, { pos: V(12.6, 1.0, -3.6), target: V(SET_X + 0.9, 0.55, 0.0) });
    s.cam(16.0, { pos: V(13.6, 1.3, -3.8), target: V(SET_X + 1.3, 0.55, 0.0), stop: true });
    s.cam(18.4, { pos: V(12.8, 2.3, -5.0), target: V(BX, 0.6, -0.3) });
    s.cam(24, { pos: V(14.2, 3.4, -7.0), target: V(BX + 1.0, 1.0, 0.4), stop: true });
  });

  // ---------- Krok 8: przeładunek zestawów żurawiem ----------
  tl.step('przeladunek', 30, (s) => {
    const k1 = (hook, b = -0.05) => ({ k: 1, hook, b });
    // hak nad stary zestaw, zawiesie na oś, podniesienie nad burty, przez punkt pośredni na skrzynię
    s.to(crane, 0.0, 2.8, k1(hookOverSet(OLD_ON_TRACK).add(V(0, 0.6, 0))), 'inOut');
    s.to(crane, 2.8, 3.8, k1(hookOverSet(OLD_ON_TRACK)), 'inOut');
    s.set(sling, 4.0, 'stary');
    const up = OLD_ON_TRACK.clone().setY(LIFT_Y);
    s.to(crane, 4.4, 6.2, k1(hookOverSet(up)), 'inOut');
    s.to(oldCh, 4.4, 6.2, { p: up, a: -ROLL_OUT / WHEEL_R + rollA(SET_OUT), v: 1 }, 'inOut');
    const over = OLD_ON_BED.clone().setY(LIFT_Y);
    s.to(crane, 6.4, 9.2, k1(hookOverSet(VIA)), 'inOut');
    s.to(oldCh, 6.4, 9.2, { p: VIA, a: -ROLL_OUT / WHEEL_R + rollA(SET_OUT), v: 1 }, 'inOut');
    s.to(crane, 9.2, 12.0, k1(hookOverSet(over)), 'inOut');
    s.to(oldCh, 9.2, 12.0, { p: over, a: -ROLL_OUT / WHEEL_R + rollA(SET_OUT), v: 1 }, 'inOut');
    s.to(crane, 12.2, 13.8, k1(hookOverSet(OLD_ON_BED)), 'inOut');
    s.to(oldCh, 12.2, 13.8, { p: OLD_ON_BED, a: -ROLL_OUT / WHEEL_R + rollA(SET_OUT), v: 1 }, 'inOut');
    s.set(sling, 14.0, '');
    // hak nad nowy zestaw (na skrzyni), zawiesie, przeniesienie na tor
    s.to(crane, 14.2, 15.6, k1(hookOverSet(OLD_ON_BED).add(V(0, 0.5, 0))), 'inOut');
    s.to(crane, 15.6, 17.2, k1(hookOverSet(NEW_ON_BED)), 'inOut');
    s.set(newCh, 17.3, { p: NEW_ON_BED, a: 0, v: 1 });
    s.set(sling, 17.4, 'nowy');
    const upN = NEW_ON_BED.clone().setY(LIFT_Y);
    s.to(crane, 17.8, 19.4, k1(hookOverSet(upN)), 'inOut');
    s.to(newCh, 17.8, 19.4, { p: upN, a: 0, v: 1 }, 'inOut');
    s.to(crane, 19.6, 22.6, k1(hookOverSet(VIA)), 'inOut');
    s.to(newCh, 19.6, 22.6, { p: VIA, a: 0, v: 1 }, 'inOut');
    const overT = NEW_ON_TRACK.clone().setY(LIFT_Y);
    s.to(crane, 22.6, 25.4, k1(hookOverSet(overT)), 'inOut');
    s.to(newCh, 22.6, 25.4, { p: overT, a: 0, v: 1 }, 'inOut');
    s.to(crane, 25.6, 27.6, k1(hookOverSet(NEW_ON_TRACK)), 'inOut');
    s.to(newCh, 25.6, 27.6, { p: NEW_ON_TRACK, a: 0, v: 1 }, 'inOut');
    s.set(sling, 27.8, '');
    s.to(crane, 28.0, 30.0, k1(hookOverSet(NEW_ON_TRACK).add(V(0, 0.8, 0))), 'inOut');
    // kamera: szeroko, za hakiem
    s.cam(3.0, { pos: V(16.5, 4.0, -7.5), target: V(OLD_ON_TRACK.x - 0.3, 0.9, 0.0) });
    s.cam(8.0, { pos: V(15.5, 7.5, -12.5), target: V(8.6, 1.6, 2.6) });
    s.cam(13.0, { pos: V(2.0, 8.5, 15.5), target: V(4.8, 1.3, 4.8) });
    s.cam(17.0, { pos: V(3.5, 8.5, 15.5), target: V(6.2, 1.4, 4.6) });
    s.cam(22.0, { pos: V(15.5, 7.5, -12.5), target: V(8.8, 1.6, 2.4) });
    s.cam(27.6, { pos: V(15.8, 2.6, -5.5), target: V(NEW_ON_TRACK.x - 0.5, 0.7, -0.2) });
    s.cam(30, { pos: V(15.6, 2.7, -5.7), target: V(NEW_ON_TRACK.x - 0.6, 0.8, -0.2), stop: true });
  });

  // ---------- Krok 9: montaż nowego zestawu ----------
  tl.step('montaz_zestawu', 22, (s) => {
    const k1 = (hook) => ({ k: 1, hook, b: -0.05 });
    // zawiesie na ramę, rama lekko w górę z kozłów, kozły odstawione
    s.to(crane, 0.0, 2.4, k1(hookOverFrame(FRAME_UP)), 'inOut');
    s.set(sling, 2.6, 'rama');
    s.to(crane, 2.8, 3.6, k1(hookOverFrame(FRAME_UP + 0.04)), 'inOut');
    s.to(frameUp, 2.8, 3.6, FRAME_UP + 0.04, 'inOut');
    trestles.forEach((t, i) => s.to(trestleCh[i], 4.0 + i * 0.25, 5.6 + i * 0.25, [0, 1], 'in'));
    trestles.forEach((t, i) => s.set(trestleCh[i], 5.8 + i * 0.25, [0, 0]));
    // nowy zestaw wtaczany pod ramę (maźnice wchodzą między prowadnice)
    s.to(newCh, 6.0, 10.0, { p: V(SET_X, WHEEL_R, 0), a: rollA(-SET_OUT), v: 1 }, 'inOut');
    s.set(newCh, 10.05, { p: V(SET_X, WHEEL_R, 0), a: rollA(-SET_OUT), v: 2 });
    // rama opuszczana na maźnice (prowadnice obejmują maźnice), zawiesie odpięte, żuraw składa się
    s.to(hlGuides, 10.2, 10.8, 1); s.to(hlGuides, 13.4, 14.0, 0);
    s.to(crane, 10.4, 13.4, k1(hookOverFrame(0)), 'inOut');
    s.to(frameUp, 10.4, 13.4, 0, 'inOut');
    s.set(sling, 13.6, '');
    s.to(crane, 14.0, 15.4, k1(hookOverFrame(0).add(V(0, 0.9, 0))), 'inOut');
    s.to(crane, 15.6, 21.6, { k: 0, hook: hookOverFrame(0).add(V(0, 0.9, 0)), b: -0.05 }, 'inOut');
    // pracownicy: kozły odsunięte, montaż elementów mocujących maźnice
    if (B) {
      walkTo(s, B, 3.4, [V(BX + 0.45, 0, 1.9)]);
      face(s, B, 4.0, V(0, 0, -1)); crouch(s, B, 4.0, 5.6);
      reach(s, B, 4.2, 5.4, () => trestles[0].obj.position.clone().add(V(0, 0.6, 0.1)), 'both');
      walkTo(s, B, 13.8, [V(SET_X, 0, 1.75)]);
      face(s, B, 15.0, V(0, 0, -1)); crouch(s, B, 15.0, 18.0);
      reach(s, B, 15.4, 17.6, () => world(newInBogie.object, V(0, 0.1, 1.0)), 'both');
    }
    if (A) {
      walkTo(s, A, 3.4, [V(BX - 0.45, 0, -1.9)]);
      face(s, A, 4.0, V(0, 0, 1)); crouch(s, A, 4.0, 5.6);
      reach(s, A, 4.2, 5.4, () => trestles[3].obj.position.clone().add(V(0, 0.6, -0.1)), 'both');
      walkTo(s, A, 13.8, [V(SET_X, 0, -1.75)]);
      face(s, A, 15.0, V(0, 0, 1)); crouch(s, A, 15.0, 18.0);
      reach(s, A, 15.4, 17.6, () => world(newInBogie.object, V(0, 0.1, -1.0)), 'both');
    }
    s.cam(3.0, { pos: V(13.8, 2.4, -5.0), target: V(BX + 0.4, 0.9, -0.3) });
    s.cam(8.0, { pos: V(13.4, 1.1, -3.4), target: V(SET_X + 0.5, 0.55, 0.0) });
    s.cam(10.6, { pos: V(11.4, 1.05, -2.5), target: V(SET_X, 0.7, -0.9), stop: true });
    s.cam(13.4, { pos: V(11.5, 1.0, -2.5), target: V(SET_X, 0.62, -0.95), stop: true });
    s.cam(16.2, { pos: V(13.6, 2.3, -4.8), target: V(BX + 0.5, 0.7, -0.2) });
    s.cam(22, { pos: V(17.5, 5.0, -10.5), target: V(BX, 1.4, 1.5), stop: true });
  });


  // =================== Kroki 10–13: powrót wózka, hamulec, próba, pomiary, odjazd ===================
  // urządzenie do próby hamulca przy końcu z wózkiem nr 1 (wąż do sprzęgu hamulcowego nr 1)
  const tester = buildBrakeTester();
  const TESTER_POS = V(8.15, groundY(2.15), 2.15);
  tester.object.rotation.y = Math.PI / 2;             // panel z manometrami w stronę +x (od końca wagonu), króciec węża w stronę toru
  tester.object.visible = false;
  add(tester.object);
  tester.object.position.copy(TESTER_POS);
  tester.object.updateMatrixWorld(true);
  const headW = new THREE.Box3().setFromObject(find('hamulec/sprzeg_hamulcowy_1').object);
  const hoseEnd = tester.object.worldToLocal(V(headW.max.x + 0.02, headW.min.y + 0.03, (headW.min.z + headW.max.z) / 2 + 0.09));
  tester.setHoseEnd(hoseEnd, { minY: tester.object.worldToLocal(V(0, 0.1, 0)).y });
  const testerHose = tester.object.children.filter((m) => m.isMesh && m.geometry.type === 'TubeGeometry');
  const testerParts = tester.object.children.filter((m) => !testerHose.includes(m));
  const testerCh = tl.channel([0, 0, 0], ([k, v, hose]) => {
    tester.object.visible = v > 0.5;
    tester.object.position.copy(TESTER_POS).add(V(0.6 * (1 - k), 0, 1.4 * (1 - k)));
    testerHose.forEach((m) => { m.visible = hose > 0.5; });
    // głowica węża: przy sprzęgu (podłączona) albo przy urządzeniu
    testerParts.forEach((m) => { if (m.isGroup && m.position.distanceTo(hoseEnd) < 0.01) m.visible = hose > 0.5; });
  }, 'urządzenie do próby');
  // wskazania: zasilanie i przewód główny (bar), rękojeść zaworu (-1 luzowanie, 0 jazda, 1 hamowanie)
  // Ciśnienia SZACUNKOWE (ilustracja): przewód główny ok. 5 bar, hamowanie – obniżenie ciśnienia w przewodzie.
  const gauges = tl.channel({ supply: 0, pipe: 0, handle: 0 }, (g) => tester.set(g), 'manometry');
  // tłok cylindra hamulcowego (wysuw przy hamowaniu – SZACUNKOWE) i miarka przy tłoczysku
  const piston = find('hamulec/cylinder_hamulcowy/tlok_cylindra').object;
  const pistonX = piston.position.x;
  const pistonCh = tl.channel(0, (u) => { piston.position.x = pistonX + u; }, 'tłok');
  const rulerMat = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.5 });
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.004), rulerMat);
  for (let i = 0; i <= 16; i++) ruler.add(new THREE.Mesh(new THREE.BoxGeometry(0.002, i % 5 ? 0.006 : 0.012, 0.005).translate(-0.16 + i * 0.02, 0.002, 0.001), new THREE.MeshStandardMaterial({ color: 0x111111 })));
  ruler.visible = false;
  // miarka wzdłuż tłoczyska, od przedniej pokrywy cylindra
  const coverBox = new THREE.Box3().setFromObject(find('hamulec/cylinder_hamulcowy/pokrywa_cylindra').object);
  ruler.position.set(coverBox.max.x + 0.16, (coverBox.min.y + coverBox.max.y) / 2 + 0.035, (coverBox.min.z + coverBox.max.z) / 2 + 0.05);
  add(ruler);
  const rulerVis = visCh(ruler, 'miarka');
  // przyrząd do pomiaru profilu przy nowym kole (strona −z)
  const gauge = buildProfileGauge();
  gauge.object.visible = false;
  add(gauge.object);
  const GAUGE_POS = V(bogieBaseX + 0.9 - 0.12, WHEEL_R + 0.4, -0.72);
  gauge.object.position.copy(GAUGE_POS);
  gauge.object.rotation.set(0, 0, -0.25);
  const gaugeVis = visCh(gauge.object, 'przyrząd');
  const hlCyl = hl(['hamulec/cylinder_hamulcowy']);
  const hlAdj = hl(['hamulec/nastawiacz']);
  const hlPipe = hl(['hamulec/przewod_glowny']);
  const hlNewWheel = highlightChannel(tl, [newInBogie.object]);
  const hlNumber = hl(['oznakowanie/numer_zestawu_1_1']);
  const hlBeams1 = hl(['wozek_1/hamulec_wozka']);

  // ---------- Krok 10: wtoczenie wózka i opuszczenie pudła ----------
  tl.step('wtoczenie', 18, (s) => {
    s.to(roll, 1.0, 8.0, 0, 'inOut');
    s.to(unitOn, 8.4, 8.8, 1);
    s.to(tilt, 8.8, 13.6, 0, 'sine');
    s.to(unitOn, 13.8, 14.2, 0);
    s.to(hlPivot, 12.4, 13.0, 1); s.to(hlPivot, 15.0, 15.6, 0);
    s.set(hosesVis, 14.4, false);
    jacks.forEach((j, i) => { s.to(jackPos[i], 14.6 + i * 0.3, 16.6 + i * 0.3, j.final.clone().add(V(0, 0, j.s * 0.9)), 'inOut'); s.set(jackVis[i], 16.7 + i * 0.3, false); });
    s.to(unitPos, 15.0, 17.0, UNIT_POS.clone().add(V(-1.6, 0, 0)), 'inOut');
    s.set(unitVis, 17.1, false);
    if (B) {
      walkTo(s, B, 0.0, [V(5.4, 0, 2.6), V(4.62, 0, 2.88)]);
      face(s, B, 3.4, V(-1, 0, 0));
      reach(s, B, 8.0, 14.0, on(unit.object, V(0.36, 0.6, 0.08)), 'R');
    }
    if (A) walkTo(s, A, 0.5, [V(BX - 1.4, 0, -2.6), V(2.0, 0, -2.6)]);
    s.cam(3.0, { pos: V(11.5, 2.6, -6.5), target: V(6.8, 0.6, 0.0) });
    s.cam(8.0, { pos: V(8.8, 3.0, -7.5), target: V(4.8, 0.8, 0.0) });
    s.cam(11.0, { pos: V(-6.0, 4.5, -13.0), target: V(2.0, 1.1, 0.0) });
    s.cam(13.2, { pos: V(8.2, 1.05, -3.6), target: V(4.6, 0.75, 0.0), stop: true });
    s.cam(15.2, { pos: V(8.3, 1.1, -3.7), target: V(4.6, 0.75, 0.0), stop: true });
    s.cam(18, { pos: V(9.5, 2.6, -6.0), target: V(4.8, 0.6, 0.6), stop: true });
  });

  // ---------- Krok 11: podłączenie hamulca i cięgieł, regulacja ----------
  tl.step('podlaczenie_hamulca', 12, (s) => {
    s.set(pinCh, 0.1, [1, 1]);
    s.to(hlRod, 0.6, 1.2, 1); s.to(hlRod, 6.6, 7.2, 0);
    s.to(pinCh, 3.6, 5.2, [0, 1], 'inOut');
    s.to(hlAdj, 7.4, 8.0, 1); s.to(hlAdj, 10.8, 11.4, 0);
    if (B) {
      walkTo(s, B, 0.0, [V(3.7, 0, 2.4), V(3.7, 0, 1.6)]);
      face(s, B, 2.6, V(0.2, 0, -1));
      crouch(s, B, 2.7, 6.0);
      reach(s, B, 3.2, 5.6, on(pin), 'R');
      walkTo(s, B, 6.4, [V(2.0, 0, 1.75)]);
      face(s, B, 8.0, V(-0.2, 0, -1));
      crouch(s, B, 8.0, 11.0);
      reach(s, B, 8.4, 10.6, () => world(find('hamulec/nastawiacz').object, V(2.0, 0.82, 0.9)), 'R');
    }
    s.cam(2.0, { pos: V(1.6, 0.75, 1.9), target: V(3.9, 0.5, 0.0) });
    s.cam(4.4, { pos: V(2.4, 0.86, -0.3), target: V(3.95, 0.5, 0.08), stop: true });
    s.cam(6.4, { pos: V(2.45, 0.86, -0.25), target: V(3.95, 0.5, 0.12) });
    s.cam(8.6, { pos: V(0.3, 0.72, 2.3), target: V(1.9, 0.82, 0.6), stop: true });
    s.cam(12, { pos: V(0.25, 0.72, 2.35), target: V(1.9, 0.82, 0.6), stop: true });
  });

  // ---------- Krok 12: szczegółowa próba hamulca ----------
  tl.step('proba_hamulca', 28, (s) => {
    // urządzenie podjeżdża, wąż do sprzęgu hamulcowego nr 1, kurek końcowy nr 1 otwarty
    s.set(testerCh, 0.2, [0, 1, 0]);
    s.to(testerCh, 0.2, 2.8, [1, 1, 0], 'inOut');
    s.set(testerCh, 3.4, [1, 1, 1]);
    s.to(hlCock, 4.0, 4.5, 1); s.to(hlCock, 5.8, 6.4, 0);
    s.to(cocks[0], 4.4, 5.2, 0, 'inOut');
    // napełnianie
    s.to(gauges, 6.0, 7.0, { supply: 8, pipe: 0, handle: 0 }, 'out');
    s.to(gauges, 7.0, 11.0, { supply: 8, pipe: 5, handle: 0 }, 'inOut');
    s.to(hlPipe, 6.8, 7.4, 1); s.to(hlPipe, 10.6, 11.2, 0);
    // hamowanie: obniżenie ciśnienia w przewodzie, tłok wysuwa się, klocki dociskają koła, kontrola skoku tłoka
    s.to(gauges, 11.6, 13.0, { supply: 8, pipe: 3.5, handle: 1 }, 'inOut');
    s.to(pistonCh, 12.4, 14.2, 0.1, 'inOut');
    s.to(release, 12.4, 13.6, 0, 'inOut');
    s.to(hlCyl, 12.2, 12.8, 1); s.to(hlCyl, 17.0, 17.6, 0);
    s.set(rulerVis, 14.6, true); s.set(rulerVis, 17.4, false);
    s.to(hlBeams1, 15.0, 15.6, 1); s.to(hlBeams1, 20.4, 21.0, 0);
    // luzowanie
    s.to(gauges, 18.4, 20.4, { supply: 8, pipe: 5, handle: -1 }, 'inOut');
    s.to(pistonCh, 18.8, 20.4, 0, 'inOut');
    s.to(release, 18.8, 20.0, 1, 'inOut');
    // kontrola szczelności: rękojeść w położeniu jazdy, wskazówka przewodu stoi
    s.to(gauges, 20.8, 21.4, { supply: 8, pipe: 5, handle: 0 }, 'inOut');
    s.to(hlPipe, 21.6, 22.2, 1); s.to(hlPipe, 26.4, 27.0, 0);
    if (B) {
      walkTo(s, B, 0.0, [V(5.6, 0, 2.7), V(TESTER_POS.x + 0.5, 0, TESTER_POS.z + 0.7)]);
      walkTo(s, B, 3.0, [V(7.6, 0, 1.0)]);
      face(s, B, 3.9, V(-1, 0, -0.3));
      reach(s, B, 4.2, 5.4, on(cockHandles[0], V(-0.05, 0.03, 0)), 'R');
      walkTo(s, B, 5.8, [V(TESTER_POS.x + 0.85, 0, TESTER_POS.z - 0.15)]);
      face(s, B, 6.6, V(-1, 0, 0.1));
      reach(s, B, 6.6, 26.0, () => world(tester.object, V(0, 0.48, 0.3)), 'R');
    }
    if (A) {
      walkTo(s, A, 6.0, [V(1.0, 0, -2.4)]);
      face(s, A, 10.0, V(0, 0, 1));
    }
    s.cam(1.6, { pos: V(10.6, 1.8, 3.4), target: V(8.0, 0.5, 1.6) });
    s.cam(4.6, { pos: V(7.5, 2.2, 2.1), target: V(6.45, 0.8, 0.32), stop: true });
    s.cam(9.0, { pos: V(10.2, 1.5, 3.4), target: V(8.2, 0.55, 2.1), stop: true });
    s.cam(12.6, { pos: V(2.6, 0.72, 2.1), target: V(1.0, 0.82, 0.7) });
    s.cam(14.6, { pos: V(1.9, 0.72, 1.8), target: V(1.0, 0.82, 0.7), stop: true });
    s.cam(16.4, { pos: V(1.95, 0.72, 1.85), target: V(1.0, 0.82, 0.7) });
    s.cam(18.0, { pos: V(4.45, 0.33, 1.9), target: V(4.4, 0.47, 0.7), stop: true });
    s.cam(20.4, { pos: V(4.47, 0.34, 1.92), target: V(4.4, 0.47, 0.7), stop: true });
    s.cam(23.0, { pos: V(10.2, 1.5, 3.4), target: V(8.2, 0.55, 2.1), stop: true });
    s.cam(28, { pos: V(10.3, 1.55, 3.45), target: V(8.2, 0.55, 2.1), stop: true });
  });

  // ---------- Krok 13: pomiary, znaki, zdjęcie zabezpieczeń, odjazd ----------
  tl.step('pomiary_odjazd', 36, (s) => {
    // pomiar profilu nowego koła, znak numeru zestawu
    s.set(gaugeVis, 2.4, true); s.set(gaugeVis, 6.4, false);
    s.to(hlNewWheel, 2.0, 2.6, 1); s.to(hlNewWheel, 6.2, 6.8, 0);
    s.to(hlNumber, 6.8, 7.4, 1); s.to(hlNumber, 9.4, 10.0, 0);
    if (A) {
      walkTo(s, A, 0.0, [V(GAUGE_POS.x, 0, -1.7)]);
      face(s, A, 1.6, V(0, 0, 1));
      crouch(s, A, 1.7, 6.6);
      reach(s, A, 2.2, 6.2, () => GAUGE_POS.clone().add(V(0.1, 0.05, 0)), 'R');
      walkTo(s, A, 7.0, [V(-3.4, 0, -1.95), V(-3.3, 0, -1.62)]);
      face(s, A, 11.2, V(0, 0, 1));
      crouch(s, A, 11.3, 13.4);
      reach(s, A, 11.7, 13.0, on(chocks[1].obj, V(-0.12, 0.1, 0)), 'both');
      walkTo(s, A, 13.8, [V(-3.4, 0, -2.6), V(2.0, 0, -2.6), V(8.6, 0, -2.6), V(10.6, 0, 3.2), V(11.4, 0, 3.6)]);
    }
    // urządzenie do próby odłączone i odjeżdża, kurek nr 1 zamknięty, kliny i tablica zdjęte
    s.set(testerCh, 0.6, [1, 1, 0]);
    s.to(cocks[0], 0.4, 1.2, Math.PI / 2, 'inOut');
    s.to(testerCh, 1.2, 4.0, [0, 1, 0], 'inOut');
    s.set(testerCh, 4.1, [0, 0, 0]);
    chocks.forEach((c, i) => {
      const t = 11.9 + (i < 2 ? 0 : 0.3) + (c.s > 0 ? 0.2 : 0);
      s.to(chockCh[i].pos, t, t + 0.9, c.final.clone().add(V(0, 0.25, c.s * 0.7)), 'in');
      s.set(chockCh[i].vis, t + 0.95, false);
    });
    if (B) {
      walkTo(s, B, 4.4, [V(12.4, 0, 2.75)]);
      face(s, B, 7.0, V(0.6, 0, -0.4));
      reach(s, B, 7.2, 8.6, on(sign.object, V(0, 0.75, 0)), 'both');
      walkTo(s, B, 9.0, [V(11.6, 0, 3.5)]);
    }
    s.to(signPos, 7.6, 8.8, V(12.0, 0.4, 2.6), 'inOut');
    s.set(signVis, 8.9, false);
    // pracownicy wsiadają, podpory chowają się, samochód odjeżdża
    if (B) s.set(B.vis, 12.2, false);
    if (A) s.set(A.vis, 29.2, false);
    s.to(outrig, 29.4, 30.8, [1, 0]);
    s.to(outrig, 30.8, 32.2, [0, 0]);
    s.to(truckX, 32.4, 36, TRUCK.x + 40, 'in');
    // stary zestaw (obiekt sceny) jedzie na skrzyni razem z samochodem – ta sama droga i to samo przyspieszenie
    s.to(oldCh, 32.4, 36, { p: OLD_ON_BED.clone().add(V(40, 0, 0)), a: -ROLL_OUT / WHEEL_R + rollA(SET_OUT), v: 1 }, 'in');
    // kamera
    s.cam(2.6, { pos: V(GAUGE_POS.x - 2.7, 1.45, -3.9), target: V(GAUGE_POS.x, 0.6, -0.72) });
    s.cam(5.6, { pos: V(GAUGE_POS.x - 2.8, 1.5, -4.0), target: V(GAUGE_POS.x, 0.62, -0.72), stop: true });
    s.cam(7.6, { pos: V(7.4, 1.6, 4.3), target: V(5.4, 1.08, 1.4), stop: true });
    s.cam(9.6, { pos: V(7.5, 1.65, 4.4), target: V(5.4, 1.08, 1.4) });
    s.cam(12.4, { pos: V(-1.0, 1.9, -5.0), target: V(-4.2, 0.1, -0.8), stop: true });
    s.cam(14.0, { pos: V(-0.8, 2.0, -5.2), target: V(-4.0, 0.2, -0.8) });
    s.cam(20.0, { pos: V(16.0, 4.5, -12.0), target: V(8.0, 1.2, 2.0) });
    s.cam(30.0, { pos: V(19.0, 5.0, -13.5), target: V(10.0, 1.3, 3.0) });
    s.cam(33.0, { pos: V(14.0, 6.0, -16.0), target: V(8.0, 1.3, 2.0) });
    // na końcu ujęcie ogólne (pod planszą zakończenia)
    s.cam(36, { pos: V(-2.0, 10.0, -25.0), target: V(0.5, -3.2, 0.0), stop: true }); // wagon nad planszą zakończenia
  });

  return {
    tl,
    // do sprawdzania kolizji (src/show/collide.js, ?debug)
    parts: { root, hds, jacks, unit, chocks, sign, hanger, people, pivot, oldSet: oldSet.object, newSet: newWorld.object, newInBogie: newInBogie.object, trestles: trestles.map((t) => t.obj), tester: tester.object },
    dispose() {
      for (const o of added) {
        o.removeFromParent();
        o.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
      }
    },
  };
}
