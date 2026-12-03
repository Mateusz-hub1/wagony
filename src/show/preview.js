// Podgląd rekwizytów pokazu (tylko tryb sprawdzania: ?debug&props). Nieruchoma scena do zrzutów:
// teren, przechylone pudło na dwóch podnośnikach, wytoczony wózek nr 1 z ramą podniesioną żurawiem,
// samochód z żurawiem na podporach, kliny, tablica, urządzenie do próby hamulca przy sprzęgu.
import * as THREE from 'three';
import { walk } from '../engine/dataLoader.js';
import { collectMeshes, prepareLift, minLiftAngle, clearanceAt, tiltMatrix } from './lift.js';
import { buildTerrain, GROUND_Y } from './props/terrain.js';
import { buildHDS } from './props/hds.js';
import { buildJack } from './props/jack.js';
import { buildChock, buildSign } from './props/site.js';
import { buildBrakeTester } from './props/brakeTester.js';
import { buildWheelsetProp } from './props/wheelset.js';
import { createWorker } from './props/workerGlb.js';
import { buildPowerUnit } from './props/powerUnit.js';
import { hungQuaternion, buildCouplingHanger } from './couplingHang.js';
import { enterDaylight } from './environment.js';

// Części wagonu podnoszone razem z pudłem (dzieci korzenia)
export const LIFTED = ['pudlo', 'ostoja', 'ciegla_zderzaki_1', 'ciegla_zderzaki_2', 'hamulec', 'oznakowanie'];
const SLEEPER_TOP = -0.179;   // wierzch podkładu (track.js: −172 mm szyna − 7 mm przekładka)
const BALLAST_TOP = SLEEPER_TOP - 0.17;

export async function installPreview(cur, viewer, params) {
  const { root, animator, builders } = cur;
  // animacja rozkładania wyłączona – sami ustawiamy położenia części
  animator.update = () => false;
  animator.isMoving = () => false;
  const find = (p) => [...walk(root)].find((n) => n.path === `${root.id}/${p}`);
  // sprzęg śrubowy końca z wózkiem nr 1 zawieszony na wieszaku (krok 2)
  find('ciegla_zderzaki_1/sprzeg_srubowy').object.quaternion.copy(hungQuaternion());
  const hanger = buildCouplingHanger();
  find('ciegla_zderzaki_1').object.add(hanger);

  // --- kąt podniesienia (liczony z modelu) ---
  const t0 = performance.now();
  const g2 = find('wozek_2/gniazdo_skretu');
  const pivot = g2.object.getWorldPosition(new THREE.Vector3());
  pivot.y += 0.02;
  const { lifted, bogie } = collectMeshes(root, walk, { liftedIds: LIFTED, bogieId: 'wozek_1', extra: [hanger] });
  const maps = prepareLift({ lifted, bogie, pivot, bogieRange: [2.9, 6.1], travel: 4.6 });
  const path = []; for (let d = 0; d <= 4.6; d += 0.05) path.push(d);
  const angle = params.has('angle') ? THREE.MathUtils.degToRad(+params.get('angle')) : minLiftAngle(maps, path);
  const worst = path.map((dx) => ({ dx, ...clearanceAt(maps, angle, dx) })).sort((a, b) => a.clearance - b.clearance)[0];
  console.log(`[pokaz] kąt podniesienia ${THREE.MathUtils.radToDeg(angle).toFixed(2)}°, przy podnośniku ${((4.8 - pivot.x) * Math.sin(angle)).toFixed(3)} m, ` +
    `przy czopie wózka 1 ${((4.5 - pivot.x) * Math.sin(angle)).toFixed(3)} m; najciaśniej ${worst.clearance.toFixed(3)} m (${worst.bogiePart} / ${worst.bodyPart}, dx ${worst.dx.toFixed(2)}) – ${(performance.now() - t0).toFixed(0)} ms`);

  // --- przechylenie pudła ---
  const tilt = tiltMatrix(pivot, angle);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
  for (const id of LIFTED) {
    const o = find(id).object;
    o.position.applyMatrix4(tilt);
    o.quaternion.premultiply(q);
  }
  // --- wózek nr 1 wytoczony, rama podniesiona ---
  const DX = 4.5, FRAME_UP = 0.4;
  const w1 = find('wozek_1');
  w1.object.position.x += DX;
  for (const id of ['rama', 'gniazdo_skretu', 'slizg_1', 'slizg_2', 'usprezynowanie_1', 'usprezynowanie_2', 'usprezynowanie_3', 'usprezynowanie_4', 'hamulec_wozka']) {
    find(`wozek_1/${id}`).object.position.y += FRAME_UP;
  }
  // stary zestaw wytoczony spod ramy (wagonowy zestaw_1 zastąpiony rekwizytem)
  const z1 = find('wozek_1/zestaw_1');
  z1.object.visible = false;
  const old = await buildWheelsetProp(z1, builders, { worn: true });
  old.object.position.copy(z1.object.position).add(new THREE.Vector3(1.4, 0, 0));
  w1.object.add(old.object);

  // --- teren zamiast zwykłego toru i siatki ---
  enterDaylight(viewer, { ssao: !params.has('bez_ssao') });
  const terrain = buildTerrain();
  viewer.scene.add(terrain);

  // --- podnośniki pod znakami ▼ końca z wózkiem nr 1 ---
  const contactY = 0.904;   // spód ostojnicy przy znaku (z modelu Eaos)
  const jacks = [];
  for (const s of [1, -1]) {
    const j = buildJack({ height: contactY - SLEEPER_TOP, pack: { x0: 1.31 - 1.365, h: SLEEPER_TOP - BALLAST_TOP }, inletSide: s });
    j.object.position.set(4.8, SLEEPER_TOP, s * 1.365);
    j.object.rotation.y = -s * Math.PI / 2; // pompa i dźwignia na zewnątrz toru
    j.set((4.8 - pivot.x) * Math.sin(angle));
    viewer.scene.add(j.object);
    jacks.push(j);
  }

  // --- samochód z żurawiem na drodze, podpory wysunięte, hak nad ramą wózka ---
  const hds = buildHDS();
  hds.object.position.set(9.6, GROUND_Y + 0.02, 5.15);
  viewer.scene.add(hds.object);
  hds.setOutriggers(1, 1);
  const bogieTop = new THREE.Vector3(4.5 + DX, 0.95 + FRAME_UP + 1.3, 0);
  hds.reach(bogieTop, { b: -0.05 });
  const frameW = find('wozek_1/rama').object;
  hds.setSlings([1, -1].map((s) => frameW.localToWorld(new THREE.Vector3(0, 0.95, s * 1.0))));
  // nowy zestaw na skrzyni samochodu (na podkładkach)
  const fresh = await buildWheelsetProp(z1, builders, { worn: false });
  fresh.object.position.set(-3.55, hds.dims.bedY + 0.1 + 0.46, 0);
  hds.object.add(fresh.object);

  // --- kliny pod kołami wózka nr 2 (obie strony obu zestawów, na zewnątrz) ---
  // początek klina 0,26 m od styku koła z szyną – lico klina przylega do obwodu koła Ø920
  for (const [x, dir] of [[-4.5 - 0.9 - 0.26, 1], [-4.5 + 0.9 + 0.26, -1]]) for (const s of [1, -1]) {
    const c = buildChock();
    c.object.position.set(x, 0, s * 0.7535);
    c.object.rotation.y = dir > 0 ? 0 : Math.PI;
    viewer.scene.add(c.object);
  }
  // --- tablica przy torze ---
  const sign = buildSign();
  sign.object.position.set(-8.5, BALLAST_TOP + 0.02, 2.2);
  sign.object.rotation.y = 0.3;
  viewer.scene.add(sign.object);

  // --- urządzenie do próby hamulca przy czole z wózkiem nr 2, wąż do sprzęgu hamulcowego ---
  const tester = buildBrakeTester();
  tester.object.position.set(-8.4, GROUND_Y + 0.02, 2.75);
  tester.object.rotation.y = -0.25;
  viewer.scene.add(tester.object);
  tester.object.updateMatrixWorld(true);
  const hc = find('hamulec/sprzeg_hamulcowy_2').object;
  hc.updateMatrixWorld(true);
  const headW = new THREE.Box3().setFromObject(hc);
  const end = tester.object.worldToLocal(new THREE.Vector3((headW.min.x + headW.max.x) / 2 - 0.05, headW.min.y + 0.02, (headW.min.z + headW.max.z) / 2 + 0.08));
  tester.setHoseEnd(end, { minY: tester.object.worldToLocal(new THREE.Vector3(0, 0.1, 0)).y });
  tester.set({ supply: 8, pipe: 5, handle: 0 });

  // agregat hydrauliczny na poboczu, węże do obu podnośników (wąż do dalszego przez tor za wózkiem nr 1)
  const unit = buildPowerUnit();
  unit.object.position.set(3.85, GROUND_Y + 0.01, 2.95);
  viewer.scene.add(unit.object);
  unit.set(1, 0);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const inNear = jacks[0].inletWorld(), inFar = jacks[1].inletWorld();
  unit.routeHose(0, [V(4.35, -0.42, 2.75), V(4.45, -0.36, 1.95), V(4.5, -0.32, 1.5), inNear.clone().add(V(-0.15, -0.02, 0)), inNear]);
  unit.routeHose(1, [V(3.9, -0.43, 2.55), V(2.85, -0.42, 2.25), V(2.7, -0.34, 1.6), V(2.7, -0.16, 1.15), V(2.7, 0.04, 0.75), V(2.7, -0.16, 0.2),
    V(2.7, -0.16, -0.2), V(2.7, 0.04, -0.75), V(2.7, -0.16, -1.15), V(3.1, -0.33, -1.5), V(4.1, -0.32, -1.52), inFar.clone().add(V(-0.15, -0.02, 0)), inFar]);

  // pracownik (model .glb) przy podnośniku i agregacie – praca rękami przy zaworach
  let worker = null;
  try {
    worker = await createWorker();
    worker.object.position.set(4.22, GROUND_Y + 0.01, 2.62);
    worker.object.rotation.y = +(params.get('obrot') ?? -2.2); // przodem do zaworów agregatu
    viewer.scene.add(worker.object);
    worker.play(0, params.get('anim') ?? 'work');
    worker.crouch(0, +(params.get('kucanie') ?? 0));
    worker.pose(+(params.get('t') ?? 0.6));
    if (params.get('props') === 'bez_postaci') worker.object.visible = false;
  } catch (e) { console.error('[pokaz] postać', e); }

  viewer.setShadowArea(new THREE.Vector3(2, 0, 2), 14);
  viewer.invalidate();
  window.atlas.pokaz = { angle, pivot, maps, hds, jacks, tester, find, worker };
}
