// Płynna animacja rozkładania i zdejmowania części.
// Położenie części = położenie bazowe + explode × (stopień rozłożenia rodzica)
//                                      + remove  × (stopień zdjęcia)
// Obrót części     = obrót bazowy + removeRot × (stopień zdjęcia / otwarcia)
// Część z param.nosnik (np. znak oznakowania namalowany na ścianie) przesuwa się dodatkowo
// razem z częścią-nośnikiem (np. "pudlo/sciana_boczna_1"), żeby po rozłożeniu wagonu nie wisiała w powietrzu.
import * as THREE from 'three';
import { walk } from './dataLoader.js';

const SPEED = 5; // im większe, tym szybciej (wykładnicze dochodzenie do celu)

export class Animator {
  constructor(root) {
    this.root = root;
    // Uniesienie całego wagonu nad tor [m] (patrz neededLift): bieżące i docelowe
    this.curLift = 0;
    this.lift = 0;
  }

  // Wywoływane co klatkę. Zwraca true, gdy któraś część właśnie skończyła się zdejmować
  // (wtedy trzeba odświeżyć widoczność).
  update(dt) {
    const k = 1 - Math.exp(-dt * SPEED);
    let removalChanged = false;
    this.curLift = approach(this.curLift, this.lift, k);
    this.root.object.position.y = this.curLift;
    for (const n of walk(this.root)) {
      if (!n.parent) continue;
      const o = n.object, u = o.userData;
      const targetE = n.parent.exploded ? 1 : 0;
      const targetR = n.removed ? 1 : 0;
      const wasDone = u.curR > 0.97;
      u.curE = approach(u.curE, targetE, k);
      u.curR = approach(u.curR, targetR, k);
      if ((u.curR > 0.97) !== wasDone) removalChanged = true;
      o.position.copy(u.basePos)
        .addScaledVector(u.explode, u.curE)
        .addScaledVector(u.remove, u.curR);
      if (u.removeRot) setOpenRotation(o, u.curR);
      applyOpenAnim(n, u.curR);
      applyCarrier(n, this.root, o);
    }
    return removalChanged;
  }

  // Od razu położenia końcowe, bez animacji
  finish() { for (let i = 0; i < 3; i++) this.update(100); }

  // Czy coś się jeszcze rusza
  isMoving() {
    if (Math.abs(this.curLift - this.lift) > 0.002) return true;
    for (const n of walk(this.root)) {
      if (!n.parent) continue;
      const u = n.object.userData;
      if (Math.abs(u.curE - (n.parent.exploded ? 1 : 0)) > 0.002) return true;
      if (Math.abs(u.curR - (n.removed ? 1 : 0)) > 0.002) return true;
    }
    return false;
  }
}

// ---------- Tor (y = 0 to wierzch główki szyny) ----------
// Części rozkładane w dół (zestaw kołowy, cylinder hamulcowy, zsuwnie…) nie mogą wejść w szyny i podkłady.
// Zamiast skracać rozkładanie, unosimy cały wagon o tyle, ile brakuje – jak na podnośnikach.
const RAIL_CLEARANCE = 0.03;

// Najniższy punkt części (z podczęściami) w układzie sceny; Infinity, gdy nie ma siatek
export function lowestPoint(node, skip = null) {
  let y = Infinity;
  for (const n of walk(node)) {
    if (skip?.(n)) continue;
    for (const m of n.meshes ?? []) y = Math.min(y, box.setFromObject(m).min.y);
  }
  return y;
}
const box = new THREE.Box3();

// Zapamiętuje najniższy punkt każdej części w złożonym wagonie (wołane raz, zaraz po zbudowaniu modelu).
// Koła dotykają szyn, a obrzeża są poniżej ich wierzchu – te części mogą zostać tak nisko jak w złożonym wagonie.
export function rememberBase(root) {
  root.object.updateMatrixWorld(true);
  for (const n of walk(root)) n.baseLow = lowestPoint(n);
}

// O ile trzeba unieść wagon, żeby części bieżącego poziomu nie wchodziły w tor.
// Wołać, gdy części stoją w położeniach końcowych, a wagon na wysokości 0.
export function neededLift(focus, skip = null) {
  let lift = 0;
  for (const c of focus.children.length ? focus.children : [focus]) {
    if (skip?.(c)) continue;
    const low = lowestPoint(c, skip);
    if (low !== Infinity) lift = Math.max(lift, Math.min(c.baseLow ?? RAIL_CLEARANCE, RAIL_CLEARANCE) - low);
  }
  return lift > 0.005 ? lift : 0;
}

function approach(cur, target, k) {
  const v = cur + (target - cur) * k;
  return Math.abs(target - v) < 0.0005 ? target : v;
}

// Ruch wewnątrz części przy otwieraniu (userData.onOpen(t) ustawiony przez builder, np. łuki
// i fałdy plandeki składanej harmonijkowo). t = stopień otwarcia najbliższej otwieranej części
// (ona sama albo przodek z „Otwórz”) – dzięki temu jedno „Otwórz” rusza wieloma podczęściami.
// t zapisywany w node._openT (drzewo przechodzone od korzenia, więc przodek jest już policzony).
export function applyOpenAnim(n, curR) {
  const u = n.object.userData;
  n._openT = u.opens ? curR : (n.parent?._openT ?? 0);
  if (u.onOpen) u.onOpen(n._openT);
}

// Obrót części otwieranej (np. klapy): obrót bazowy + removeRot × t
export function setOpenRotation(o, t) {
  const b = o.userData.baseRot, r = o.userData.removeRot;
  o.rotation.set(b.x + r.x * t, b.y + r.y * t, b.z + r.z * t, b.order);
}

// ---------- Nośnik (param.nosnik) ----------

// Część-nośnik dla węzła (ścieżka względem wagonu, np. "ostoja/ostojnica_1"); null, gdy brak
export function carrierOf(node, root) {
  if (node._carrier !== undefined) return node._carrier;
  const p = node.param?.nosnik;
  let found = null;
  if (p) {
    const full = `${root.path}/${p}`;
    for (const n of walk(root)) if (n.path === full) { found = n; break; }
    if (!found) console.warn(`[model] Brak nośnika "${p}" dla ${node.path}`);
  }
  node._carrier = found;
  return found;
}

// Znak „jedzie” razem z nośnikiem: bieżące położenie i obrót nośnika względem jego położenia bazowego
// (rozłożenie, zdjęcie, otwarcie klapy) są nakładane na znak. Liczone w układzie wspólnego przodka,
// więc działa też dla obróconych zespołów (np. drugi człon, otwierana klapa).
// Nośnik musi być wcześniej w drzewie (jest już przeliczony w tej klatce).
const mNow = new THREE.Matrix4(), mBase = new THREE.Matrix4(), mTmp = new THREE.Matrix4(), mObj = new THREE.Matrix4();
const qTmp = new THREE.Quaternion(), vScale = new THREE.Vector3(), eTmp = new THREE.Euler();
export function applyCarrier(node, root, obj) {
  const c = carrierOf(node, root);
  if (!c) return;
  // obrót znaku od nowa z położenia bazowego (inaczej narastałby z klatki na klatkę)
  const u0 = obj.userData;
  if (u0?.baseRot && !u0.removeRot) obj.rotation.copy(u0.baseRot);
  // macierze nośnika: bieżąca i bazowa, od pierwszego przodka niewspólnego ze znakiem w dół
  mNow.identity(); mBase.identity();
  for (let n = c; n && n.parent && !isAncestor(n, node); n = n.parent) {
    const o = n.object, u = o.userData;
    mNow.premultiply(mTmp.compose(o.position, o.quaternion, vScale.set(1, 1, 1)));
    qTmp.setFromEuler(u.baseRot ?? eTmp.set(0, 0, 0));
    mBase.premultiply(mTmp.compose(u.basePos ?? o.position, qTmp, vScale.set(1, 1, 1)));
  }
  // zmiana = bieżąca × odwrotność bazowej, nałożona na własne położenie znaku
  mNow.multiply(mBase.invert());
  mObj.compose(obj.position, obj.quaternion, vScale.set(1, 1, 1)).premultiply(mNow);
  mObj.decompose(obj.position, obj.quaternion, vScale);
}
// Zgodność wstecz: tylko przesunięcie (pozycja) – używane przy liczeniu pudełka kamery
export function addCarrierOffset(node, root, pos) {
  const o = { position: pos.clone(), quaternion: new THREE.Quaternion() };
  applyCarrier(node, root, o);
  pos.copy(o.position);
}
function isAncestor(a, node) {
  for (let n = node.parent; n; n = n.parent) if (n === a) return true;
  return false;
}
