// Wspólne ściany przesuwne wagonów krytych (etap 17, Habbiins) – typy w data/components/oslony.json:
//   sciana_przesuwna   – zespół jednej ściany (dzieci: poszycie_sciany, wozki_jezdne_sciany, zamkniecie_sciany)
//   poszycie_sciany    – wypukła ściana z aluminium z przetłoczeniami, ramą i uszczelkami
//   wozki_jezdne_sciany – rolki dolne (na szynie) i rolki prowadzące górne
//   zamkniecie_sciany  – drążek ryglujący z dźwignią na słupku końcowym ściany
//   prowadnica_sciany  – szyna jezdna dolna i prowadnica górna jednej strony wagonu
//   przegroda_ladunkowa – ściana działowa przesuwna wewnątrz wagonu, ryglowana do podłogi i dachu
//
// Budowa wg DB Cargo (katalog wagonów, Habbiins 344): ściany przesuwne dwuczęściowe z aluminium,
// każda odsłania ok. 50 % długości ładunkowej; ściana prowadzona górą, jedzie na rolkach dołem,
// równolegle do pudła; zabezpieczona przed przesunięciem w obu położeniach krańcowych; wagon
// przygotowany do 6–8 przesuwnych i ryglowanych przegród.
//
// Ściana – układ lokalny: początek w środku dolnej krawędzi ściany, na jej wewnętrznej powierzchni
// (położenie zamknięte), x wzdłuż ściany, y w górę, +z na zewnątrz wagonu. Wagon wstawia ją
// gniazdem z openMove: [0, 0, 0] („Otwórz” bez przesuwu całości – ruch robi onOpen), strona −z:
// obrót [0, Math.PI, 0]. Parametry (param.sciana_przesuwna, łączone w górę drzewa – ściana może
// nadpisać pojedyncze pola):
//   dlugosc      – długość ściany [m]
//   wysokosc     – wysokość ściany [m]
//   wybrzuszenie – wypukłość ściany na zewnątrz w połowie wysokości [m]
//   odsuniecie   – odsunięcie ściany na zewnątrz przed przesuwem [m] (ściany jednej strony różne,
//                  żeby przejeżdżały jedna po drugiej)
//   przesuw      – przesuw wzdłuż ściany przy otwarciu (znak = kierunek w układzie lokalnym) [m]
//   zamek        – koniec ściany z zamknięciem: 1 (+x) albo −1
// „Otwórz”: najpierw obrót dźwigni zamknięcia i odsunięcie ściany (t 0–0,2), potem przesuw (t 0,2–1).
//
// Prowadnica – układ wagonu, strona +z (strona −z: obrót [0, Math.PI, 0]); param.prowadnice_scian:
//   dlugosc – długość szyny / prowadnicy [m], y_dol – spód ścian (zamkniętych) [m], y_gora – góra ścian [m],
//   z – wewnętrzna powierzchnia zamkniętych ścian [m], zasieg – szerokość toru jazdy na zewnątrz [m]
//
// Przegroda – układ lokalny: początek na podłodze w osi wagonu, płaszczyzna przegrody x = 0;
// param.przegroda: { szerokosc – szerokość wnętrza [m], wysokosc – od podłogi do prowadnicy w dachu [m] }.
// Wagon wstawia ją gniazdem z openMove: [przesuw, 0, 0]; onOpen cofa rygle na początku ruchu.
// Wszystkie wymiary profili, rolek i zamknięć – SZACUNKOWE (brak publicznych rysunków).
import { THREE, M, part, slot, mesh, box, boxGeom, cylGeom, merged, plateGeom, rod } from '../../lib/geom.js';

const SKIN_T = 0.004;   // grubość poszycia aluminiowego – SZACUNKOWE
const FRAME_D = 0.06;   // głębokość ramy ściany (do środka) – SZACUNKOWE
const ROLL_H = 0.1;     // od szyny jezdnej do spodu ściany (miejsce na wózki) – SZACUNKOWE
const ROLL_R = 0.045;   // promień rolki dolnej – SZACUNKOWE
const SEAM = 0.3;       // rozstaw przetłoczeń pionowych – SZACUNKOWE

const DEF_WALL = { dlugosc: 11.1, wysokosc: 2.9, wybrzuszenie: 0.06, odsuniecie: 0.12, przesuw: -11.0, zamek: 1 };
const DEF_GUIDE = { dlugosc: 22.6, y_dol: 1.2, y_gora: 4.1, z: 1.4, zasieg: 0.4 };
const DEF_PART = { szerokosc: 2.8, wysokosc: 2.8 };

// Parametr-obiekt łączony z całej ścieżki do korzenia (bliższe węzły nadpisują pola dalszych)
function chainParam(node, key, def) {
  const chain = [];
  for (let n = node; n; n = n.parent) if (n.param?.[key]) chain.unshift(n.param[key]);
  return Object.assign({ ...def }, ...chain);
}
function wallOf(node) {
  for (let n = node; n; n = n.parent) if (n.typ === 'sciana_przesuwna') return n;
  return node;
}
const W = (node) => chainParam(wallOf(node), 'sciana_przesuwna', DEF_WALL);

// Wypukłość ściany na wysokości y (0 na dole i na górze, max w połowie)
const bulge = (q, y) => q.wybrzuszenie * Math.sin((Math.PI * Math.min(Math.max(y, 0), q.wysokosc)) / q.wysokosc);
const smooth = (v) => { const c = Math.min(Math.max(v, 0), 1); return c * c * (3 - 2 * c); };
// Fazy otwierania: odryglowanie i odsunięcie, potem przesuw
const phase1 = (t) => smooth(t / 0.2);
const phase2 = (t) => smooth((t - 0.2) / 0.8);

// Przekrój ściany (u = z, v = y): pas między powierzchnią z0(y) a z1(y)
function bandOutline(q, z0, z1, ya = 0, yb = q.wysokosc, seg = 16) {
  const a = [], b = [];
  for (let i = 0; i <= seg; i++) {
    const y = ya + ((yb - ya) * i) / seg;
    a.push([z0(y), y]);
    b.push([z1(y), y]);
  }
  return [...a, ...b.reverse()];
}
const alongX = (u, v, w) => [w, v, u];

// ---------- Zespół ściany ----------

export function buildSlidingWall(node) {
  const g = part('sciana_przesuwna');
  const q = W(node);
  for (const ch of node.children) {
    const e = ch.typ === 'zamkniecie_sciany' ? [0, 0, 0.35] : ch.typ === 'wozki_jezdne_sciany' ? [0, -0.4, 0.15] : [0, 0, 0.25];
    slot(g, ch.id, { explode: e });
  }
  // ruch całej ściany: odsunięcie na zewnątrz, potem przesuw (w układzie gniazda, dodawany do położenia)
  const v = new THREE.Vector3();
  g.userData.onOpen = (t) => {
    v.set(q.przesuw * phase2(t), 0, q.odsuniecie * phase1(t));
    if (g.userData.baseRot) v.applyEuler(g.userData.baseRot);
    g.position.add(v);
  };
  return g;
}

// ---------- Poszycie ----------

export function buildWallSkin(node) {
  const g = part('poszycie_sciany');
  const q = W(node), L = q.dlugosc, H = q.wysokosc, A = M.aluminium;
  const zIn = (y) => bulge(q, y);
  // blacha zewnętrzna
  mesh(plateGeom(bandOutline(q, zIn, (y) => zIn(y) + SKIN_T, 0, H, 24), -L / 2 + 0.03, L / 2 - 0.03, alongX), A, { parent: g });
  // przetłoczenia pionowe na zewnątrz
  const seams = [];
  for (let x = -L / 2 + SEAM; x < L / 2 - SEAM / 2; x += SEAM) {
    seams.push(plateGeom(bandOutline(q, (y) => zIn(y) + SKIN_T, (y) => zIn(y) + SKIN_T + 0.01, 0.12, H - 0.1, 12), x - 0.012, x + 0.012, alongX));
  }
  merged(seams, A, { parent: g });
  // rama: profile pionowe (do środka) co ok. 1,1 m, pas górny i dolny, słupki końcowe
  const fr = [];
  const n = Math.max(2, Math.round(L / 1.1));
  for (let i = 1; i < n; i++) {
    const x = -L / 2 + (i * L) / n;
    fr.push(plateGeom(bandOutline(q, (y) => zIn(y) - FRAME_D, zIn, 0.08, H - 0.08, 12), x - 0.025, x + 0.025, alongX));
  }
  fr.push(boxGeom(L, 0.08, FRAME_D + 0.02, [0, 0.04, -FRAME_D / 2 + 0.01], 0.004));        // pas dolny
  fr.push(boxGeom(L, 0.08, FRAME_D + 0.02, [0, H - 0.04, -FRAME_D / 2 + 0.01], 0.004));    // pas górny
  for (const s of [-1, 1]) {
    fr.push(boxGeom(0.06, H, FRAME_D + SKIN_T + 0.012, [s * (L / 2 - 0.03), H / 2, -FRAME_D / 2 + 0.008], 0.005)); // słupki
  }
  merged(fr, A, { parent: g });
  // uszczelki gumowe na krawędziach końcowych i u dołu
  const seal = [];
  for (const s of [-1, 1]) seal.push(boxGeom(0.012, H - 0.04, 0.03, [s * (L / 2 + 0.004), H / 2, -0.02]));
  seal.push(boxGeom(L - 0.08, 0.012, 0.03, [0, -0.004, -0.02]));
  merged(seal, M.rubber, { parent: g });
  return g;
}

// ---------- Wózki jezdne (rolki dolne) i rolki prowadzące górne ----------

export function buildWallRollers(node) {
  const g = part('wozki_jezdne_sciany');
  const q = W(node), L = q.dlugosc, H = q.wysokosc;
  const yR = -ROLL_H + ROLL_R, zR = -0.02;
  const steel = [], rollers = [];
  for (const s of [-1, 1]) {
    const x = s * (L / 2 - 0.45);
    // jarzmo wózka pod pasem dolnym
    steel.push(boxGeom(0.36, ROLL_H - 0.01, 0.012, [x, -ROLL_H / 2 + 0.004, zR + 0.035], 0.003));
    steel.push(boxGeom(0.36, 0.012, 0.07, [x, -0.006, zR], 0.003));
    for (const dx of [-0.11, 0.11]) {
      rollers.push(cylGeom(ROLL_R, 0.03, { axis: 'z', seg: 20 }).translate(x + dx, yR, zR));
      steel.push(cylGeom(0.012, 0.06, { axis: 'z', seg: 10 }).translate(x + dx, yR, zR + 0.015));
    }
    // rolka prowadząca górna (oś pionowa) na wsporniku nad pasem górnym
    steel.push(boxGeom(0.12, 0.05, 0.05, [x, H + 0.025, -0.03], 0.004));
    rollers.push(cylGeom(0.035, 0.05, { seg: 18 }).translate(x, H + 0.075, -0.03));
  }
  merged(steel, M.paintDark, { parent: g });
  merged(rollers, M.steelRaw, { parent: g });
  return g;
}

// ---------- Zamknięcie ściany ----------
// Drążek ryglujący wzdłuż słupka końcowego, zaczepy u góry i u dołu, dźwignia z rękojeścią;
// przy otwieraniu drążek obraca się (dźwignia odchyla się od ściany), potem jedzie ze ścianą.
export function buildWallLock(node) {
  const g = part('zamkniecie_sciany');
  const q = W(node), L = q.dlugosc, H = q.wysokosc;
  // drążek tuż nad poszyciem (płaskie zamknięcie – wystaje ok. 4 cm poza ścianę, SZACUNKOWE)
  const x = q.zamek * (L / 2 - 0.12), zr = q.wybrzuszenie + SKIN_T + 0.016;
  const h = new THREE.Group();
  h.position.set(x, 0, zr);
  g.add(h);
  mesh(cylGeom(0.012, H + 0.06, { seg: 12 }), M.steelRaw, { pos: [0, H / 2, 0], parent: h });
  for (const y of [-0.02, H + 0.02]) box(0.05, 0.025, 0.024, M.steelRaw, { pos: [0, y, 0], r: 0.004, parent: h }); // zaczepy
  // dźwignia (czerwona rękojeść) – w położeniu zamkniętym leży płasko na ścianie
  box(0.04, 0.05, 0.024, M.paintDark, { pos: [0, 1.0, 0], r: 0.006, parent: h });
  rod([0, 1.0, 0], [-q.zamek * 0.42, 1.0, 0.004], 0.011, M.paintRed, { parent: h });
  // prowadniki drążka (nieruchome względem ściany): od poszycia do drążka
  const guides = [];
  for (const y of [0.25, H / 2 + 0.3, H - 0.25]) guides.push(boxGeom(0.05, 0.035, zr - bulge(q, y) + 0.004, [x, y, (zr + bulge(q, y)) / 2], 0.003));
  merged(guides, M.paintDark, { parent: g });
  g.userData.onOpen = (t) => { h.rotation.y = q.zamek * (Math.PI / 2) * phase1(t); };
  return g;
}

// ---------- Prowadnice ścian (jedna strona) ----------

export function buildWallGuides(node) {
  const g = part('prowadnica_sciany');
  const p = chainParam(node, 'prowadnice_scian', DEF_GUIDE);
  const yr = p.y_dol - ROLL_H, z0 = p.z - 0.06, z1 = p.z + p.zasieg;
  const geo = [];
  // szyna jezdna: półka z bieżnią na wspornikach
  geo.push(boxGeom(p.dlugosc, 0.016, z1 - z0, [0, yr - 0.008, (z0 + z1) / 2], 0.003));
  geo.push(boxGeom(p.dlugosc, 0.1, 0.012, [0, yr - 0.066, z0 + 0.006], 0.003));
  for (let x = -p.dlugosc / 2 + 0.3; x <= p.dlugosc / 2 - 0.29; x += 1.2) {
    geo.push(boxGeom(0.012, 0.1, z1 - z0 - 0.02, [x, yr - 0.066, (z0 + z1) / 2 - 0.01], 0.002));
  }
  // prowadnica górna: ceownik nad ścianami (rolki prowadzące jadą w środku)
  const yg = p.y_gora;
  geo.push(boxGeom(p.dlugosc, 0.012, z1 - z0, [0, yg + 0.13, (z0 + z1) / 2], 0.003));
  for (const zz of [p.z - 0.09, z1]) geo.push(boxGeom(p.dlugosc, 0.08, 0.01, [0, yg + 0.09, zz], 0.002));
  merged(geo, M.paintDark, { parent: g });
  // bieżnia (stal surowa) pod rolkami
  box(p.dlugosc, 0.006, 0.05, M.steelRaw, { pos: [0, yr + 0.003, p.z - 0.02], r: 0.002, parent: g });
  return g;
}

// ---------- Przegroda ładunkowa ----------

export function buildPartition(node) {
  const g = part('przegroda_ladunkowa');
  const p = chainParam(node, 'przegroda', DEF_PART);
  const w = p.szerokosc - 0.06, H = p.wysokosc - 0.06;
  // rama z rur prostokątnych i blacha
  const fr = [];
  for (const s of [-1, 1]) fr.push(boxGeom(0.06, H, 0.06, [0, 0.03 + H / 2, s * (w / 2 - 0.03)], 0.005));
  for (const y of [0.06, 0.03 + H / 2, H]) fr.push(boxGeom(0.06, 0.06, w, [0, y, 0], 0.005));
  merged(fr, M.paintDark, { parent: g });
  box(0.004, H - 0.1, w - 0.1, M.aluminium, { pos: [0.032, 0.03 + H / 2, 0], parent: g });
  // rolki jezdne górne w prowadnicy dachowej
  for (const s of [-1, 1]) mesh(cylGeom(0.03, 0.04, { seg: 16 }), M.steelRaw, { pos: [0, H + 0.05, s * (w / 2 - 0.2)], parent: g });
  // rygle: górne i dolne, cofane dźwignią na początku przesuwu
  const bolts = new THREE.Group();
  g.add(bolts);
  for (const s of [-1, 1]) {
    mesh(cylGeom(0.014, 0.18, { seg: 10 }), M.steelMachined, { pos: [0, 0.03, s * (w / 2 - 0.12)], parent: bolts });
    mesh(cylGeom(0.014, 0.18, { seg: 10 }), M.steelMachined, { pos: [0, H + 0.01, s * (w / 2 - 0.12)], parent: bolts });
  }
  // dźwignia ryglowania (czerwona) w połowie wysokości
  const lev = new THREE.Group();
  lev.position.set(0.05, 0.03 + H / 2, 0);
  g.add(lev);
  rod([0, 0, 0], [0, -0.35, 0], 0.014, M.paintRed, { parent: lev });
  g.userData.onOpen = (t) => {
    const k = phase1(t);
    bolts.children.forEach((b, i) => { b.position.y = (i % 2 ? H + 0.01 - 0.05 * k : 0.03 + 0.05 * k); });
    lev.rotation.x = (Math.PI / 2) * k;
  };
  return g;
}

export const slidingWallBuilders = {
  sciana_przesuwna: buildSlidingWall,
  poszycie_sciany: buildWallSkin,
  wozki_jezdne_sciany: buildWallRollers,
  zamkniecie_sciany: buildWallLock,
  prowadnica_sciany: buildWallGuides,
  przegroda_ladunkowa: buildPartition,
};
