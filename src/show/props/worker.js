// Pracownik – prosta, stylizowana postać bez twarzy (manekin): kask, kamizelka odblaskowa,
// rękawice, buty robocze. Ręce i nogi ustawiane prostym IK (dwa odcinki), więc dłoń można
// położyć np. na dźwigni pompy podnośnika. Wymiary SZACUNKOWE (postać ok. 1,78 m).
// Układ lokalny: stopy na y = 0, przód postaci = +x, lewa strona = +z.
import { THREE, M, mesh, noPick } from './common.js';
import { paint } from '../../lib/geom.js';

const MAT = {
  suit: paint(0x2b3445, { rust: 0, edges: false }),       // ubranie robocze (granat)
  vest: new THREE.MeshStandardMaterial({ color: 0xc8f03c, emissive: 0x2a3a00, roughness: 0.6 }), // kamizelka odblaskowa
  stripe: new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 0.6, roughness: 0.25, emissive: 0x202020 }),
  glove: paint(0x8f7c4c, { rust: 0, edges: false }),
  boot: paint(0x1d1d1d, { rust: 0, edges: false }),
  helmet: new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.35 }),
  head: new THREE.MeshStandardMaterial({ color: 0xa9a39a, roughness: 0.8 }),   // głowa bez twarzy (manekin)
};

const H = { hip: 0.93, thigh: 0.45, shin: 0.45, torso: 0.52, upper: 0.3, fore: 0.28, shoulderW: 0.2, hipW: 0.1 };

// Odcinek kończyny: kapsuła wzdłuż +y od początku, ustawiana między dwoma punktami
function limb(r, len, mat, parent) {
  const g = new THREE.CapsuleGeometry(r, len - 2 * r, 4, 10);
  g.translate(0, len / 2, 0);
  const m = mesh(g, mat, { parent });
  m.userData.len = len;
  return m;
}
const Y = new THREE.Vector3(0, 1, 0);
function place(m, a, b) {
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
}

// IK dwóch odcinków: zwraca położenie stawu (łokieć / kolano) między a i celem t
function solve2(a, t, l1, l2, pole) {
  const d = t.clone().sub(a);
  const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  d.normalize();
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const n = pole.clone().sub(d.clone().multiplyScalar(pole.dot(d))).normalize();
  const end = a.clone().addScaledVector(d, dist);
  return { joint: a.clone().addScaledVector(d, l1 * cosA).addScaledVector(n, l1 * sinA), end };
}

export function buildWorker() {
  const g = new THREE.Group();
  g.name = 'pracownik';
  // tułów (z kamizelką), głowa w kasku – w grupie "upper", pochylanej w biodrach
  const upper = new THREE.Group();
  g.add(upper);
  const torso = new THREE.CapsuleGeometry(0.15, H.torso - 0.3, 4, 12);
  torso.scale(1, 1, 1.45);
  mesh(torso.clone().translate(0, H.torso / 2, 0), MAT.suit, { parent: upper });
  const vest = new THREE.CapsuleGeometry(0.158, H.torso - 0.34, 4, 12);
  vest.scale(1, 1, 1.45);
  mesh(vest.translate(0, H.torso / 2 + 0.01, 0), MAT.vest, { parent: upper });
  // pasy odblaskowe kamizelki (dwa poziome)
  for (const y of [0.16, 0.27]) {
    const st = new THREE.CylinderGeometry(0.162, 0.162, 0.035, 20, 1, true);
    st.scale(1, 1, 1.45);
    mesh(st, MAT.stripe, { pos: [0, y, 0], parent: upper });
  }
  mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 12), MAT.head, { pos: [0, H.torso + 0.02, 0], parent: upper });
  const headY = H.torso + 0.16;
  mesh(new THREE.SphereGeometry(0.1, 20, 14).scale(1, 1.15, 0.95), MAT.head, { pos: [0, headY, 0], parent: upper });
  // kask: czasza i daszek
  mesh(new THREE.SphereGeometry(0.118, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.08, 0.95, 1.02), MAT.helmet, { pos: [0, headY + 0.03, 0], parent: upper });
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.012, 24, 1, false, 0, Math.PI).scale(1.3, 1, 1.05), MAT.helmet, { pos: [0.02, headY + 0.03, 0], parent: upper });
  // miednica
  const pelvis = mesh(new THREE.SphereGeometry(0.13, 16, 10).scale(0.85, 0.7, 1.15), MAT.suit, { pos: [0, H.hip, 0], parent: g });

  // kończyny (pozycje liczone w set())
  const arms = [1, -1].map((s) => ({ s, up: limb(0.05, H.upper, MAT.suit, g), fore: limb(0.045, H.fore, MAT.suit, g),
    hand: mesh(new THREE.BoxGeometry(0.09, 0.05, 0.1), MAT.glove, { parent: g }) }));
  const legs = [1, -1].map((s) => ({ s, th: limb(0.075, H.thigh, MAT.suit, g), sh: limb(0.06, H.shin, MAT.suit, g),
    boot: mesh(new THREE.BoxGeometry(0.28, 0.1, 0.11).translate(0.05, 0.05, 0), MAT.boot, { parent: g }) }));

  const tmp = new THREE.Vector3();
  // pose: { lean – pochylenie tułowia do przodu (rad), crouch – ugięcie (m obniżenia bioder),
  //   hands: { l, r } – cele dłoni w układzie ŚWIATA (null – ręka swobodnie wzdłuż ciała),
  //   feet: { l, r } – stopy w układzie postaci (domyślnie rozstawione na szerokość bioder) }
  function set({ lean = 0, crouch = 0, hands = {}, feet = {} } = {}) {
    g.updateMatrixWorld(true);
    const hipY = H.hip - crouch;
    pelvis.position.y = hipY + 0.03;
    upper.position.set(0, hipY + 0.06, 0);
    upper.rotation.z = -lean;
    upper.updateMatrixWorld(true);
    for (const L of legs) {
      const hip = new THREE.Vector3(0, hipY, L.s * H.hipW);
      const foot = feet[L.s > 0 ? 'l' : 'r'] ?? new THREE.Vector3(0.02, 0.09, L.s * 0.13);
      const { joint, end } = solve2(hip, foot, H.thigh, H.shin, new THREE.Vector3(1, 0, 0)); // kolano do przodu
      place(L.th, hip, joint);
      place(L.sh, joint, end);
      L.boot.position.set(end.x - 0.03, 0, end.z);
    }
    for (const A of arms) {
      const sh = upper.localToWorld(tmp.set(0, H.torso - 0.06, A.s * H.shoulderW));
      const shL = g.worldToLocal(sh.clone());
      const target = hands[A.s > 0 ? 'l' : 'r'];
      const t = target ? g.worldToLocal(target.clone()) : shL.clone().add(new THREE.Vector3(0.06, -0.56, A.s * 0.06));
      const { joint, end } = solve2(shL, t, H.upper, H.fore, new THREE.Vector3(-0.5, -0.2, A.s * 1).normalize()); // łokieć do tyłu i na zewnątrz
      place(A.up, shL, joint);
      place(A.fore, joint, end);
      A.hand.position.copy(end);
      A.hand.quaternion.copy(A.fore.quaternion);
    }
  }
  set();
  noPick(g);
  return { object: g, set };
}
