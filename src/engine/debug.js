// Tryb sprawdzania (tylko gdy w adresie jest ?debug). Nie jest potrzebny zwykłym użytkownikom.
// W konsoli przeglądarki dostępny jest obiekt "atlas":
//   atlas.overlaps()        – pary części z różnych zespołów, które na siebie zachodzą
//   atlas.find('wozek_1')   – węzeł po ścieżce (bez nazwy wagonu na początku)
//   atlas.openables()       – grupy części z „Otwórz” (grupa_otwierania albo pojedyncza część)
//   atlas.nav, atlas.root   – stan przeglądarki i drzewo części
// Parametry w adresie (np. do zrzutów z Chrome bez okna):
//   ?debug&overlaps                 – wypisz kolizje do konsoli po wczytaniu
//   ?debug&focus=wozek_1/zestaw_1   – wejdź w część
//   ?debug&open=a/b,c/d             – zdejmij / otwórz części (open=* – otwórz wszystkie części z „Otwórz”)
//   ?debug&overlaps&states=closed,all,groups – kolizje w kilku stanach w jednym uruchomieniu:
//                                     zamknięty, wszystko otwarte, każda grupa otwierania osobno
//                                     (wynik: „[debug] stan …: kolizje N”, na końcu „[debug] koniec”)
//   ?debug&explode                  – rozłóż bieżący poziom
//   ?debug&nonum                    – bez numerów pozycji (do zrzutów)
//   ?debug&cam=x,y,z,tx,ty,tz       – ustaw kamerę (pozycja i punkt, na który patrzy)
//   ?debug&props                   – podgląd rekwizytów pokazu (src/show/preview.js), &angle=3.5 – kąt podniesienia
//   ?debug&mobile&lazy              – profil telefonu z leniwym budowaniem szczegółów
import * as THREE from 'three';
import { walk } from './dataLoader.js';
import { openGroup } from './navigator.js';

export async function installDebug(cur, viewer, params) {
  const { root, nav, animator } = cur;
  const find = (path) => {
    for (const n of walk(root)) if (n.path === `${root.id}/${path}` || n.path === path) return n;
    console.warn(`[debug] Brak części ${path}`);
    return null;
  };
  window.atlas = { root, nav, viewer, find, overlaps: (o) => overlaps(root, o), callouts: cur.callouts, openables: () => openables(root) };

  if (params.has('focus')) { const n = find(params.get('focus')); if (n) nav.enter(n) || nav.select(n); }
  if (params.has('explode')) nav.explodeCurrent();
  if (params.has('nonum')) cur.callouts?.setEnabled(false);
  for (const p of (params.get('open') ?? '').split(',').filter(Boolean)) {
    if (p === '*') { for (const [, list] of openables(root)) for (const n of list) n.removed = true; nav.emit('visibility'); continue; }
    const n = find(p);
    if (n) nav.toggleRemoved(n);
  }
  // Chrome bez okna rysuje mało klatek – kończymy animacje od razu, żeby zrzut pokazał stan końcowy
  settle(nav, animator, viewer);
  // podgląd rekwizytów pokazu (src/show/preview.js), przed ustawieniem kamery z adresu
  if (params.has('props')) await (await import('../show/preview.js')).installPreview(cur, viewer, params);
  if (params.has('cam')) {
    const [x, y, z, tx, ty, tz] = params.get('cam').split(',').map(Number);
    // po animacji kamery z flyToBox
    viewer.fly = null;
    viewer.camera.position.set(x, y, z); viewer.controls.target.set(tx, ty, tz); viewer.controls.update(); viewer.invalidate();
  }
  if (params.has('overlaps') && params.has('states')) checkStates(cur, viewer, params.get('states').split(','));
  else if (params.has('overlaps')) {
    const list = overlaps(root, { log: false });
    console.log(`[debug] kolizje: ${list.length}`);
    for (const o of list.slice(0, 60)) console.log(`[debug] ${o.a} <> ${o.b}: ${o.size}`);
  }
}

// Grupy części z „Otwórz”: Map(nazwa grupy → lista węzłów). Grupa = param.grupa_otwierania
// (otwierają się razem, jak w przeglądarce) albo pojedyncza część.
export function openables(root) {
  const groups = new Map();
  for (const n of walk(root)) {
    if (!n.zdejmowalny || !n.object.userData.opens) continue;
    const key = openGroup(n) ?? n.path.split('/').slice(1).join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(n);
  }
  return groups;
}

// Kolizje w kolejnych stanach: closed – wszystko zamknięte, all – wszystko otwarte,
// groups – każda grupa otwierania osobno (pozostałe zamknięte)
function checkStates(cur, viewer, states) {
  const { root, nav, animator } = cur;
  const groups = openables(root);
  console.log(`[debug] grupy otwierania: ${groups.size}`);
  const setOpen = (nodes) => {
    for (const n of walk(root)) n.removed = false;
    for (const n of nodes) n.removed = true;
    nav.emit('visibility');
    settle(nav, animator, viewer);
  };
  const report = (name, only = null) => {
    const list = overlaps(root, { log: false, only });
    console.log(`[debug] stan ${name}: kolizje ${list.length}`);
    for (const o of list.slice(0, 20)) console.log(`[debug]   ${o.a} <> ${o.b}: ${o.size}`);
  };
  for (const st of states) {
    if (st === 'closed') { setOpen([]); report('closed'); }
    else if (st === 'all') { setOpen([...groups.values()].flat()); report('all'); }
    // pojedyncza grupa: tylko pary z jej częściami (pozostałe są jak w stanie zamkniętym)
    else if (st === 'groups') for (const [name, list] of groups) { setOpen(list); report(`group:${name}`, new Set(list)); }
  }
  setOpen([]);
  console.log('[debug] koniec');
}

// Natychmiastowe zakończenie rozkładania / zdejmowania i przelotu kamery
function settle(nav, animator, viewer) {
  for (let i = 0; i < 300; i++) animator.update(0.05);
  nav.emit('visibility');
  if (viewer.fly) viewer.fly.duration = 1e-4;
}

// Kolizje: dla każdej pary siatek z RÓŻNYCH zespołów (dzieci korzenia na głębokości "depth")
// 1) szukamy par, których prostopadłościany obejmujące zachodzą na siebie o więcej niż "tol",
// 2) sprawdzamy, czy wierzchołki jednej siatki leżą naprawdę WEWNĄTRZ drugiej
//    (promień w dwóch kierunkach przecina powierzchnię nieparzystą liczbę razy).
// Zgłaszamy pary z co najmniej "minInside" wierzchołkami w środku. Styk powierzchni nie jest zgłaszany.
// To nadal przybliżenie (np. siatki niedomknięte), wynik warto obejrzeć z bliska.
// only – zbiór węzłów: sprawdzane są tylko pary, w których jedna siatka należy do tych węzłów (lub ich dzieci)
export function overlaps(root, { depth = 1, tol = 0.01, log = true, ignore = [], minInside = 2, only = null } = {}) {
  root.object.updateMatrixWorld(true);
  const items = [];
  for (const n of walk(root)) {
    const chain = [];
    for (let p = n; p; p = p.parent) chain.unshift(p);
    if (chain.length <= depth) continue;
    const group = chain[depth].id;
    const sel = !only || chain.some((c) => only.has(c));
    for (const m of n.meshes ?? []) {
      if (!m.visible) continue;
      items.push({ group, sel, mesh: m, part: n.path.split('/').slice(1).join('/'), box: new THREE.Box3().setFromObject(m) });
    }
  }
  const found = new Map();
  const inter = new THREE.Box3(), size = new THREE.Vector3();
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.group === b.group || !(a.sel || b.sel)) continue;
      if (!a.box.intersectsBox(b.box)) continue;
      inter.copy(a.box).intersect(b.box).getSize(size);
      if (Math.min(size.x, size.y, size.z) <= tol) continue;
      const [pa, pb] = a.part < b.part ? [a.part, b.part] : [b.part, a.part];
      if (ignore.some((s) => pa.includes(s) || pb.includes(s))) continue;
      const key = `${pa}|${pb}`;
      const box = inter.clone().expandByScalar(-tol / 2);
      const inside = countInside(a.mesh, b.mesh, box) + countInside(b.mesh, a.mesh, box);
      if (inside < minInside) continue;
      if (!found.has(key) || found.get(key).inside < inside) {
        found.set(key, { a: pa, b: pb, inside, size: size.toArray().map((v) => v.toFixed(3)).join(' × ') + ' m' });
      }
    }
  }
  const list = [...found.values()].sort((x, y) => y.inside - x.inside);
  if (log) console.table(list);
  return list;
}

// Ile wierzchołków siatki "a" (z obszaru "box") leży wewnątrz siatki "b"
const ray = new THREE.Raycaster();
const DIRS = [new THREE.Vector3(1, 0.31, 0.17).normalize(), new THREE.Vector3(-0.23, -1, 0.41).normalize()];
const MAX_SAMPLES = 40; // ile wierzchołków sprawdzamy na parę (więcej = dokładniej, ale wolniej)
export function countInside(a, b, box) {
  const pos = a.geometry.attributes.position, v = new THREE.Vector3();
  const cand = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(a.matrixWorld);
    if (box.containsPoint(v)) cand.push(v.clone());
  }
  const step = Math.max(1, Math.floor(cand.length / MAX_SAMPLES));
  let n = 0;
  for (let i = 0; i < cand.length; i += step) {
    let all = true;
    for (const d of DIRS) {
      ray.set(cand[i], d);
      const hits = ray.intersectObject(b, false).filter((h) => h.distance > 1e-4);
      if (hits.length % 2 === 0) { all = false; break; }
    }
    if (all && ++n >= 10) break; // wystarczy, żeby zgłosić
  }
  return n;
}
