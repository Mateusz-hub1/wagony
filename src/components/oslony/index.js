// Wspólne osłony przesuwne ładunku (etap 16):
//   – plandeka przesuwna na łukach, składana harmonijkowo (Rils) – typ "sekcja_plandeki",
//   – pokrywy teleskopowe (Shimmns) – typ "pokrywa_teleskopowa",
//   – ściany przesuwne i przegrody ładunkowe wagonów krytych (Habbiins) – slidingWall.js (etap 17),
//   – drzwi czołowe dwuskrzydłowe z portalem (Hccrrs) – endDoor.js (etap 18).
// Klucz = "typ" części w data/components/oslony.json (tam opisy i szablony).
//
// Wagon wstawia zespół "oslona_przesuwna" (ref: components/oslony.json#oslona_przesuwna)
// w gnieździe na wysokości GÓRY PROWADNIC (szyn jezdnych) najniższego poziomu, x = 0 na środku
// osłony. Dzieci zespołu: "prowadnice" (typ prowadnica_oslony) i sekcje (sekcja_plandeki albo
// pokrywa_teleskopowa) – w kolejności od końca +x do końca −x. Liczba sekcji = liczba dzieci w JSON.
//
// Parametry zespołu (param węzła osłony, dziedziczone):
//   dlugosc   – długość osłony wzdłuż wagonu [m]
//   szerokosc – szerokość zewnętrzna ścian najniższego poziomu [m]
//   wysokosc  – wysokość szczytu łuku nad górą prowadnic (poziom 0) [m]
//   sciana    – wysokość pionowej części ściany (od dołu poszycia do początku łuku) [m]
//   zakladka  – zakładka sąsiednich pokryw teleskopowych [m]
//   kolor_plandeki / kolor_pokryw – kolor (liczba, np. 0x4f5546)
//   odstep_lukow – największy odstęp łuków plandeki [m]; zlozenie – odstęp łuków po złożeniu [m]
//   sekcje – opcjonalna lista (w kolejności sekcji) { x0, x1, kierunek, poziom, przesuw }:
//     x0..x1 – zakres sekcji wzdłuż x; kierunek – plandeka składa się w stronę +1 (koniec x1)
//     albo −1 (koniec x0); poziom – pokrywa teleskopowa: 0 = najmniejsza (wewnętrzna), każdy
//     poziom wyżej jest o krok POZIOM większy i wjeżdża na niższe; przesuw – przesunięcie
//     pokrywy przy „Otwórz” [m] (znak = kierunek).
//   Bez "sekcje": sekcje równej długości; pokrywy – nieparzysta liczba: najmniejsza w środku,
//   skrajne największe (otwieranie w obie strony, jak Shimmns 708 DB), parzysta – rosnące ku +x;
//   plandeka – sekcja składa się w stronę bliższego końca wagonu.
//
// „Otwórz”: pokrywa teleskopowa przesuwa się (openMove, wjeżdża pod / na sąsiednią),
// sekcja plandeki zostaje na miejscu, a jej łuki zsuwają się, plandeka składa w fałdy
// (onOpen – ruch wewnątrz części, src/engine/explode.js).
// Wszystkie wymiary – SZACUNKOWE (brak publicznych rysunków warsztatowych).
import { THREE, M, part, slot, mesh, box, boxGeom, cylGeom, merged, plateGeom, paint, tarp, inheritedParam } from '../../lib/geom.js';
import { slidingWallBuilders } from './slidingWall.js';
import { endDoorBuilders } from './endDoor.js';
import { slidingDoorBuilders } from './slidingDoor.js';

const SECTION_TYPES = new Set(['sekcja_plandeki', 'pokrywa_teleskopowa']);
const STEP = 0.05;      // krok poziomu pokryw teleskopowych (szerzej i wyżej) – SZACUNKOWE
const SHELL_T = 0.004;  // grubość blachy pokrywy – SZACUNKOWE
const TARP_T = 0.003;   // grubość plandeki
const ROLL_R = 0.04;    // promień rolki wózka jezdnego – SZACUNKOWE
const BASE_GAP = 0.09;  // od góry prowadnicy do dołu poszycia (miejsce na rolki) – SZACUNKOWE
const RAIL_W = 0.06, RAIL_H = 0.08; // przekrój prowadnicy – SZACUNKOWE

const DEF = {
  dlugosc: 10.8, szerokosc: 2.9, wysokosc: 2.5, sciana: 0.5, zakladka: 0.15,
  kolor_plandeki: 0x4f5546, kolor_pokryw: 0x7d8186, odstep_lukow: 1.0, zlozenie: 0.1,
};
const P = (node) => inheritedParam(node, DEF);

// ---------- Układ sekcji ----------

// Zespół osłony dla dowolnej części w środku (sekcji, łuków, plandeki…)
function assemblyOf(node) {
  for (let n = node; n; n = n.parent) if (n.typ === 'oslona_przesuwna') return n;
  return node;
}
function sectionOf(node) {
  for (let n = node; n; n = n.parent) if (SECTION_TYPES.has(n.typ)) return n;
  return null;
}

// Układ wszystkich sekcji zespołu: [{ node, x0, x1, c, len, kierunek, poziom, przesuw, typ }]
function layout(asm) {
  if (asm._oslonaLayout) return asm._oslonaLayout;
  const p = P(asm);
  const secs = asm.children.filter((c) => SECTION_TYPES.has(c.typ));
  const n = secs.length, L = p.dlugosc, s = L / Math.max(n, 1);
  const out = secs.map((node, i) => {
    const tele = node.typ === 'pokrywa_teleskopowa';
    const z = tele && n > 1 ? p.zakladka / 2 : 0;
    let x1 = L / 2 - i * s + (i > 0 ? z : 0);
    let x0 = L / 2 - (i + 1) * s - (i < n - 1 ? z : 0);
    const c0 = (x0 + x1) / 2;
    // domyślny poziom: nieparzysta liczba – symetrycznie (środek najniżej), parzysta – rosnąco ku +x
    const poziom = !tele ? 0 : n % 2 ? Math.round(Math.abs(i - (n - 1) / 2)) : n - 1 - i;
    return { node, typ: node.typ, x0, x1, c: c0, len: x1 - x0, poziom, kierunek: c0 >= 0 ? 1 : -1, przesuw: 0 };
  });
  // domyślne przesunięcia pokryw teleskopowych
  const maxLvl = Math.max(0, ...out.map((o) => o.poziom));
  for (const o of out) {
    if (o.typ !== 'pokrywa_teleskopowa' || n < 2) continue;
    if (o.poziom === maxLvl) o.przesuw = (o.c > 0 ? -1 : 1) * s;          // skrajna: nasuwa się na sąsiednią
    else if (n % 2 && Math.abs(o.c) < 1e-6) o.przesuw = -s;               // środkowa: pod pokrywę od strony −x
    else o.przesuw = (o.c > 0 ? 1 : -1) * s;                               // pośrednia: pod skrajną
    // koniec pokrywy (z zakładką) nie wyjeżdża poza prowadnice (±L/2) – nie wchodzi w ścianę czołową
    const end = o.przesuw < 0 ? o.x0 + o.przesuw : o.x1 + o.przesuw;
    if (Math.abs(end) > L / 2) o.przesuw -= Math.sign(end) * (Math.abs(end) - L / 2);
  }
  // nadpisania z param.sekcje
  (p.sekcje ?? []).forEach((ov, i) => {
    if (!out[i] || !ov) return;
    Object.assign(out[i], ov);
    out[i].c = (out[i].x0 + out[i].x1) / 2;
    out[i].len = out[i].x1 - out[i].x0;
  });
  asm._oslonaLayout = out;
  return out;
}
const secLayout = (secNode) => layout(assemblyOf(secNode)).find((o) => o.node === secNode);

// Przekrój poziomu k: połówka szerokości a, półoś pionowa łuku c, góra ściany yw, dół poszycia yb
function levelDims(p, k, inset = 0) {
  const a = p.szerokosc / 2 + k * STEP - inset;
  const yw = BASE_GAP + p.sciana;                       // góra ściany (jednakowa dla wszystkich poziomów)
  const c = p.wysokosc - yw + k * STEP - inset;
  const yb = BASE_GAP - k * STEP;                       // dół poszycia (wyższe poziomy niżej, na zewnątrz)
  return { a, c, yw, yb, rail: -k * STEP };
}

// Obrys przekroju (z, y): od dołu ściany +z w górę, łuk eliptyczny, w dół ściany −z
function profile({ a, c, yw, yb }, seg = 28) {
  const pts = [[a, yb], [a, yw]];
  for (let i = 1; i < seg; i++) {
    const t = (i / seg) * Math.PI;
    pts.push([a * Math.cos(t), yw + c * Math.sin(t)]);
  }
  pts.push([-a, yw], [-a, yb]);
  return pts;
}

// Powłoka (blacha / plandeka) o grubości t wzdłuż x od x0 do x1
function shellGeom(d, t, x0, x1, seg) {
  const outer = profile(d, seg);
  const inner = profile({ ...d, a: d.a - t, c: d.c - t }, seg).reverse();
  return plateGeom([...outer, ...inner], x0, x1, (u, v, w) => [w, v, u]);
}

// Pas wzdłuż obrysu (usztywnienie / łuk) o szerokości w (wzdłuż x) i głębokości h do środka
function ribGeom(d, h, x, w, seg) {
  return shellGeom(d, h, x - w / 2, x + w / 2, seg);
}

// ---------- Zespół ----------

export function buildCover(node) {
  const g = part('oslona_przesuwna');
  const L = layout(node);
  for (const ch of node.children) {
    if (ch.typ === 'prowadnica_oslony') { slot(g, ch.id, { explode: [0, -0.35, 0] }); continue; }
    const o = L.find((q) => q.node === ch);
    if (!o) { slot(g, ch.id, {}); continue; }
    if (o.typ === 'pokrywa_teleskopowa') {
      slot(g, ch.id, { pos: [o.c, 0, 0], explode: [0, 0.7 + 0.45 * o.poziom, 0], openMove: o.przesuw ? [o.przesuw, 0, 0] : null });
    } else {
      // sekcja plandeki zostaje na miejscu – ruszają się jej łuki i fałdy (onOpen)
      slot(g, ch.id, { pos: [o.c, 0, 0], explode: [0, 0.8, 0], openMove: [0, 0, 0] });
    }
  }
  return g;
}

// Prowadnice (szyny jezdne) – po jednej parze na każdy poziom pokryw, na całej długości osłony
export function buildGuides(node) {
  const g = part('prowadnice_oslony');
  const asm = assemblyOf(node), p = P(asm);
  const lv = Math.max(0, ...layout(asm).map((o) => o.poziom));
  const geoms = [];
  for (let k = 0; k <= lv; k++) {
    const d = levelDims(p, k);
    for (const s of [-1, 1]) {
      const z = s * (d.a - SHELL_T / 2);
      geoms.push(boxGeom(p.dlugosc, RAIL_H, RAIL_W, [0, d.rail - RAIL_H / 2, z], 0.006));
      // listwa jezdna (bieżnia rolek) na górze
      geoms.push(boxGeom(p.dlugosc, 0.012, 0.03, [0, d.rail - 0.006, z], 0.003));
    }
  }
  merged(geoms, M.paintDark, { parent: g });
  return g;
}

// ---------- Pokrywa teleskopowa ----------

export function buildHood(node) {
  const g = part('pokrywa_teleskopowa');
  const o = secLayout(node);
  for (const ch of node.children) {
    const e = { poszycie_pokrywy: [0, 0.4, 0], wozki_jezdne: [0, -0.25, 0], rygiel_oslony: [0, -0.15, 0.3] }[ch.typ] ?? [0, 0.2, 0];
    slot(g, ch.id, { explode: e });
  }
  g.userData.oslona = o;
  return g;
}

// Poszycie pokrywy: blacha łukowa z usztywnieniami od środka i listwami dolnymi
export function buildHoodShell(node) {
  const g = part('poszycie_pokrywy');
  const sec = sectionOf(node), o = secLayout(sec), p = P(assemblyOf(node));
  const d = levelDims(p, o.poziom), h = o.len / 2;
  const mat = paint(p.kolor_pokryw);
  mesh(shellGeom(d, SHELL_T, -h, h, 40), mat, { parent: g });
  // usztywnienia (łuki z blachy giętej) co ok. 0,6 m – od środka, żeby pokrywy mogły na siebie najeżdżać
  const nr = Math.max(2, Math.round(o.len / 0.6));
  const ribs = [];
  for (let i = 0; i <= nr; i++) {
    const x = -h + 0.04 + (i * (o.len - 0.08)) / nr;
    ribs.push(ribGeom({ ...d, a: d.a - SHELL_T, c: d.c - SHELL_T }, 0.035, x, 0.05, 40));
  }
  merged(ribs, mat, { parent: g });
  // listwy dolne (kątowniki wzdłuż dołu ścian)
  for (const s of [-1, 1]) box(o.len, 0.05, 0.03, mat, { pos: [0, d.yb + 0.025, s * (d.a - SHELL_T - 0.015)], r: 0.004, parent: g });
  return g;
}

// Wózki jezdne: po dwa na stronę (przy końcach pokrywy), każdy z dwiema rolkami
export function buildCarriages(node) {
  const g = part('wozki_jezdne');
  const sec = sectionOf(node), o = secLayout(sec), p = P(assemblyOf(node));
  addCarriages(g, [-(o.len / 2 - 0.35), o.len / 2 - 0.35], levelDims(p, o.poziom));
  return g;
}

function addCarriages(par, xs, d) {
  for (const x of xs) for (const s of [-1, 1]) {
    const z = s * (d.a - SHELL_T / 2);
    // jarzmo wózka przykręcone do dołu ściany
    box(0.3, d.yb - d.rail - ROLL_R + 0.02, 0.012, M.paintDark, { pos: [x, (d.yb + d.rail + ROLL_R) / 2 + 0.01, z + s * 0.02], r: 0.003, parent: par });
    for (const dx of [-0.09, 0.09]) {
      mesh(cylGeom(ROLL_R, 0.025, { axis: 'z', seg: 20 }), M.steelRaw, { pos: [x + dx, d.rail + ROLL_R, z], parent: par });
      mesh(cylGeom(0.012, 0.05, { axis: 'z', seg: 10 }), M.steelMachined, { pos: [x + dx, d.rail + ROLL_R, z + s * 0.01], parent: par });
    }
  }
}

// Rygiel: zamknięcie osłony w położeniu jazdy – dźwignia z zaczepem przy dole ściany
export function buildLatch(node) {
  const g = part('rygiel_oslony');
  const sec = sectionOf(node), o = secLayout(sec), p = P(assemblyOf(node));
  const d = levelDims(p, o.poziom);
  const tele = sec.typ === 'pokrywa_teleskopowa';
  // pokrywa: rygiel przy końcu od strony przesuwu; plandeka: na pierwszym łuku (prowadzącym)
  const xEnd = tele ? (o.przesuw >= 0 ? o.len / 2 - 0.12 : -o.len / 2 + 0.12) : leadX(o) - o.c;
  const holder = new THREE.Group();
  g.add(holder);
  for (const s of [-1, 1]) {
    const z = s * (d.a + 0.035);
    box(0.08, 0.12, 0.03, M.paintDark, { pos: [xEnd, d.yb + 0.08, z], r: 0.004, parent: holder });
    mesh(cylGeom(0.012, 0.05, { axis: 'z', seg: 10 }), M.steelRaw, { pos: [xEnd, d.yb + 0.1, z + s * 0.025], parent: holder });
    // dźwignia (czerwona rękojeść – element obsługowy)
    const lev = box(0.03, 0.32, 0.02, M.paintRed, { pos: [xEnd, d.yb + 0.02, z + s * 0.045], r: 0.005, parent: holder });
    lev.rotation.z = s * 0.25;
  }
  if (!tele) {
    const lead = o.kierunek > 0 ? 0 : hoopXs(o, p).length - 1;
    g.userData.onOpen = (t) => { holder.position.x = hoopPos(o, p, lead, t) - leadX(o); };
  }
  return g;
}

// ---------- Plandeka harmonijkowa ----------

// Położenia łuków sekcji (x w układzie zespołu) w stanie zamkniętym
function hoopXs(o, p) {
  const m = Math.max(2, Math.ceil(o.len / p.odstep_lukow) + 1);
  return Array.from({ length: m }, (_, j) => o.x0 + 0.05 + (j * (o.len - 0.1)) / (m - 1));
}
// Łuk prowadzący (najdalej od końca, ku któremu plandeka się składa)
const leadX = (o) => (o.kierunek > 0 ? o.x0 + 0.05 : o.x1 - 0.05);
// Położenie łuku j (numer w hoopXs) przy otwarciu t (0..1), x w układzie zespołu
function hoopPos(o, p, j, t) {
  const xs = hoopXs(o, p), m = xs.length;
  const jj = o.kierunek > 0 ? j : m - 1 - j;                // numer licząc od łuku prowadzącego
  const xi = xs[o.kierunek > 0 ? jj : m - 1 - jj];
  const folded = o.kierunek > 0 ? xs[m - 1] - (m - 1 - jj) * p.zlozenie : xs[0] + (m - 1 - jj) * p.zlozenie;
  return xi + (folded - xi) * t;
}

export function buildTarpSection(node) {
  const g = part('sekcja_plandeki');
  for (const ch of node.children) {
    const e = { luki_plandeki: [0, -0.3, 0], poszycie_plandeki: [0, 0.5, 0], rygiel_oslony: [0, -0.2, 0.3], naciag_plandeki: [0, -0.2, 0.4] }[ch.typ] ?? [0, 0.2, 0];
    slot(g, ch.id, { explode: e });
  }
  return g;
}

// Łuki (pałąki) z wózkami jezdnymi – każdy łuk przesuwa się po prowadnicach przy otwieraniu
export function buildHoops(node) {
  const g = part('luki_plandeki');
  const sec = sectionOf(node), o = secLayout(sec), p = P(assemblyOf(node));
  const d = levelDims(p, o.poziom);
  const inner = { ...d, a: d.a - TARP_T - 0.002, c: d.c - TARP_T - 0.002 };
  const xs = hoopXs(o, p);
  const hoops = xs.map((x) => {
    const h = new THREE.Group();
    h.position.x = x - o.c;
    g.add(h);
    // łuk z rury prostokątnej (pas wzdłuż obrysu) + słupki ścian
    mesh(ribGeom(inner, 0.04, 0, 0.04, 36), M.paintDarkRound, { parent: h });
    return h;
  });
  for (const h of hoops) addCarriages(h, [0], d);
  g.userData.onOpen = (t) => {
    hoops.forEach((h, j) => { h.position.x = hoopPos(o, p, j, t) - o.c; });
  };
  return g;
}

// Plandeka: pola między łukami, lekko wklęsłe (naciągnięte); przy składaniu pola się zwężają
// i wybrzuszają na zewnątrz (fałdy)
export function buildTarp(node) {
  const g = part('poszycie_plandeki');
  const sec = sectionOf(node), o = secLayout(sec), p = P(assemblyOf(node));
  const d = levelDims(p, o.poziom);
  const mat = tarp(p.kolor_plandeki);
  const xs = hoopXs(o, p);
  // brzegi: od końca sekcji do pierwszego / ostatniego łuku też są pola
  const edges = [o.x0, ...xs, o.x1];
  const bays = [];
  for (let j = 0; j < edges.length - 1; j++) {
    const w = edges[j + 1] - edges[j];
    if (w < 0.02) continue;
    const geo = shellGeom(d, TARP_T, -w / 2, w / 2, 36);
    // ugięcie do środka między łukami (sinus wzdłuż pola) – plandeka nie jest sztywna
    const pos = geo.attributes.position, cy = d.yw;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const k = 0.018 * Math.cos((x / w) * Math.PI);
      const ry = Math.max(0, y - cy), len = Math.hypot(z, ry) || 1;
      pos.setXYZ(i, x, y - (k * ry) / len, z - (k * z) / len);
    }
    geo.computeVertexNormals();
    const m = mesh(geo, mat, { pos: [(edges[j] + edges[j + 1]) / 2 - o.c, 0, 0], parent: g });
    bays.push({ m, j, w });
  }
  // listwy dolne plandeki (z oczkami do linki) – dzielone na pola, żeby składały się razem z nimi
  g.userData.onOpen = (t) => {
    const hx = xs.map((_, j) => hoopPos(o, p, j, t));
    const e = [o.kierunek > 0 ? hx[0] - (xs[0] - o.x0) * (1 - t) : o.x0, ...hx, o.kierunek > 0 ? o.x1 : hx[hx.length - 1] + (o.x1 - xs[xs.length - 1]) * (1 - t)];
    for (const b of bays) {
      const a0 = e[b.j], a1 = e[b.j + 1];
      const sx = Math.max(0.04, (a1 - a0) / b.w);
      b.m.position.x = (a0 + a1) / 2 - o.c;
      // złożone pole wybrzusza się (szersze i wyższe) – fałda
      const bulge = (1 - sx) * 0.03;
      b.m.scale.set(sx, 1 + bulge, 1 + bulge);
    }
  };
  return g;
}

// Napinacz plandeki: dźwignia z zapadką przy nieruchomym końcu sekcji, po obu stronach
export function buildTensioner(node) {
  const g = part('naciag_plandeki');
  const sec = sectionOf(node), o = secLayout(sec), p = P(assemblyOf(node));
  const d = levelDims(p, o.poziom);
  const x = (o.kierunek > 0 ? o.x1 - 0.2 : o.x0 + 0.2) - o.c;
  for (const s of [-1, 1]) {
    const z = s * (d.a + 0.03);
    box(0.16, 0.1, 0.025, M.paintDark, { pos: [x, d.yb + 0.12, z], r: 0.004, parent: g });
    mesh(cylGeom(0.035, 0.03, { axis: 'z', seg: 18 }), M.steelRaw, { pos: [x, d.yb + 0.12, z + s * 0.025], parent: g });
    box(0.025, 0.25, 0.02, M.paintRed, { pos: [x + 0.06, d.yb + 0.2, z + s * 0.045], r: 0.005, parent: g });
  }
  return g;
}

export const coverBuilders = {
  oslona_przesuwna: buildCover,
  prowadnica_oslony: buildGuides,
  pokrywa_teleskopowa: buildHood,
  poszycie_pokrywy: buildHoodShell,
  wozki_jezdne: buildCarriages,
  rygiel_oslony: buildLatch,
  sekcja_plandeki: buildTarpSection,
  luki_plandeki: buildHoops,
  poszycie_plandeki: buildTarp,
  naciag_plandeki: buildTensioner,
  // ściany przesuwne i przegrody wagonów krytych (Habbiins) – slidingWall.js
  ...slidingWallBuilders,
  // drzwi czołowe wagonów krytych (Hccrrs) – endDoor.js
  ...endDoorBuilders,
  ...slidingDoorBuilders,
};
