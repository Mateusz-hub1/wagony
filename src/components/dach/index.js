// Wspólny dach wahliwy (podnoszono-odchylany) wagonów krytych do ładunków sypkich (etap 17, Tadns).
// Klucz = "typ" części w data/components/dach.json:
//   dach_wahliwy    – zespół (dzieci: powloka_dachu, mechanizm_dachu, naped_dachu, rygle_dachu)
//   powloka_dachu   – jednoczęściowa łukowa powłoka z blachy z żebrami i fartuchami uszczelnienia
//   mechanizm_dachu – wał wzdłuż wagonu z ramionami nośnymi i łożyskami
//   naped_dachu     – koło ręczne na pomoście z przekładnią i wałkiem do wału mechanizmu
//   rygle_dachu     – zaczepy trzymające powłokę w położeniu zamkniętym (strona przeciwna do odchylania)
//
// Budowa wg DB Cargo (katalog wagonów, Tads 957 i Tads 960): dach jednoczęściowy; przy otwieraniu
// unosi się o ok. 60 mm, potem odchyla się na bok i odsłania całą szerokość otworu ładunkowego
// (1 200 mm na całej długości); obsługa kołem ręcznym z pomostu obsługi; zamknięty dach
// zabezpieczony przed przypadkowym przesunięciem. Kąt odchylenia, ramiona, przekładnia – SZACUNKOWE.
//
// Wszystkie części budowane są w układzie WAGONU (zespół w gnieździe bez przesunięcia, x wzdłuż,
// y w górę od główki szyny, z w poprzek). Parametry w param.dach zespołu (łączone w górę drzewa):
//   dlugosc     – długość powłoki [m]
//   szerokosc   – szerokość powłoki (nad otworem ładunkowym z zapasem) [m]
//   y           – dolna krawędź powłoki (zamkniętej) nad główką szyny [m]
//   luk         – strzałka łuku powłoki [m]
//   strona      – na którą stronę dach się odchyla: 1 (+z) albo −1
//   os          – [y, z] oś obrotu ramion (wał mechanizmu) [m]
//   kat         – kąt odchylenia [stopnie]
//   podniesienie – uniesienie przed odchyleniem [m] (DB: ok. 60 mm)
//   x_ramion    – położenia ramion wzdłuż wagonu [m]
//   kolo        – [x, y, z] środek koła ręcznego (na pomoście), os_kola – "x" albo "z"
// „Otwórz”: zespół w gnieździe z openMove: [0, 0, 0]; rygle odchylają się i dach unosi (t 0–0,2),
// potem dach z ramionami obraca się wokół wału (t 0,2–1), koło ręczne kręci się przez cały ruch.
import { THREE, M, part, slot, mesh, box, boxGeom, cylGeom, merged, plateGeom, rod, rodGeom, paint } from '../../lib/geom.js';

const T = 0.004; // grubość blachy powłoki – SZACUNKOWE

const DEF = {
  dlugosc: 17.0, szerokosc: 1.7, y: 3.95, luk: 0.25, strona: 1, os: [3.75, 1.05], kat: 105,
  podniesienie: 0.06, x_ramion: [-6, -2, 2, 6], kolo: [9.4, 1.9, 0.9], os_kola: 'x', kolor: 0x6a3a28,
};

function chainParam(node, key, def) {
  const chain = [];
  for (let n = node; n; n = n.parent) if (n.param?.[key]) chain.unshift(n.param[key]);
  return Object.assign({ ...def }, ...chain);
}
const P = (node) => chainParam(node, 'dach', DEF);
const deg = (a) => (a * Math.PI) / 180;
const smooth = (v) => { const c = Math.min(Math.max(v, 0), 1); return c * c * (3 - 2 * c); };
const phase1 = (t) => smooth(t / 0.2);
const phase2 = (t) => smooth((t - 0.2) / 0.8);

// Ustawia grupę h tak, żeby jej zawartość (w układzie wagonu) przeszła ruch dachu przy otwarciu t:
// uniesienie o podniesienie·faza1, potem obrót wokół osi (os, też uniesionej) o kąt·faza2
function applyRoofMotion(h, p, t) {
  const lift = p.podniesienie * phase1(t);
  const a = p.strona * deg(p.kat) * phase2(t);
  const [yp, zp] = p.os;
  const c = Math.cos(a), s = Math.sin(a);
  h.rotation.set(a, 0, 0);
  // pozycja = P + (0, lift, 0) − R·P
  h.position.set(0, yp + lift - (yp * c - zp * s), zp - (yp * s + zp * c));
}

// Obrys łuku powłoki (u = z, v = y): wysokość nad dolną krawędzią w punkcie z
const arcY = (p, z) => p.y + p.luk * (1 - (2 * z / p.szerokosc) ** 2);

// ---------- Zespół ----------

export function buildSwingRoof(node) {
  const g = part('dach_wahliwy');
  for (const ch of node.children) {
    const e = { powloka_dachu: [0, 0.9, 0], mechanizm_dachu: [0, 0.4, 0.5], naped_dachu: [0.6, 0.2, 0], rygle_dachu: [0, 0.3, -0.5] }[ch.typ] ?? [0, 0.5, 0];
    slot(g, ch.id, { explode: e });
  }
  return g;
}

// ---------- Powłoka ----------

export function buildRoofShell(node) {
  const g = part('powloka_dachu');
  const p = P(node), L = p.dlugosc, w = p.szerokosc / 2;
  const Pm = paint(p.kolor);
  const h = new THREE.Group();
  g.add(h);
  const seg = 24;
  const outer = [], inner = [];
  for (let i = 0; i <= seg; i++) {
    const z = -w + (2 * w * i) / seg;
    outer.push([z, arcY(p, z) + T]);
    inner.push([z, arcY(p, z)]);
  }
  const alongX = (u, v, x) => [x, v, u];
  mesh(plateGeom([...outer, ...inner.reverse()], -L / 2, L / 2, alongX), Pm, { parent: h });
  // fartuchy uszczelnienia labiryntowego wzdłuż obu krawędzi i na czołach
  const sk = [];
  for (const s of [-1, 1]) sk.push(boxGeom(L, 0.09, 0.006, [0, p.y - 0.04, s * (w - 0.003)], 0.002));
  for (const s of [-1, 1]) {
    const cap = [];
    for (let i = 0; i <= seg; i++) { const z = -w + (2 * w * i) / seg; cap.push([z, arcY(p, z) + T]); }
    cap.push([w, p.y - 0.085], [-w, p.y - 0.085]);
    sk.push(plateGeom(cap, s > 0 ? L / 2 - 0.006 : -L / 2, s > 0 ? L / 2 : -L / 2 + 0.006, alongX));
  }
  merged(sk, Pm, { parent: h });
  // żebra poprzeczne pod powłoką co ok. 1 m (profil na łuku, do środka)
  const ribs = [];
  const n = Math.max(2, Math.round(L / 1.0));
  for (let i = 1; i < n; i++) {
    const x = -L / 2 + (i * L) / n;
    const o = [], q = [];
    for (let k = 0; k <= 12; k++) {
      const z = -(w - 0.04) + (2 * (w - 0.04) * k) / 12;
      o.push([z, arcY(p, z)]);
      q.push([z, arcY(p, z) - 0.05]);
    }
    ribs.push(plateGeom([...o, ...q.reverse()], x - 0.02, x + 0.02, alongX));
  }
  // listwy brzegowe (kątowniki) wzdłuż krawędzi
  for (const s of [-1, 1]) ribs.push(boxGeom(L - 0.02, 0.05, 0.04, [0, p.y + 0.02, s * (w - 0.03)], 0.004));
  merged(ribs, Pm, { parent: h });
  g.userData.onOpen = (t) => applyRoofMotion(h, p, t);
  return g;
}

// ---------- Mechanizm (wał z ramionami) ----------

export function buildRoofLinkage(node) {
  const g = part('mechanizm_dachu');
  const p = P(node), L = p.dlugosc, w = p.szerokosc / 2;
  const [yp, zp] = p.os;
  const h = new THREE.Group();
  g.add(h);
  // wał (rura) wzdłuż wagonu
  mesh(cylGeom(0.035, L - 0.2, { axis: 'x', seg: 18 }), M.steelRaw, { pos: [0, yp, zp], parent: h });
  // ramiona nośne: od wału do krawędzi powłoki po stronie odchylania (płaskownik z wzmocnieniem)
  const zA = p.strona * (w - 0.08), yA = arcY(p, zA) - 0.03;
  const arms = [];
  for (const x of p.x_ramion) {
    arms.push(rodGeom([x, yp, zp], [x, yA, zA], 0.03, 10));
    arms.push(boxGeom(0.08, 0.1, 0.1, [x, yp, zp], 0.01));       // piasta na wale
    arms.push(boxGeom(0.12, 0.03, 0.12, [x, yA + 0.015, zA], 0.004)); // płyta mocowania do powłoki
  }
  merged(arms, M.paintDark, { parent: h });
  // łożyska wału na pudle (nieruchome): wsporniki z prowadzeniem pionowym na uniesienie
  const bear = [];
  for (const x of [-L / 2 + 0.25, ...p.x_ramion.map((v) => v + 0.2), L / 2 - 0.25]) {
    bear.push(boxGeom(0.06, 0.24, 0.1, [x, yp - 0.02, zp], 0.006));
  }
  merged(bear, M.paintDark, { parent: g });
  g.userData.onOpen = (t) => applyRoofMotion(h, p, t);
  return g;
}

// ---------- Napęd: koło ręczne z przekładnią ----------

export function buildRoofDrive(node) {
  const g = part('naped_dachu');
  const p = P(node), L = p.dlugosc;
  const [kx, ky, kz] = p.kolo, [yp, zp] = p.os;
  const ax = p.os_kola === 'z' ? 'z' : 'x';
  // koło ręczne: wieniec, szprychy, piasta (obraca się przy otwieraniu)
  const wheel = new THREE.Group();
  wheel.position.set(kx, ky, kz);
  g.add(wheel);
  const R = 0.22;
  const ring = new THREE.TorusGeometry(R, 0.016, 8, 32);
  if (ax === 'x') ring.rotateY(Math.PI / 2);
  mesh(ring, M.paintRed, { parent: wheel });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const e = ax === 'x' ? [0, R * Math.cos(a), R * Math.sin(a)] : [R * Math.cos(a), R * Math.sin(a), 0];
    rod([0, 0, 0], e, 0.01, M.paintRed, { seg: 8, parent: wheel });
  }
  mesh(cylGeom(0.035, 0.07, { axis: ax, seg: 14 }), M.paintDark, { parent: wheel });
  // przekładnia przy końcu wału i wałek pośredni do koła
  const xe = Math.sign(kx || 1) * (L / 2 - 0.05);
  box(0.16, 0.18, 0.16, M.paintDark, { pos: [xe, yp, zp], r: 0.01, parent: g });
  const off = ax === 'x' ? [-Math.sign(kx || 1) * 0.06, 0, 0] : [0, 0, -Math.sign(kz || 1) * 0.06];
  const k0 = [kx + off[0], ky, kz + off[2]];
  const mid = [k0[0], yp, k0[2]];
  rod(k0, mid, 0.018, M.steelRaw, { parent: g });
  rod(mid, [xe, yp, zp], 0.018, M.steelRaw, { parent: g });
  box(0.08, 0.08, 0.08, M.paintDark, { pos: mid, r: 0.008, parent: g }); // przekładnia kątowa
  // wspornik koła (łożysko na wałku)
  box(0.06, 0.06, 0.06, M.paintDark, { pos: k0, r: 0.006, parent: g });
  g.userData.onOpen = (t) => {
    const a = t * 8 * Math.PI;
    if (ax === 'x') wheel.rotation.x = a; else wheel.rotation.z = a;
  };
  return g;
}

// ---------- Rygle ----------

export function buildRoofLatches(node) {
  const g = part('rygle_dachu');
  const p = P(node), w = p.szerokosc / 2;
  const s = -p.strona, z = s * (w + 0.035);
  const hooks = [];
  const base = [];
  for (const x of p.x_ramion) {
    // wspornik zaczepu na pudle pod krawędzią powłoki
    base.push(boxGeom(0.1, 0.1, 0.04, [x, p.y - 0.17, z], 0.006));
    const h = new THREE.Group();
    h.position.set(x, p.y - 0.13, z);
    g.add(h);
    // hak: ramię w górę i zaczep nad listwą brzegową powłoki
    box(0.05, 0.2, 0.02, M.steelRaw, { pos: [0, 0.1, 0], r: 0.004, parent: h });
    box(0.05, 0.02, 0.06, M.steelRaw, { pos: [0, 0.2, -s * 0.025], r: 0.004, parent: h });
    hooks.push(h);
  }
  merged(base, M.paintDark, { parent: g });
  // hak odchyla się na zewnątrz (od powłoki)
  g.userData.onOpen = (t) => { for (const h of hooks) h.rotation.x = s * 1.1 * phase1(t); };
  return g;
}

export const roofBuilders = {
  dach_wahliwy: buildSwingRoof,
  powloka_dachu: buildRoofShell,
  mechanizm_dachu: buildRoofLinkage,
  naped_dachu: buildRoofDrive,
  rygle_dachu: buildRoofLatches,
};
