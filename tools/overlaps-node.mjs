// Szybkie sprawdzanie kolizji w Node (bez przeglądarki) – ten sam kod co ?debug&overlaps.
//   node tools/overlaps-node.mjs <wagon> [grupy] [części]
//     grupy  – "*" (wszystkie części z „Otwórz” otwarte) albo lista grup po przecinku (jak atlas.openables())
//     części – ścieżki części po przecinku: wypisz obrysy ich siatek
//   PROFILE=mobile node tools/overlaps-node.mjs …   – profil telefonu (siatki części scalone)
//   PAIR="a/b|c/d" node tools/overlaps-node.mjs …   – które wierzchołki jednej części są wewnątrz drugiej
// Wynik nie zastępuje tools/overlaps.sh (Chrome), ale pozwala szybko poprawiać geometrię.
import nodeModule from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '..');
nodeModule.registerHooks({ resolve: (await import(ROOT+'/tools/three-loader.mjs')).resolve });
globalThis.document ??= { baseURI: pathToFileURL(ROOT + '/').href };
globalThis.location = { search: process.env.PROFILE ? '?' + process.env.PROFILE : (process.env.Q ?? '') };
globalThis.window = globalThis; globalThis.devicePixelRatio = 1;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.fetch = async (url) => { const p = fileURLToPath(url); return { ok: existsSync(p), json: async () => JSON.parse(readFileSync(p, 'utf8')) }; };
const THREE = await import('three');
const { loadWagonData, walk } = await import(ROOT+'/src/engine/dataLoader.js');
const { buildModel } = await import(ROOT+'/src/engine/partRegistry.js');
const { Animator } = await import(ROOT+'/src/engine/explode.js');
const { overlaps, openables } = await import(ROOT+'/src/engine/debug.js');
const w = process.argv[2], wagons = JSON.parse(readFileSync(ROOT+'/data/wagons.json','utf8')).wagony;
const info = wagons.find(x => x.id === w);
const { builders } = await import(ROOT+'/'+info.modul.slice(2));
const root = await loadWagonData(info.plik);
await buildModel(root, builders, { lazy: false });
const anim = new Animator(root);
const open = (process.argv[3] ?? '').split(',').filter(Boolean);
const groups = openables(root);
for (const [k, list] of groups) if (open.includes('*') || open.includes(k)) for (const n of list) n.removed = true;
for (let i = 0; i < 300; i++) anim.update(0.05);
const list = overlaps(root, { log: false });
console.log('kolizje', list.length); for (const o of list) console.log(o.a, '<>', o.b, o.size, o.inside);
if (process.argv[4]) { for (const p of process.argv[4].split(',')) { const n=[...walk(root)].find(n=>n.path===root.id+'/'+p); for (const m of n.meshes) { const b=new THREE.Box3().setFromObject(m); console.log(p, m.material?.name, b.min.toArray().map(v=>v.toFixed(3)).join(' '), '|', b.max.toArray().map(v=>v.toFixed(3)).join(' ')); } } }
if (process.env.PAIR) {
  const [pa, pb] = process.env.PAIR.split('|');
  const get = (p) => [...walk(root)].find(n => n.path === root.id + '/' + p);
  const A = get(pa), B = get(pb);
  const ray = new THREE.Raycaster();
  const DIRS = [new THREE.Vector3(1, 0.31, 0.17).normalize(), new THREE.Vector3(-0.23, -1, 0.41).normalize()];
  for (const [X, Y] of [[A, B], [B, A]]) for (const a of X.meshes) for (const b of Y.meshes) {
    const ba = new THREE.Box3().setFromObject(a), bb = new THREE.Box3().setFromObject(b);
    if (!ba.intersectsBox(bb)) continue;
    const box = ba.clone().intersect(bb).expandByScalar(-0.005);
    const pos = a.geometry.attributes.position, v = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(a.matrixWorld);
      if (!box.containsPoint(v)) continue;
      let all = true;
      for (const d of DIRS) { ray.set(v, d); const h = ray.intersectObject(b, false).filter((h) => h.distance > 1e-4); if (h.length % 2 === 0) { all = false; break; } }
      if (all && n++ < 4) console.log(X === A ? pa : pb, a.material?.name, 'in', b.material?.name, v.toArray().map(x => x.toFixed(3)).join(' '));
    }
  }
}
