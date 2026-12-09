// Odcisk geometrii wszystkich wagonów – do sprawdzenia, że zmiana w kodzie nie zmieniła wyglądu.
// Dla każdej części: builder z danych (jak tools/check-data.mjs), skrót wierzchołków wszystkich
// siatek (w układzie części) i gniazd (położenie, obrót, rozsunięcie, otwieranie).
//
//   node tools/fingerprint.mjs > przed.json      – zapisz odcisk
//   node tools/fingerprint.mjs --diff przed.json – porównaj z zapisanym (wypisuje zmienione części)
//   node tools/fingerprint.mjs --diff przed.json habbiins – tylko wybrane wagony
import nodeModule from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const loaderUrl = pathToFileURL(join(ROOT, 'tools/three-loader.mjs')).href;
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (await import(loaderUrl)).resolve });
else nodeModule.register(loaderUrl);
globalThis.document ??= { baseURI: pathToFileURL(ROOT + '/').href };
globalThis.fetch = async (url) => {
  const p = fileURLToPath(url);
  const ok = existsSync(p);
  return { ok, status: ok ? 200 : 404, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};

const THREE = await import('three');
const { loadWagonData, walk } = await import(pathToFileURL(join(ROOT, 'src/engine/dataLoader.js')).href);

const args = process.argv.slice(2);
const dIdx = args.indexOf('--diff');
const before = dIdx >= 0 ? JSON.parse(readFileSync(args[dIdx + 1], 'utf8')) : null;
const only = args.filter((a, i) => !a.startsWith('--') && (dIdx < 0 || i !== dIdx + 1));

const r = (v) => Math.round(v * 1e4); // 0,1 mm
function partHash(obj) {
  const h = createHash('sha1');
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  obj.traverse((o) => {
    if (o.isMesh && o.geometry?.attributes?.position) {
      m.multiplyMatrices(inv, o.matrixWorld);
      const p = o.geometry.attributes.position;
      h.update(`${o.material?.name ?? ''}|${p.count}|`);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m);
        h.update(`${r(v.x)},${r(v.y)},${r(v.z)};`);
      }
    }
  });
  for (const [id, s] of Object.entries(obj.userData?.slots ?? {})) h.update(`slot:${id}:${JSON.stringify(s, (k, x) => (typeof x === 'number' ? r(x) : x))}`);
  return h.digest('hex').slice(0, 16);
}

const wagons = JSON.parse(readFileSync(join(ROOT, 'data/wagons.json'), 'utf8')).wagony.filter((w) => w.modul && (!only.length || only.includes(w.id)));
const out = {};
for (const w of wagons) {
  const root = await loadWagonData(w.plik);
  const { builders } = await import(pathToFileURL(join(ROOT, w.modul)).href);
  for (const n of walk(root)) {
    const b = builders[n.typ];
    if (!b || n.model) continue;
    out[n.path] = partHash(b(n));
  }
}

if (!before) { console.log(JSON.stringify(out, null, 1)); process.exit(0); }
let changed = 0;
const prefixes = wagons.map((w) => w.id + '/');
for (const k of new Set([...Object.keys(before), ...Object.keys(out)])) {
  if (!prefixes.some((p) => k === p.slice(0, -1) || k.startsWith(p))) continue;
  if (before[k] !== out[k]) { changed++; console.log(`${before[k] ? (out[k] ? 'zmiana ' : 'usunięta') : 'nowa   '} ${k}`); }
}
console.log(changed ? `Zmienione części: ${changed}` : 'Bez zmian');
process.exit(changed ? 1 : 0);
