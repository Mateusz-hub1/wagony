// Wspólne drzwi czołowe wagonów krytych (etap 18, Hccrrs) – typy w data/components/oslony.json:
//   drzwi_czolowe              – zespół: dwa skrzydła i zamknięcie
//   skrzydlo_drzwi_czolowych   – skrzydło na zawiasach pionowych przy krawędzi otworu, z żebrami
//                                i drążkiem ryglującym; „Otwórz” obraca je na zewnątrz (removeRot)
//   zamkniecie_drzwi_czolowych – zaczepy drążków ryglujących u góry i u dołu otworu
//   portal_czolowy             – rama otworu drzwiowego (słupy narożne, łuk górny, próg)
// Skrzydła obu stron mają param.strona (1: strona +z, −1: strona −z); ten sam tekst
// param.grupa_otwierania w węźle drzwi_czolowe (ustawia wagon) otwiera oba skrzydła naraz.
//
// Układ: początek w płaszczyźnie otworu (x = 0, skrzydła na zewnątrz w +x), y – jak w wagonie
// (0 = główka szyny), z w poprzek. Wagon wstawia drzwi gniazdem na czole (koniec −x: obrót [0, π, 0]).
// param.drzwi (łączony w górę drzewa):
//   obrys    – [[z, y], …] połowa obrysu otworu (z ≥ 0): od dolnego narożnika przy zawiasie
//              (z_zawiasu, y_progu) w górę, po łuku dachu do osi (0, y_szczytu) [m]
//   grubosc  – grubość skrzydła [m], kat – kąt otwarcia [stopnie]
//   portal   – szerokość ramy portalu wokół otworu [m]
// Wymiary profili, zawiasów i zamknięć – SZACUNKOWE (brak publicznych rysunków).
import { THREE, M, part, slot, mesh, box, merged, boxGeom, cylGeom, plateGeom, rod, inheritedParam } from '../../lib/geom.js';

const DEF = { obrys: [[1.35, 1.2], [1.35, 3.6], [0.9, 4.1], [0, 4.25]], grubosc: 0.05, kat: 100, portal: 0.1 };
const GAP = 0.006; // szczelina między skrzydłami w osi

function D(node) {
  const list = [];
  for (let n = node; n; n = n.parent) if (n.param?.drzwi) list.unshift(n.param.drzwi);
  return Object.assign({ ...DEF }, ...list);
}
const alongX = (u, v, w) => [w, v, u];
// y obrysu w punkcie a (odległość od osi, 0 … z_zawiasu) – górna krawędź otworu
function topAt(ob, a) {
  for (let i = ob.length - 1; i > 0; i--) {
    const [[za, ya], [zb, yb]] = [ob[i], ob[i - 1]]; // od osi na zewnątrz
    if (a >= za && a <= zb) return ya + ((yb - ya) * (a - za)) / Math.max(1e-6, zb - za);
  }
  return ob[1]?.[1] ?? ob[0][1];
}

// ---------- Zespół ----------

export function buildEndDoor(node) {
  const g = part('drzwi_czolowe');
  const d = D(node), zh = d.obrys[0][0], y0 = d.obrys[0][1];
  const a = (d.kat * Math.PI) / 180;
  for (const ch of node.children) {
    if (ch.typ === 'skrzydlo_drzwi_czolowych') {
      const s = ch.param?.strona ?? 1;
      slot(g, ch.id, { pos: [0, y0, s * zh], explode: [0.5, 0, s * 0.4], removeRot: [0, -s * a, 0] });
    } else slot(g, ch.id, { explode: [0.3, 0, 0] });
  }
  return g;
}

// ---------- Skrzydło ----------
// Układ skrzydła: początek na osi zawiasu u dołu; skrzydło leży w płaszczyźnie x = 0 … grubosc,
// sięga od zawiasu do osi wagonu (strona +z: z lokalne od −z_zawiasu do 0).
export function buildEndDoorLeaf(node) {
  const g = part('skrzydlo_drzwi_czolowych');
  const d = D(node), ob = d.obrys, zh = ob[0][0], y0 = ob[0][1], t = d.grubosc;
  const s = node.param?.strona ?? 1;
  const loc = (a) => s * (a - zh);              // odległość od osi → z lokalne
  // obrys skrzydła (z, y) w układzie lokalnym
  const pts = ob.map(([a, y]) => [loc(a), y - y0]);
  pts.push([loc(GAP), topAt(ob, GAP) - y0], [loc(GAP), 0.0]);
  const P = M.paintBody;
  mesh(plateGeom(pts, 0.01, 0.01 + 0.004, alongX), M.aluminium, { parent: g });           // poszycie zewnętrzne
  // rama skrzydła od wewnątrz: obwód (słupek przy zawiasie, słupek w osi, dół) i rygle poziome
  const fr = [];
  const H0 = ob[1][1] - y0;                                  // wysokość części pionowej
  fr.push(boxGeom(0.04, H0, 0.08, [0.03, H0 / 2, loc(zh - 0.04)], 0.004));
  const hc = topAt(ob, GAP) - y0;
  fr.push(boxGeom(0.04, hc - 0.04, 0.08, [0.03, hc / 2, loc(GAP + 0.04)], 0.004));
  fr.push(boxGeom(0.04, 0.08, zh - GAP, [0.03, 0.04, loc((zh + GAP) / 2)], 0.004));
  for (const yy of [H0 * 0.35, H0 * 0.7]) fr.push(boxGeom(0.035, 0.06, zh - GAP - 0.1, [0.03, yy, loc((zh + GAP) / 2)], 0.004));
  merged(fr, P, { parent: g });
  // żebra pionowe na zewnątrz (profile kapeluszowe) co ok. 0,45 m
  const ribs = [];
  for (let a = GAP + 0.3; a < zh - 0.15; a += 0.45) {
    const h = topAt(ob, a) - y0 - 0.12;
    ribs.push(boxGeom(0.025, h - 0.1, 0.05, [0.0275, 0.05 + (h - 0.1) / 2 + 0.05, loc(a)], 0.004));
  }
  merged(ribs, M.aluminium, { parent: g });
  // zawiasy (trzy) na osi zawiasu
  const hin = [];
  for (const yy of [0.25, H0 / 2, H0 - 0.25]) hin.push(cylGeom(0.022, 0.12, { seg: 14 }).translate(0, yy, 0));
  merged(hin, M.steelMachined, { parent: g });
  // drążek ryglujący przy krawędzi w osi, z dźwignią
  const zr = loc(GAP + 0.12), yt = hc - 0.05;
  rod([0.03 + t * 0.5, 0.05, zr], [0.03 + t * 0.5, yt, zr], 0.012, M.steelRaw, { parent: g });
  rod([0.03 + t * 0.5, 1.0, zr], [0.03 + t * 0.5, 1.0, zr + s * 0.35], 0.012, M.paintRed, { parent: g });
  return g;
}

// ---------- Zamknięcie (zaczepy drążków) ----------

export function buildEndDoorLock(node) {
  const g = part('zamkniecie_drzwi_czolowych');
  const d = D(node), ob = d.obrys, y0 = ob[0][1];
  const keep = [];
  for (const s of [1, -1]) {
    const z = s * (GAP + 0.12);
    keep.push(boxGeom(0.05, 0.04, 0.06, [0.06, y0 - 0.02, z], 0.004));                 // zaczep dolny (w progu)
    keep.push(boxGeom(0.05, 0.04, 0.06, [0.06, topAt(ob, GAP + 0.12) + 0.02, z], 0.004)); // zaczep górny
  }
  merged(keep, M.steelRaw, { parent: g });
  return g;
}

// ---------- Portal ----------
// Rama wokół otworu: pas wzdłuż obrysu (na zewnątrz od otworu), w głąb wagonu (−x), próg z blachą.
export function buildEndPortal(node) {
  const g = part('portal_czolowy');
  const d = D(node), ob = d.obrys, w = d.portal, zh = ob[0][0], y0 = ob[0][1];
  // pełna linia obrysu: strona +z od dołu do osi, potem strona −z do dołu
  const path = [...ob, ...ob.slice(0, -1).reverse().map(([a, y]) => [-a, y])];
  const outer = [], inner = [];
  path.forEach(([z, y], i) => {
    const q0 = path[Math.max(0, i - 1)], q1 = path[Math.min(path.length - 1, i + 1)];
    const dz = q1[0] - q0[0], dy = q1[1] - q0[1], l = Math.hypot(dz, dy) || 1;
    const nz = dy / l, ny = -dz / l;                         // normalna na zewnątrz otworu
    inner.push([z, y]);
    outer.push([z + nz * w, y + ny * w]);
  });
  mesh(plateGeom([...inner, ...outer.reverse()], -0.15, 0, alongX), M.paintBody, { parent: g });
  // próg z blachą żeberkową na całą szerokość
  box(0.15, 0.03, 2 * (zh + w), M.steelRaw, { pos: [-0.075, y0 - 0.015, 0], r: 0.003, parent: g });
  // uchwyty (poręcze) na słupach narożnych
  for (const s of [1, -1]) rod([0.04, y0 + 0.4, s * (zh + w / 2)], [0.04, y0 + 1.6, s * (zh + w / 2)], 0.014, M.paintWhite, { parent: g });
  return g;
}

export const endDoorBuilders = {
  drzwi_czolowe: buildEndDoor,
  skrzydlo_drzwi_czolowych: buildEndDoorLeaf,
  zamkniecie_drzwi_czolowych: buildEndDoorLock,
  portal_czolowy: buildEndPortal,
};
