// Wspólne pomocniki rekwizytów pokazów (samochód z żurawiem, podnośniki, urządzenie do próby…).
// Rekwizyty nie są częściami wagonu: nie mają opisów w JSON i nie da się ich kliknąć.
import * as THREE from 'three';
import { M, paint, mesh } from '../../lib/geom.js';

export { THREE, M, paint, mesh };

// Materiały rekwizytów (bez marek i napisów firm)
export const P = {
  crane: paint(0xc08a1c, { rust: 0.25 }),          // żuraw – żółta farba maszynowa
  cab: paint(0xd5d9dc, { rust: 0.12 }),            // kabina – jasnoszara
  chassis: M.paintDark,                            // podwozie, rama
  chrome: M.steelBearing,                          // tłoczyska siłowników
  rubber: M.rubber,                                // opony, węże
  rim: paint(0x9a9fa4, { rust: 0.2, edges: false }),// felgi
  timber: M.woodWorn,                              // podkładki drewniane
  red: M.paintRed,
  white: M.paintWhite,
  // szkło szyb: lekko przyciemnione, przezierne, z odbiciem nieba (environment pokazu)
  glass: new THREE.MeshPhysicalMaterial({ color: 0x22313a, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.38, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8, side: THREE.DoubleSide }),
  mirror: new THREE.MeshStandardMaterial({ color: 0xb9c1c7, metalness: 1, roughness: 0.04 }),
  interior: paint(0x2a2d31, { rust: 0, edges: false }),    // wnętrze kabiny: tworzywo
  seat: paint(0x333a46, { rust: 0, edges: false }),        // tapicerka foteli
  lamp: new THREE.MeshStandardMaterial({ color: 0xff8a1f, emissive: 0xff6a00, emissiveIntensity: 0.6, roughness: 0.3, transparent: true, opacity: 0.9 }),
  lens: new THREE.MeshStandardMaterial({ color: 0xe8edf0, emissive: 0x2a2e30, roughness: 0.1, metalness: 0.2 }),
  jack: paint(0x2f5d8a, { rust: 0.3 }),            // podnośnik – niebieska farba
  case: paint(0x3b4046, { rust: 0.15 }),           // obudowa urządzenia do próby
  orange: paint(0xd8641e, { rust: 0.2 }),          // elementy ostrzegawcze
};

// Pręt rozciągany między dwoma punktami (siłownik, cięgno zawiesia, lina).
// Walec o długości 1 wzdłuż y, ustawiany co klatkę przez set(a, b) – bez budowania geometrii.
const Y = new THREE.Vector3(0, 1, 0);
export class Stretch {
  constructor(r, material, { seg = 12, parent = null } = {}) {
    const g = new THREE.CylinderGeometry(r, r, 1, seg);
    g.translate(0, 0.5, 0);
    this.mesh = mesh(g, material);
    if (parent) parent.add(this.mesh);
    this._d = new THREE.Vector3();
  }
  set(a, b) {
    const d = this._d.subVectors(b, a);
    const len = Math.max(d.length(), 1e-4);
    this.mesh.position.copy(a);
    this.mesh.quaternion.setFromUnitVectors(Y, d.divideScalar(len));
    this.mesh.scale.set(1, len, 1);
    return this;
  }
}

// Siłownik hydrauliczny między punktami a (cylinder) i b (tłoczysko).
// Cylinder ma stałą długość od a, tłoczysko sięga od b do wnętrza cylindra.
export class Ram {
  constructor(rBarrel, rRod, barrelLen, { parent, material = P.crane } = {}) {
    this.barrel = new Stretch(rBarrel, material, { parent, seg: 16 });
    this.rod = new Stretch(rRod, P.chrome, { parent, seg: 12 });
    this.len = barrelLen;
    this._m = new THREE.Vector3();
  }
  set(a, b) {
    const d = b.clone().sub(a);
    const L = d.length();
    const end = a.clone().addScaledVector(d.normalize(), Math.min(this.len, L * 0.92));
    this.barrel.set(a, end);
    this.rod.set(end.clone().addScaledVector(d, -0.05), b);
  }
}

// Wąż / lina po krzywej (geometria przebudowywana tylko, gdy zmienią się punkty)
export class Hose {
  constructor(r, material, { parent, seg = 48 } = {}) {
    this.r = r; this.seg = seg;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    if (parent) parent.add(this.mesh);
    this.key = '';
  }
  set(points) {
    const key = points.map((p) => p.toArray().map((v) => v.toFixed(3)).join(',')).join('|');
    if (key === this.key) return;
    this.key = key;
    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), this.seg, this.r, 8, false);
  }
}

// Tekstura z napisem / rysunkiem (canvas) – tylko w przeglądarce
export function canvasTexture(w, h, draw) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Rekwizyty nie biorą udziału w klikaniu części
export function noPick(obj) {
  obj.traverse((o) => { o.raycast = () => {}; });
  return obj;
}
