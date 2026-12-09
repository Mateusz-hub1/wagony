// Wspólne wyposażenie wagonów kieszeniowych do naczep (etap 18, Sdggmrs) – typy w
// data/components/ladunek.json:
//   kieszen_naczepy    – kieszeń na koła naczepy: dno z dwóch półpowłok z otworami, poprzecznice
//                        kieszeni (obniżone), skosy na końcach, krawężniki wzdłuż boków
//   podpora_siodlowa   – kozioł (podpora) pod sworzeń królewski naczepy, z regulacją wysokości;
//                        dzieci: rama_podpory, glowica_podpory
//   rama_podpory       – rama kozła z elementami zgniatanymi (ochrona sworznia) i korbą regulacji
//   glowica_podpory    – płyta siodłowa z zamkiem sworznia królewskiego i wskaźnikiem wysokości;
//                        „Otwórz” podnosi ją do najwyższego położenia (pokazuje zakres regulacji)
//
// Budowa i wymiary wg DB Cargo (Sdggmrs(s) 738 / T3000): poziom kół naczepy 270 mm nad główką
// szyny, wysokości podpory 880 / 980 / 1 130 mm (ustawiana korbą w trzech położeniach), naczepa
// trzymana w podporze tylko sworzniem królewskim, bez klinów pod koła, podpora z elementami
// zgniatanymi chroniącymi sworzeń; szerokość kieszeni 2 700 mm (Wikipedia de, Taschenwagen).
// Wymiary profili, blach i elementów – SZACUNKOWE.
//
// Kieszeń – układ: początek w środku kieszeni na główce szyny (y = 0), x wzdłuż wagonu, +z w poprzek.
// param.kieszen (łączony w górę drzewa):
//   dlugosc   – długość dna kieszeni (bez skosów) [m]
//   szerokosc – szerokość kieszeni [m]
//   y_dna     – poziom kół naczepy (wierzch dna) [m nad główką szyny]
//   skos      – [długość, wysokość] skosów na obu końcach (dno wznosi się do poprzecznicy) [m]
//   poprzecznice – liczba poprzecznic pod dnem
// Podpora siodłowa – układ: początek na osi wagonu w miejscu sworznia, y = 0 na główce szyny.
// param.podpora:
//   y_bazy     – poziom odniesienia (poziom kół naczepy) [m], wysokosci – położenia płyty siodłowej
//                nad poziomem odniesienia [m], wysokosc – bieżące położenie (jedno z wysokosci),
//   y_mocowania – wierzch konstrukcji wagonu pod kozłem [m], szerokosc – rozstaw nóg kozła [m]
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylGeom, weld, plateGeom, inheritedParam } from '../../lib/geom.js';

const DEF_POCKET = { dlugosc: 10.49, szerokosc: 2.7, y_dna: 0.27, skos: [0.45, 0.3], poprzecznice: 7 };
const DEF_TRESTLE = { y_bazy: 0.27, wysokosci: [0.88, 0.98, 1.13], wysokosc: 0.98, y_mocowania: 1.0, szerokosc: 1.1 };
const T = 0.008; // grubość blach dna – SZACUNKOWE

function chain(node, key, def) {
  const list = [];
  for (let n = node; n; n = n.parent) if (n.param?.[key]) list.unshift(n.param[key]);
  return Object.assign({ ...def }, ...list);
}
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
const alongX = (u, v, w) => [w, v, u];

// ---------- Kieszeń ----------

export function buildPocket(node) {
  const g = part('kieszen_naczepy');
  const p = chain(node, 'kieszen', DEF_POCKET);
  const L = p.dlugosc / 2, W = p.szerokosc / 2, y = p.y_dna, [sl, sh] = p.skos;
  const P = M.paintDark;
  // dno: dwie półpowłoki (lewa i prawa) z przerwą w osi, każda z otworami odwadniającymi
  const half = [];
  for (const s of [1, -1]) {
    const [z0, z1] = sorted(s * 0.12, s * (W - 0.02));
    half.push(boxGeom(2 * L, T, z1 - z0, [0, y - T / 2, (z0 + z1) / 2], 0.002));
  }
  merged(half, M.steelRaw, { parent: g });
  // otwory w dnie (ciemne płytki zagłębione – odwodnienie, SZACUNKOWE co 0,9 m)
  const holes = [];
  for (let x = -L + 0.6; x < L - 0.5; x += 0.9) for (const s of [1, -1]) holes.push(boxGeom(0.3, 0.002, 0.18, [x, y + 0.0005, s * W * 0.55]));
  merged(holes, M.rubber, { parent: g });
  // skosy na końcach: blacha od dna w górę do poprzecznicy końcowej
  for (const e of [1, -1]) {
    const x0 = e * L, x1 = e * (L + sl);
    const out = [[x0, y], [x1, y + sh], [x1, y + sh - T * 1.5], [x0 + e * T, y - T]];
    const pts = e > 0 ? out : out.slice().reverse();
    mesh(plateGeom(pts.map(([xx, yy]) => [xx, yy]), -(W - 0.02), W - 0.02, (u, v, w) => [u, v, w]), P, { parent: g });
  }
  // poprzecznice kieszeni pod dnem (obniżone: dno leży na nich) i podłużnica w osi
  const cross = [];
  const n = Math.max(2, p.poprzecznice);
  for (let i = 0; i < n; i++) {
    const x = -L + 0.25 + (i * (2 * L - 0.5)) / (n - 1);
    cross.push(boxGeom(0.12, 0.012, 2 * W, [x, y - T - 0.006, 0], 0.002));          // pas górny
    cross.push(boxGeom(0.012, 0.16, 2 * W - 0.1, [x, y - T - 0.092, 0], 0.002));    // środnik
    cross.push(boxGeom(0.1, 0.012, 2 * W - 0.3, [x, y - T - 0.178, 0], 0.002));     // pas dolny
  }
  cross.push(boxGeom(2 * L, 0.14, 0.2, [0, y - T - 0.07, 0], 0.003));                 // podłużnica w osi pod przerwą
  merged(cross, P, { parent: g });
  // krawężniki wzdłuż boków (prowadzą koła, chronią ostojnice)
  for (const s of [1, -1]) boxFromTo([-L, L], [y, y + 0.06], sorted(s * (W - 0.02), s * (W - 0.06)), P, { r: 0.004, parent: g });
  for (const s of [1, -1]) weld([-L + 0.05, y + 0.002, s * 0.13], [L - 0.05, y + 0.002, s * 0.13], 0.004, { parent: g });
  return g;
}

// ---------- Podpora siodłowa ----------

export function buildTrestle(node) {
  const g = part('podpora_siodlowa');
  const p = chain(node, 'podpora', DEF_TRESTLE);
  const top = Math.max(...p.wysokosci);
  for (const ch of node.children) {
    if (ch.typ === 'glowica_podpory') {
      // płyta siodłowa w bieżącym położeniu; „Otwórz” – do najwyższego położenia
      slot(g, ch.id, { pos: [0, p.y_bazy + p.wysokosc, 0], explode: [0, 0.5, 0], openMove: [0, Math.max(0.001, top - p.wysokosc), 0] });
    } else slot(g, ch.id, { explode: [0, 0.2, 0] });
  }
  return g;
}

// Rama kozła: dwie nogi skośne do konstrukcji wagonu, kolumna prowadząca płytę siodłową,
// elementy zgniatane (rury) z przodu i korba regulacji wysokości z boku
export function buildTrestleFrame(node) {
  const g = part('rama_podpory');
  const p = chain(node, 'podpora', DEF_TRESTLE);
  // góra kolumny pod najniższą płytą (co najmniej 8 cm nad podstawą)
  const y0 = p.y_mocowania, yc = Math.max(p.y_bazy + Math.min(...p.wysokosci) - 0.08, y0 + 0.08);
  const B = p.szerokosc / 2, P = M.paintDark;
  // podstawa na konstrukcji wagonu
  box(0.5, 0.025, 2 * B + 0.2, P, { pos: [0, y0 + 0.0125, 0], r: 0.004, parent: g });
  // kolumna prowadząca (skrzynka) i nogi skośne
  boxFromTo([-0.13, 0.13], [y0 + 0.025, yc], [-0.13, 0.13], P, { r: 0.006, parent: g });
  const legs = [];
  for (const s of [1, -1]) {
    const a = new THREE.Vector3(0, y0 + 0.025, s * B), b = new THREE.Vector3(0, yc - 0.06, s * 0.13);
    const geo = new THREE.BoxGeometry(0.12, a.distanceTo(b), 0.08);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    const m = a.add(b).multiplyScalar(0.5);
    legs.push(geo.translate(m.x, m.y, m.z));
  }
  merged(legs, P, { parent: g });
  // elementy zgniatane (dwie rury z przodu kolumny – od strony kieszeni, −x)
  for (const s of [1, -1]) mesh(cylGeom(0.04, 0.22, { axis: 'x', seg: 16 }), M.steelRaw, { pos: [-0.24, yc - 0.12, s * 0.08], parent: g });
  box(0.02, 0.16, 0.26, P, { pos: [-0.355, yc - 0.12, 0], r: 0.003, parent: g });
  // korba regulacji (z boku kolumny, czerwona rękojeść)
  mesh(cylGeom(0.012, 0.25, { axis: 'z', seg: 10 }), M.steelRaw, { pos: [0.05, yc - 0.25, 0.25], parent: g });
  box(0.03, 0.15, 0.02, M.paintRed, { pos: [0.05, yc - 0.31, 0.38], r: 0.005, parent: g });
  weld([-0.25, y0 + 0.027, -B], [-0.25, y0 + 0.027, B], 0.005, { parent: g });
  return g;
}

// Głowica: płyta siodłowa z otworem i zamkiem sworznia królewskiego, rura wysuwna do kolumny,
// wskaźnik położenia (biała tabliczka z podziałką). Początek = wierzch płyty siodłowej w osi.
export function buildTrestleHead(node) {
  const g = part('glowica_podpory');
  const p = chain(node, 'podpora', DEF_TRESTLE);
  const drop = p.wysokosc - Math.min(...p.wysokosci) + 0.12; // rura wchodzi w kolumnę
  // płyta siodłowa (szer. ok. 0,9 m, SZACUNKOWE) z wycięciem prowadzącym sworzeń od strony kieszeni
  const plate = [[-0.45, -0.4], [0.35, -0.4], [0.35, 0.4], [-0.45, 0.4], [-0.45, 0.06], [-0.02, 0.06], [-0.02, -0.06], [-0.45, -0.06]];
  mesh(plateGeom(plate, -0.03, 0, (u, w, v) => [u, v, w]), M.paintDark, { parent: g });
  // zamek sworznia (szczęki) i dźwignia zamka
  box(0.16, 0.05, 0.22, M.steelMachined, { pos: [0.07, -0.055, 0], r: 0.006, parent: g });
  box(0.04, 0.03, 0.3, M.paintRed, { pos: [0.25, -0.05, 0.3], r: 0.005, parent: g });
  // rura wysuwna i żebra pod płytą
  mesh(cylGeom(0.09, drop, { seg: 24 }), M.steelRaw, { pos: [0, -0.03 - drop / 2, 0], parent: g });
  merged([-0.2, 0.2].map((z) => boxGeom(0.6, 0.12, 0.012, [-0.05, -0.09, z])), M.paintDark, { parent: g });
  // wskaźnik wysokości
  box(0.006, 0.12, 0.06, M.paintWhite, { pos: [0.36, -0.1, 0.32], r: 0.002, parent: g });
  return g;
}

export const pocketBuilders = {
  kieszen_naczepy: buildPocket,
  podpora_siodlowa: buildTrestle,
  rama_podpory: buildTrestleFrame,
  glowica_podpory: buildTrestleHead,
};
