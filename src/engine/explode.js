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
  }

  // Wywoływane co klatkę. Zwraca true, gdy któraś część właśnie skończyła się zdejmować
  // (wtedy trzeba odświeżyć widoczność).
  update(dt) {
    const k = 1 - Math.exp(-dt * SPEED);
    let removalChanged = false;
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
      addCarrierOffset(n, this.root, o.position);
      if (u.removeRot) setOpenRotation(o, u.curR);
    }
    return removalChanged;
  }

  // Czy coś się jeszcze rusza
  isMoving() {
    for (const n of walk(this.root)) {
      if (!n.parent) continue;
      const u = n.object.userData;
      if (Math.abs(u.curE - (n.parent.exploded ? 1 : 0)) > 0.002) return true;
      if (Math.abs(u.curR - (n.removed ? 1 : 0)) > 0.002) return true;
    }
    return false;
  }
}

function approach(cur, target, k) {
  const v = cur + (target - cur) * k;
  return Math.abs(target - v) < 0.0005 ? target : v;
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

// Dodaje do pozycji węzła bieżące przesunięcie nośnika i jego przodków (rozłożenie / zdjęcie).
// Nośnik musi być wcześniej w drzewie (jest już przeliczony w tej klatce).
const tmp = new THREE.Vector3();
export function addCarrierOffset(node, root, pos) {
  const c = carrierOf(node, root);
  if (!c) return;
  for (let n = c; n && n.parent; n = n.parent) {
    // przodkowie wspólni ze znakiem przesuwają już sam znak – ich nie liczymy
    if (isAncestor(n, node)) break;
    pos.add(tmp.copy(n.object.position).sub(n.object.userData.basePos));
  }
}
function isAncestor(a, node) {
  for (let n = node.parent; n; n = n.parent) if (n === a) return true;
  return false;
}
