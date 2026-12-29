// Sprawdzenie ROZŁOŻONYCH wagonów w Node (bez przeglądarki). tools/overlaps.sh sprawdza wagon złożony
// i otwarty, a ten skrypt wchodzi w każdy zespół każdego wagonu, rozkłada go i zgłasza:
//   TOR      – część wchodzi w szyny / podkłady mimo uniesienia wagonu (src/engine/explode.js, neededLift)
//   KOŁA     – po rozłożeniu całego wagonu koła nie stoją na szynach (uniesienie na najwyższym poziomie)
//   KOLIZJA  – dwie części, które w złożonym wagonie się nie przenikają, po rozłożeniu wjeżdżają w siebie
//   NIEROZSUNIĘTE – części przenikają się i w złożonym, i w rozłożonym wagonie (rozkładanie ich nie rozdziela)
//
//   node tools/explode-check.mjs               – wszystkie aktywne wagony
//   node tools/explode-check.mjs hbbins fcs    – wybrane
//   SZYBKO=1 node tools/explode-check.mjs      – tylko tor i koła (kilkanaście sekund)
// Kod wyjścia 1, gdy coś znaleziono.
import nodeModule from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '..');
nodeModule.registerHooks({ resolve: (await import(ROOT + '/tools/three-loader.mjs')).resolve });
globalThis.document ??= { baseURI: pathToFileURL(ROOT + '/').href };
globalThis.location = { search: '' };
globalThis.window = globalThis; globalThis.devicePixelRatio = 1;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.fetch = async (url) => { const p = fileURLToPath(url); return { ok: existsSync(p), json: async () => JSON.parse(readFileSync(p, 'utf8')) }; };
const THREE = await import('three');
const { loadWagonData, walk } = await import(ROOT + '/src/engine/dataLoader.js');
const { buildModel } = await import(ROOT + '/src/engine/partRegistry.js');
const { Animator, rememberBase, neededLift } = await import(ROOT + '/src/engine/explode.js');
const { countInside } = await import(ROOT + '/src/engine/debug.js');

const args = process.argv.slice(2);
const wagons = JSON.parse(readFileSync(ROOT + '/data/wagons.json', 'utf8')).wagony
  .filter((w) => (args.length ? args.includes(w.id) : w.aktywny));
const MIN_INSIDE = 2, TOL = 0.01;
const checked = new Set();   // te same zespoły (np. wózek Y25) sprawdzamy raz
let errors = 0;
const report = (kind, w, node, text) => { errors++; console.log(`${kind.padEnd(14)} ${w.id.padEnd(9)} ${node.path.split('/').slice(1).join('/') || '(cały wagon)'}: ${text}`); };

for (const w of wagons) {
  const { builders } = await import(ROOT + '/' + w.modul.replace(/^\.\//, ''));
  const root = await loadWagonData(w.plik);
  await buildModel(root, builders, { lazy: false });
  rememberBase(root);
  const nodes = [...walk(root)], anim = new Animator(root);
  // części od razu w położeniach końcowych
  const settle = (lift) => { anim.lift = lift; for (let i = 0; i < 3; i++) anim.update(100); root.object.updateMatrixWorld(true); };
  const inTrackHidden = (n) => { for (let p = n; p; p = p.parent) if (p.ukryjOtoczenie) return true; return false; };

  for (const N of nodes) {
    if (!N.children.length || N.typ === 'oznakowanie') continue;
    const chain = new Set(); for (let p = N; p; p = p.parent) chain.add(p);
    // poziom można oglądać przy złożonym i przy rozłożonym całym wagonie
    for (const rootExploded of N === root ? [true] : [false, true]) {
      for (const n of nodes) n.exploded = n === root ? rootExploded : chain.has(n);
      settle(0);
      if (inTrackHidden(N)) continue; // tor ukryty (np. zestaw kołowy)
      const lift = neededLift(N);
      if (N === root && lift > 0) report('KOŁA', w, N, `wagon uniesiony o ${Math.round(lift * 100)} cm – skróć rozkładanie w dół`);
      settle(lift);
      for (const c of N.children) { const y = hitsTrack(c); if (y < 0) report('TOR', w, N, `${c.id} ${Math.round(-y * 100)} cm poniżej główki szyny`); }
    }
    if (process.env.SZYBKO) continue;
    const key = N.typ + '|' + N.children.map((c) => c.id + size(c)).join();
    if (checked.has(key)) continue;
    checked.add(key);
    for (const n of nodes) n.exploded = chain.has(n) && (n !== root || N === root);
    settle(0);
    const after = pairs(N);
    if (!after.size) continue;
    N.exploded = false; settle(0);
    const before = pairs(N);
    for (const [k, v] of after) report(before.has(k) ? 'NIEROZSUNIĘTE' : 'KOLIZJA', w, N, `${k} (${v})`);
  }
}
console.log(errors ? `Znaleziono: ${errors}` : `OK: rozkładanie ${wagons.length} wagonów bez wejścia w tor${process.env.SZYBKO ? '' : ' i bez kolizji'}.`);
process.exit(errors ? 1 : 0);

// Najniższy wierzchołek części leżący w szynie albo w podkładzie (0 = nic nie wchodzi w tor)
function hitsTrack(node) {
  const v = new THREE.Vector3(), b = new THREE.Box3();
  let low = 0;
  for (const n of walk(node)) for (const m of n.meshes) {
    if (b.setFromObject(m).min.y > -0.012) continue;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      const dz = Math.abs(Math.abs(v.z) - 0.7535); // odległość od osi szyny
      const hit = (dz < 0.036 && v.y < -0.012) || (dz < 0.075 && v.y < -0.15) || (Math.abs(v.z) < 1.3 && v.y < -0.182);
      if (hit && v.y < low) low = v.y;
    }
  }
  return low;
}
function size(n) {
  return new THREE.Box3().setFromObject(n.object).getSize(new THREE.Vector3()).toArray().map((x) => x.toFixed(2)).join('x');
}
// Pary dzieci zespołu, których siatki się przenikają: Map("a <> b" → rozmiar części wspólnej)
function pairs(N) {
  const groups = N.children.map((c) => {
    const list = [];
    for (const n of walk(c)) for (const m of n.meshes) list.push({ m, box: new THREE.Box3().setFromObject(m) });
    return list;
  });
  const found = new Map(), inter = new THREE.Box3(), s = new THREE.Vector3();
  for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
    let best = 0, text = '';
    for (const a of groups[i]) for (const b of groups[j]) {
      if (!a.box.intersectsBox(b.box)) continue;
      inter.copy(a.box).intersect(b.box).getSize(s);
      if (Math.min(s.x, s.y, s.z) <= TOL) continue;
      const area = inter.clone().expandByScalar(-TOL / 2);
      let c = countInside(a.m, b.m, area);
      if (c < 10) c += countInside(b.m, a.m, area);
      if (c >= MIN_INSIDE && c > best) { best = c; text = s.toArray().map((x) => Math.round(x * 1000)).join(' × ') + ' mm'; }
    }
    if (best) found.set(`${N.children[i].id} <> ${N.children[j].id}`, text);
  }
  return found;
}
