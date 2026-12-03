// Podniesienie jednego końca pudła na dwóch podnośnikach (pokaz „Wymiana zestawu kołowego”).
// Pudło z ostoją obraca się wokół poprzecznej osi (z) przechodzącej przez czop skrętu wózka,
// który zostaje pod wagonem. Kąt ma być najmniejszy, przy którym:
//  a) czop nad wytaczanym wózkiem wychodzi z gniazda skrętu,
//  b) wytaczany wózek na całej drodze (wzdłuż toru, na zewnątrz spod czoła) przechodzi pod
//     wszystkim, co zostaje na pudle: belką czołową, zwisającym sprzęgiem, hakiem, wężami
//     sprzęgów hamulcowych, stopniami manewrowymi…
// Metoda (szybka, liczona raz): dwie mapy wysokości na siatce co CELL –
//  spód pudła (najniższa powierzchnia nad każdym punktem, promień od dołu) i wierzch wózka
//  (najwyższa powierzchnia, promień od góry). Przechylenie obraca punkty mapy pudła wokół osi
//  czopu; prześwit = spód pudła − wierzch wózka w tym samym punkcie, dla każdego położenia wózka.
import * as THREE from 'three';

// Zapas nad najwyższym punktem wózka – SZACUNKOWE (brak publicznego źródła; wartość robocza pokazu)
export const LIFT_CLEARANCE = 0.05;

const UP = new THREE.Vector3(0, 1, 0);
const ray = new THREE.Raycaster();
const BOTH = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); // trafienia z obu stron ścianek

// Macierz obrotu o kąt a wokół osi z przechodzącej przez punkt pivot
export function tiltMatrix(pivot, a) {
  const m = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z);
  m.multiply(new THREE.Matrix4().makeRotationZ(a));
  m.multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
  return m;
}

const CELL = 0.025; // oczko map wysokości (m)
const DOWN = new THREE.Vector3(0, -1, 0);

// Szybkie wyszukiwanie siatek nad punktem (x, z): kubełki co 0,25 m
function binner(meshes) {
  const B = 0.25, bins = new Map();
  for (const m of meshes) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const box = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
    for (let i = Math.floor(box.min.x / B); i <= Math.floor(box.max.x / B); i++) {
      for (let k = Math.floor(box.min.z / B); k <= Math.floor(box.max.z / B); k++) {
        const key = `${i},${k}`;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(m);
      }
    }
  }
  return (x, z) => bins.get(`${Math.floor(x / B)},${Math.floor(z / B)}`) ?? [];
}

// Mapa wysokości: dla każdego punktu siatki pierwsze trafienie promienia (od dołu albo od góry)
function heightMap(meshes, [x0, x1], [z0, z1], fromBelow) {
  for (const m of meshes) m.material = BOTH_FOR(m);
  const near = binner(meshes);
  const nx = Math.round((x1 - x0) / CELL), nz = Math.round((z1 - z0) / CELL);
  const y = new Float32Array((nx + 1) * (nz + 1)).fill(NaN), part = new Array(y.length);
  const o = new THREE.Vector3();
  for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
    const x = x0 + i * CELL, z = z0 + k * CELL;
    const list = near(x, z);
    if (!list.length) continue;
    o.set(x, fromBelow ? -0.2 : 6, z);
    ray.set(o, fromBelow ? UP : DOWN);
    const hit = ray.intersectObjects(list, false)[0];
    if (!hit) continue;
    y[i * (nz + 1) + k] = hit.point.y;
    part[i * (nz + 1) + k] = hit.object.userData.part;
  }
  for (const m of meshes) m.material = m.userData.realMaterial;
  return { x0, z0, nx, nz, y, part };
}
// promienie trafiają ścianki z obu stron (bryły toczone mają różny obieg wierzchołków)
function BOTH_FOR(m) { m.userData.realMaterial = m.material; return BOTH; }

// Przygotowanie map (raz). bogieRange – zakres x wózka w położeniu wyjściowym, travel – droga wytaczania.
export function prepareLift({ lifted, bogie, pivot, bogieRange, travel, zRange = [-1.75, 1.75] }) {
  const top = heightMap(bogie, bogieRange, zRange, false);
  const under = heightMap(lifted, [bogieRange[0] - 0.3, bogieRange[1] + travel + 0.3], zRange, true);
  return { top, under, pivot };
}

// Najmniejszy prześwit (m) dla kąta "angle" i przesunięcia wózka dx.
// Zwraca { clearance, bogiePart, bodyPart, x } – najciaśniejsze miejsce.
export function clearanceAt({ top, under, pivot }, angle, dx) {
  const c = Math.cos(angle), s = Math.sin(angle);
  let best = { clearance: Infinity, bogiePart: null, bodyPart: null, x: 0 };
  const nzU = under.nz + 1, nzT = top.nz + 1;
  const kOff = Math.round((top.z0 - under.z0) / CELL);
  for (let i = 0; i <= top.nx; i++) for (let k = 0; k <= top.nz; k++) {
    const yt = top.y[i * nzT + k];
    if (Number.isNaN(yt)) continue;
    const xw = top.x0 + i * CELL + dx; // punkt wózka po przesunięciu
    const ku = k + kOff;
    // punkt mapy pudła, który po przechyleniu trafia nad xw (obrót przesuwa go o ok. (y − py)·kąt)
    const j0 = Math.round((xw - under.x0) / CELL);
    for (let j = j0 - 3; j <= j0 + 3; j++) {
      if (j < 0 || j > under.nx) continue;
      const yu = under.y[j * nzU + ku];
      if (Number.isNaN(yu)) continue;
      const rx = under.x0 + j * CELL - pivot.x, ry = yu - pivot.y;
      const xr = pivot.x + rx * c - ry * s;
      if (Math.abs(xr - xw) > CELL / 2) continue;
      const yr = pivot.y + rx * s + ry * c;
      const cl = yr - yt;
      if (cl < best.clearance) best = { clearance: cl, bogiePart: top.part[i * nzT + k], bodyPart: under.part[j * nzU + ku], x: xw };
    }
  }
  return best;
}

// Najmniejszy kąt podniesienia (rad); path – lista przesunięć wózka wzdłuż x
export function minLiftAngle(maps, path, { clearance = LIFT_CLEARANCE, maxAngle = 0.1 } = {}) {
  const ok = (a) => path.every((dx) => clearanceAt(maps, a, dx).clearance >= clearance);
  let lo = 0, hi = maxAngle;
  if (!ok(hi)) throw new Error('minLiftAngle: nawet największy kąt nie wystarcza');
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) hi = mid; else lo = mid;
  }
  return hi;
}

// Siatki do obliczeń z drzewa części wagonu (model zbudowany, macierze aktualne).
// liftedIds – dzieci korzenia podnoszone z pudłem; bogieId – wytaczany wózek; skip – części pomijane
// (np. cięgło odłączone od wózka i podwiązane).
// extra – dodatkowe obiekty podnoszone z pudłem (np. wieszak sprzęgu z pokazu)
export function collectMeshes(root, walk, { liftedIds, bogieId, skip = [], extra = [] }) {
  root.object.updateMatrixWorld(true);
  const lifted = [], bogie = [];
  for (const n of walk(root)) {
    const rel = n.path.split('/').slice(1).join('/');
    if (skip.some((s) => rel === s || rel.startsWith(`${s}/`))) continue;
    const top = rel.split('/')[0];
    const list = top === bogieId ? bogie : liftedIds.includes(top) ? lifted : null;
    if (!list) continue;
    n.object.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      let p = o;
      while (p && !p.userData.node) p = p.parent;
      if (p?.userData.node !== n) return;
      o.userData.part = rel;
      list.push(o);
    });
  }
  for (const e of extra) {
    e.updateMatrixWorld(true);
    e.traverse((o) => { if (o.isMesh && o.visible) { o.userData.part = e.name; lifted.push(o); } });
  }
  return { lifted, bogie };
}
