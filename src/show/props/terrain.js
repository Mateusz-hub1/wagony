// Teren pokazu: bocznica w terenie – dłuższy tor z podsypką, grunt i droga technologiczna
// z tłucznia wzdłuż toru (dla samochodu z żurawiem). Oszczędnie, w stylu atlasu: bez drzew i budynków.
// Wymiary SZACUNKOWE.
import * as THREE from 'three';
import { buildTrack } from '../../lib/track.js';
import { grunge } from '../../lib/materials.js';
import { noPick } from './common.js';

export const GROUND_Y = -0.45;      // poziom gruntu (spód podsypki, jak w scene.js)
export const ROAD = { z: [3.1, 7.2], y: GROUND_Y + 0.02 };

export function buildTerrain({ length = 70 } = {}) {
  const g = new THREE.Group();
  g.name = 'teren';
  const track = buildTrack(length);
  g.add(track);

  const tex = (repeat) => {
    if (!grunge.map) return {};
    const map = grunge.map.clone(); map.repeat.set(repeat, repeat); map.needsUpdate = true;
    const rough = grunge.rough.clone(); rough.repeat.set(repeat, repeat); rough.needsUpdate = true;
    return { map, roughnessMap: rough };
  };
  // trawa: drobna faktura (tekstura z szumu, powtarzana) + duże plamy koloru (kolory wierzchołków)
  const grass = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 0 });
  const gt = grassTexture();
  if (gt) { grass.map = gt; gt.repeat.set(180, 180); }
  const ground = new THREE.Mesh(groundGeometry(900, 140), grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y - 0.002;
  ground.receiveShadow = true;
  g.add(ground);
  // daleka linia drzew (proste bryły; mgła je rozmywa) – po obu stronach toru
  g.add(treeLine());
  // droga technologiczna z tłucznia
  const gravel = new THREE.MeshStandardMaterial({ color: 0x8b8678, roughness: 1, metalness: 0, ...tex(30) });
  const w = ROAD.z[1] - ROAD.z[0];
  const road = new THREE.Mesh(new THREE.BoxGeometry(length, 0.04, w), gravel);
  road.position.set(0, ROAD.y - 0.02, (ROAD.z[0] + ROAD.z[1]) / 2);
  road.receiveShadow = true;
  g.add(road);
  // pas pobocza między podsypką a drogą (lekko wyżej niż grunt)
  const verge = new THREE.Mesh(new THREE.BoxGeometry(length, 0.02, ROAD.z[0] - 2.4), new THREE.MeshStandardMaterial({ color: 0x6e6b5e, roughness: 1, ...tex(30) }));
  verge.position.set(0, GROUND_Y + 0.008, (2.4 + ROAD.z[0]) / 2);
  verge.receiveShadow = true;
  g.add(verge);
  noPick(g);
  return g;
}

// ---------- trawa ----------
// Pseudolosowy szum wartości (powtarzalny – bez Math.random, ten sam teren za każdym razem)
function hash(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

// Płaszczyzna gruntu z kolorami wierzchołków: zieleń z plamami jaśniejszej, żółtawej i brązowej trawy
function groundGeometry(size, seg) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3);
  const green = new THREE.Color(0x56603f), dry = new THREE.Color(0x7b7547), dark = new THREE.Color(0x3f4a32), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const n1 = fbm(x / 38, y / 38), n2 = fbm(x / 11 + 7, y / 11 - 3);
    c.copy(green).lerp(dry, THREE.MathUtils.smoothstep(n1, 0.45, 0.75) * 0.7).lerp(dark, THREE.MathUtils.smoothstep(n2, 0.55, 0.85) * 0.5);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// Tekstura źdźbeł (drobne, jasne i ciemne kreski na szarym tle; kolor daje materiał)
function grassTexture() {
  if (typeof document === 'undefined') return null;
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, S, S);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * S, y = rnd() * S, l = 3 + rnd() * 6, a = -Math.PI / 2 + (rnd() - 0.5) * 0.9;
    const v = Math.round(150 + rnd() * 105);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---------- linia drzew ----------
// Cztery rodzaje brył: drzewo liściaste (kulista korona z kilku brył), topola (wysoka, wąska),
// świerk (piętrowe stożki), krzew. Ciemne zielenie w różnych odcieniach i wielkościach.
// Jedna siatka instancji na rodzaj bryły (mało poleceń rysowania). Pasy 100–190 m od toru, po obu stronach.
function treeLine() {
  const g = new THREE.Group();
  g.name = 'drzewa';
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3e3328, roughness: 1 });
  // bryły (jednostkowe – skalowane na instancji)
  const blob = new THREE.IcosahedronGeometry(1, 1);
  const cone = new THREE.ConeGeometry(1, 1, 9);
  const trunk = new THREE.CylinderGeometry(0.1, 0.16, 1, 6).translate(0, 0.5, 0);
  const kinds = {
    lisc: new THREE.InstancedMesh(blob, mat, 2400),
    stozek: new THREE.InstancedMesh(cone, mat, 1200),
    pien: new THREE.InstancedMesh(trunk, trunkMat, 900),
  };
  const n = { lisc: 0, stozek: 0, pien: 0 };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  const put = (kind, x, y, z, sx, sy, sz, col) => {
    const im = kinds[kind];
    if (n[kind] >= im.count) return;
    im.setMatrixAt(n[kind], m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), x * 1.7), new THREE.Vector3(sx, sy, sz)));
    if (col) im.setColorAt(n[kind], col);
    n[kind]++;
  };
  const green = (h, l) => c.setHSL(0.26 + h * 0.08, 0.38 + h * 0.15, 0.1 + l * 0.09).clone();
  const y0 = GROUND_Y;
  for (const side of [-1, 1]) {
    for (let x = -330; x <= 330; x += 3.6) {
      if (hash(x, side) < 0.18) continue;                         // przerwy w linii drzew
      const z = side * (100 + hash(x * 0.3, side * 5) * 80 + Math.sin(x / 45) * 12);
      const px = x + (hash(x, 3) - 0.5) * 3;
      const r = hash(x, 11), h = 6 + hash(x, 9) * 12, col = green(hash(x, 13), hash(x, 17));
      if (r < 0.45) {
        // liściaste: pień + korona z 3 brył
        put('pien', px, y0, z, 1.4, h * 0.45, 1.4);
        const w = h * 0.32;
        put('lisc', px, y0 + h * 0.62, z, w, w * 0.85, w, col);
        put('lisc', px + w * 0.45, y0 + h * 0.52, z + w * 0.2, w * 0.7, w * 0.6, w * 0.7, col);
        put('lisc', px - w * 0.4, y0 + h * 0.55, z - w * 0.25, w * 0.65, w * 0.6, w * 0.65, col);
      } else if (r < 0.62) {
        // topola: wysoka, wąska korona
        put('pien', px, y0, z, 1.2, h * 0.3, 1.2);
        put('lisc', px, y0 + h * 0.75, z, h * 0.13, h * 0.5, h * 0.13, col);
      } else if (r < 0.85) {
        // świerk: trzy stożki jeden nad drugim
        const dark = green(hash(x, 19) * 0.4, hash(x, 23) * 0.4);
        put('pien', px, y0, z, 1.1, h * 0.25, 1.1);
        for (let k = 0; k < 3; k++) put('stozek', px, y0 + h * (0.35 + k * 0.22), z, h * (0.24 - k * 0.05), h * 0.38, h * (0.24 - k * 0.05), dark);
      } else {
        // krzewy (nisko, szeroko)
        const w = 1.5 + hash(x, 29) * 2;
        put('lisc', px, y0 + w * 0.4, z, w, w * 0.6, w * 0.9, col);
        put('lisc', px + w * 0.8, y0 + w * 0.3, z + 0.6, w * 0.7, w * 0.5, w * 0.7, col);
      }
    }
  }
  for (const [k, im] of Object.entries(kinds)) {
    im.count = n[k];
    im.frustumCulled = false;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    g.add(im);
  }
  return g;
}
