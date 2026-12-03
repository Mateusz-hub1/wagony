// Sprawdzanie kolizji w pokazie (tylko tryb ?debug): oś czasu próbkowana co "step" s, w każdej chwili
// pary siatek z RÓŻNYCH grup (pudło z ostoją, wózek 1, wózek 2, rekwizyty, szyny), których prostopadłościany
// zachodzą na siebie o więcej niż "tol", są sprawdzane dokładniej: ile wierzchołków jednej siatki leży
// wewnątrz drugiej (jak atlas.overlaps() w src/engine/debug.js). Pary stykające się już w pierwszej
// klatce (np. czop w gnieździe, koło na szynie) są pomijane – zgłaszane są tylko nowe.
// Postacie pracowników nie są sprawdzane (siatki ze szkieletem – prostopadłościany z pozy spoczynkowej).
// Użycie w konsoli: await pokaz.check()  albo  await pokaz.check({ step: 0.1, from: 52, to: 70 })
import * as THREE from 'three';
import { countInside } from '../engine/debug.js';

const visibleChain = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

export async function checkCollisions({ player, show, viewer }, { step = 0.25, from = 0, to = Infinity, tol = 0.01, minInside = 2, allow = [] } = {}) {
  const { root, hds, jacks, unit, chocks, sign, hanger } = show.parts;
  const tl = player.tl;
  // grupy siatek
  const items = [];
  const addGroup = (group, obj, label = (m) => m.userData.owner?.path?.split('/').slice(1).join('/') ?? obj.name) => {
    obj.traverse((m) => {
      if (!m.isMesh || m.isSkinnedMesh) return;
      items.push({ group, mesh: m, part: label(m), box: new THREE.Box3() });
    });
  };
  for (const c of root.children) {
    if (c.id === 'wozek_1' || c.id === 'wozek_2') {
      // zestawy kołowe osobno od reszty wózka (rama, usprężynowanie, hamulec) – kolizje rama–maźnica
      for (const ch of c.children) addGroup(ch.id.startsWith('zestaw') ? `${c.id} zestawy` : c.id, ch.object);
    } else addGroup('pudlo', c.object);
  }
  addGroup('hds', hds.object, () => 'samochód z żurawiem');
  jacks.forEach((j, i) => addGroup(`podnośnik ${i + 1}`, j.object, () => `podnośnik ${i + 1}`));
  addGroup('agregat', unit.object, (m) => (m.geometry.type === 'TubeGeometry' ? 'wąż' : 'agregat'));
  chocks.forEach((c, i) => addGroup(`klin ${i + 1}`, c.obj, () => `klin ${i + 1}`));
  addGroup('tablica', sign.object, () => 'tablica');
  const { oldSet, newSet, trestles = [] } = show.parts;
  if (oldSet) addGroup('zestaw stary', oldSet, () => 'zestaw stary');
  if (newSet) addGroup('zestaw nowy', newSet, () => 'zestaw nowy');
  // nowy zestaw zamontowany w wózku: części nazwane jak w zestawie wagonu (wozek_1/zestaw_1/...), żeby
  // styki istniejące w modelu (np. wstawki klocków przy kołach) były rozpoznane jak w pierwszej klatce
  if (show.parts.newInBogie) addGroup('wozek_1 zestawy', show.parts.newInBogie, (m) => (m.userData.owner?.path ?? 'zestaw').replace(/^pokaz_zestaw_1/, 'wozek_1/zestaw_1'));
  trestles.forEach((t, i) => addGroup(`kozioł ${i + 1}`, t, () => `kozioł ${i + 1}`));
  if (show.parts.tester) addGroup('urządzenie do próby', show.parts.tester, (m) => (m.geometry.type === 'TubeGeometry' ? 'wąż urządzenia' : 'urządzenie do próby'));
  // szyny toru (z terenu pokazu)
  viewer.scene.traverse((o) => { if (o.name === 'tor') o.children.filter((r) => r.isGroup).forEach((r) => addGroup('szyny', r, () => 'szyna')); });
  // hak wieszaka należy do pudła (jest na belce czołowej)
  for (const it of items) if (hanger && it.mesh.parent === hanger) it.group = 'pudlo';

  const inter = new THREE.Box3(), size = new THREE.Vector3();
  const pairsAt = (T, tolT = tol) => {
    player.seek(T, { blend: false });
    viewer.scene.updateMatrixWorld(true);
    const live = items.filter((it) => visibleChain(it.mesh));
    for (const it of live) {
      if (!it.mesh.geometry.boundingBox) it.mesh.geometry.computeBoundingBox();
      it.box.copy(it.mesh.geometry.boundingBox).applyMatrix4(it.mesh.matrixWorld);
    }
    const out = [];
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.group === b.group || !a.box.intersectsBox(b.box)) continue;
      if (a.group === 'szyny' && b.group === 'szyny') continue;
      const wheels = (g) => g.endsWith('zestawy') || g.startsWith('zestaw ');
      if ((a.group === 'szyny' && wheels(b.group)) || (b.group === 'szyny' && wheels(a.group))) continue; // koło na szynie
      inter.copy(a.box).intersect(b.box).getSize(size);
      if (Math.min(size.x, size.y, size.z) <= tolT) continue;
      const [pa, pb] = a.part < b.part ? [a.part, b.part] : [b.part, a.part];
      out.push({ key: `${pa} | ${pb}`, a, b, box: inter.clone().expandByScalar(-tolT / 2) });
    }
    return out;
  };
  // styki z pierwszej klatki (także najmniejsze – bez tolerancji) – pomijane; to styki istniejące w modelu,
  // np. ślizgi boczne pod belką skrętową, klocki przy kołach
  const base = new Set();
  for (const p of pairsAt(from, 0)) if (countInside(p.a.mesh, p.b.mesh, p.box) + countInside(p.b.mesh, p.a.mesh, p.box) >= 1) base.add(p.key);
  const found = new Map();
  const end = Math.min(to, tl.duration);
  for (let T = from; T <= end + 1e-6; T += step) {
    for (const p of pairsAt(T)) {
      if (base.has(p.key) || allow.some((s) => p.key.includes(s))) continue;
      const inside = countInside(p.a.mesh, p.b.mesh, p.box) + countInside(p.b.mesh, p.a.mesh, p.box);
      if (inside < minInside) continue;
      const step = tl.steps[tl.stepIndexAt(T)].id;
      const f = found.get(p.key);
      if (!f) found.set(p.key, { para: p.key, krok: step, od: +T.toFixed(2), do: +T.toFixed(2), wierzcholki: inside });
      else { f.do = +T.toFixed(2); f.wierzcholki = Math.max(f.wierzcholki, inside); }
    }
    await new Promise((r) => setTimeout(r, 0)); // strona nie zamarza
  }
  player.seek(from, { blend: false, camera: true });
  const list = [...found.values()];
  console.table(list);
  return { pominiete_styki_poczatkowe: [...base], kolizje: list };
}
