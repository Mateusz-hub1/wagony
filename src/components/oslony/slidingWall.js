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
//   wysokosc     – wysokość ściany [m] (bez profilu; z profilem – wysokość ostatniego punktu)
//   wybrzuszenie – wypukłość ściany na zewnątrz w połowie wysokości [m] (tylko ściana bez profilu)
//   profil       – górna część ściany zagięta do dachu: punkty [dz, y] wewnętrznej powierzchni
//                  (dz ≤ 0 do środka wagonu), np. [[0, 1.89], [-0.23, 2.315], [-0.525, 2.64]];
//                  od dołu do pierwszego punktu ściana jest pionowa
//   gleb_ramy    – głębokość ramy ściany do środka [m]
//   rolka_gora   – ściana z profilem: [dz, y] osi i spodu rolek górnych w układzie ściany (na dachu)
//   odsuniecie   – odsunięcie ściany na zewnątrz przed przesuwem [m] (ściany jednej strony różne,
//                  żeby przejeżdżały jedna po drugiej); w położeniu zamkniętym 0 – ściana mieści się
//                  w obrysie wagonu
//   przesuw      – przesuw wzdłuż ściany przy otwarciu (znak = kierunek w układzie lokalnym) [m]
//   zamek        – koniec ściany z zamknięciem: 1 (+x) albo −1
// „Otwórz”: najpierw obrót dźwigni zamknięcia i wyjście ściany z zamka na zewnątrz (t 0–0,2),
// potem przesuw po drugiej ścianie (t 0,2–1). Wózki jezdne i rolki górne zostają na prowadnicach
// (nie odsuwają się) – ścianę wysuwają łączniki między wózkiem a ścianą.
//
// Prowadnica – układ wagonu, strona +z (strona −z: obrót [0, Math.PI, 0]); param.prowadnice_scian:
//   dlugosc – długość szyny / prowadnicy [m], y_dol – spód ścian (zamkniętych) [m],
//   z – wewnętrzna powierzchnia zamkniętych ścian [m], zasieg – wysięg szyny poza ścianę [m],
//   y_gora – góra ścian bez profilu [m] (prowadnica górna nad ścianą),
//   gora_z, gora_y – oś i spód rolek górnych ściany z profilem [m] (prowadnica górna na dachu),
//   gora_wsporniki – wysokość dachu pod zewnętrzną krawędzią prowadnicy górnej [m]
//
// Przegroda – układ lokalny: początek na podłodze w osi wagonu, płaszczyzna przegrody x = 0;
// param.przegroda: { szerokosc – szerokość wnętrza [m], wysokosc – od podłogi do prowadnicy w dachu [m],
//   profil – zwężenie góry: punkty [pół szerokości, y nad podłogą] od góry pionowej części do szczytu,
//   z_rolek – odległość rolek górnych od osi [m] }.
//
// Prowadnica przegród – układ wagonu: dwie szyny ceowe pod dachem (po jednej na stronę osi, w odległości
// przegroda.z_rolek), w których jadą rolki górne przegród; param.prowadnica_przegrod:
//   dlugosc – długość szyn [m], y_podlogi – góra podłogi [m], y_dachu – spód dachu nad szynami [m],
//   wieszaki – [x pierwszego, odstęp] wieszaków do dachu [m]
// Wagon wstawia ją gniazdem z openMove: [przesuw, 0, 0]; onOpen cofa rygle na początku ruchu.
// Wszystkie wymiary profili, rolek i zamknięć – SZACUNKOWE (brak publicznych rysunków).
import { THREE, M, part, slot, mesh, box, boxGeom, cylGeom, merged, plateGeom, rod } from '../../lib/geom.js';

const SKIN_T = 0.004;   // grubość poszycia aluminiowego – SZACUNKOWE
const ROLL_H = 0.1;     // od szyny jezdnej do spodu ściany (miejsce na wózki) – SZACUNKOWE
const ROLL_R = 0.045;   // promień rolki dolnej – SZACUNKOWE
const SEAM = 0.3;       // rozstaw przetłoczeń pionowych – SZACUNKOWE
const ROLL_DZ = -0.02;  // oś rolek dolnych względem wewnętrznej powierzchni ściany – SZACUNKOWE

const DEF_WALL = { dlugosc: 11.1, wysokosc: 2.9, wybrzuszenie: 0.06, odsuniecie: 0.12, przesuw: -11.0, zamek: 1, gleb_ramy: 0.06 };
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

const smooth = (v) => { const c = Math.min(Math.max(v, 0), 1); return c * c * (3 - 2 * c); };
// Fazy otwierania: odryglowanie i wyjście z zamka, potem przesuw
const phase1 = (t) => smooth(t / 0.2);
const phase2 = (t) => smooth((t - 0.2) / 0.8);
const alongX = (u, v, w) => [w, v, u];

// ---------- Przekrój ściany ----------
// Linia wewnętrznej powierzchni ściany w płaszczyźnie (z, y), od dołu do góry: ściana bez profilu –
// pionowa z wybrzuszeniem, z profilem – pionowa do pierwszego punktu, dalej odcinki do dachu.
function wallPath(q) {
  if (q.profil?.length) return [[0, 0], ...q.profil];
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const y = (q.wysokosc * i) / 16;
    pts.push([q.wybrzuszenie * Math.sin((Math.PI * y) / q.wysokosc), y]);
  }
  return pts;
}
const wallTop = (q) => wallPath(q).at(-1);
const vertH = (q) => (q.profil?.length ? q.profil[0][1] : q.wysokosc); // wysokość części pionowej
// Normalna na zewnątrz w wierzchołku i (średnia sąsiednich odcinków)
function normalAt(pts, i) {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1;
  return [dy / l, -dz / l];
}
// Odcinek linii od długości s0 do s1 (po łuku), z punktami pośrednimi linii
function trimPath(pts, s0, s1) {
  const out = [];
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (s) => { const k = (s - acc) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    if (s0 >= acc && s0 <= acc + l) out.push(at(s0));
    if (acc + l > s0 && acc + l < s1) out.push(b);
    if (s1 >= acc && s1 <= acc + l) { out.push(at(s1)); break; }
    acc += l;
  }
  return out;
}
const pathLen = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
// Pas między przesunięciami d0 i d1 wzdłuż normalnej (d > 0 na zewnątrz) – obrys do plateGeom
function band(pts, d0, d1) {
  const a = [], b = [];
  pts.forEach((p, i) => {
    const [nz, ny] = normalAt(pts, i);
    a.push([p[0] + nz * d0, p[1] + ny * d0]);
    b.push([p[0] + nz * d1, p[1] + ny * d1]);
  });
  return [...a, ...b.reverse()];
}

// ---------- Zespół ściany ----------

export function buildSlidingWall(node) {
  const g = part('sciana_przesuwna');
  const q = W(node);
  for (const ch of node.children) {
    const e = ch.typ === 'zamkniecie_sciany' ? [0, 0, 0.35] : ch.typ === 'wozki_jezdne_sciany' ? [0, -0.4, 0.15] : [0, 0, 0.25];
    slot(g, ch.id, { explode: e });
  }
  // ruch całej ściany: wyjście z zamka na zewnątrz, potem przesuw (w układzie gniazda, dodawany do położenia)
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
  const q = W(node), L = q.dlugosc, A = M.aluminium, FD = q.gleb_ramy;
  const pts = wallPath(q), S = pathLen(pts);
  // blacha zewnętrzna
  mesh(plateGeom(band(pts, 0, SKIN_T), -L / 2 + 0.03, L / 2 - 0.03, alongX), A, { parent: g });
  // przetłoczenia na zewnątrz (od dołu do góry ściany)
  const seamPath = trimPath(pts, 0.12, S - 0.1);
  const seams = [];
  for (let x = -L / 2 + SEAM; x < L / 2 - SEAM / 2; x += SEAM) seams.push(plateGeom(band(seamPath, SKIN_T, SKIN_T + 0.01), x - 0.012, x + 0.012, alongX));
  merged(seams, A, { parent: g });
  // rama: profile poprzeczne (do środka) co ok. 1,1 m, pas górny i dolny, słupki końcowe
  const fr = [];
  const n = Math.max(2, Math.round(L / 1.1));
  const ribPath = trimPath(pts, 0.08, S - 0.08);
  for (let i = 1; i < n; i++) {
    const x = -L / 2 + (i * L) / n;
    fr.push(plateGeom(band(ribPath, -FD, 0), x - 0.025, x + 0.025, alongX));
  }
  fr.push(boxGeom(L, 0.08, FD + 0.02, [0, 0.04, -FD / 2 + 0.01], 0.004));                          // pas dolny
  fr.push(plateGeom(band(trimPath(pts, S - 0.08, S), -FD - 0.02, 0), -L / 2, L / 2, alongX));     // pas górny
  for (const s of [-1, 1]) fr.push(plateGeom(band(pts, -FD, SKIN_T + 0.012), s * (L / 2 - 0.03) - 0.03, s * (L / 2 - 0.03) + 0.03, alongX)); // słupki końcowe
  merged(fr, A, { parent: g });
  // uszczelki gumowe na krawędziach końcowych i u dołu
  const seal = [];
  for (const s of [-1, 1]) seal.push(plateGeom(band(trimPath(pts, 0.02, S - 0.02), -0.03, -0.006), s * (L / 2 + 0.004) - 0.006, s * (L / 2 + 0.004) + 0.006, alongX));
  seal.push(boxGeom(L - 0.08, 0.012, 0.024, [0, -0.004, -0.018]));
  merged(seal, M.rubber, { parent: g });
  return g;
}

// ---------- Wózki jezdne (rolki dolne) i rolki prowadzące górne ----------
// Wózki i rolki zostają na prowadnicach; przy otwieraniu wydłużają się łączniki do ściany
// (część ma własny onOpen: cofa odsunięcie ściany i rozciąga łączniki).
export function buildWallRollers(node) {
  const g = part('wozki_jezdne_sciany');
  const q = W(node), L = q.dlugosc;
  const yR = -ROLL_H + ROLL_R, zR = ROLL_DZ;
  const steel = [], rollers = [];
  const links = []; // łączniki: [mesh, z początku (przy wózku), z końca przy ścianie zamkniętej]
  const wallSide = []; // wsporniki przy ścianie – jadą razem ze ścianą
  const top = wallTop(q), prof = !!q.profil?.length;
  for (const s of [-1, 1]) {
    const x = s * (L / 2 - 0.45);
    // wózek: jarzmo z dwiema rolkami na szynie (krótkie – mijają się z wózkami sąsiedniej ściany)
    steel.push(boxGeom(0.2, ROLL_H - 0.03, 0.012, [x, -ROLL_H / 2 - 0.006, zR + 0.028], 0.003));
    for (const dx of [-0.055, 0.055]) {
      rollers.push(cylGeom(ROLL_R, 0.03, { axis: 'z', seg: 20 }).translate(x + dx, yR, zR));
      steel.push(cylGeom(0.012, 0.05, { axis: 'z', seg: 10 }).translate(x + dx, yR, zR + 0.012));
    }
    // łącznik dolny: płaskownik od jarzma do pasa dolnego ściany
    links.push([box(0.16, 0.012, 1, M.paintDark, { pos: [x, -0.008, 0], parent: g }), zR + 0.034, -0.03]);
    if (prof) {
      // rolka górna (oś pionowa) w prowadnicy na dachu; ściana łączy się z nią wspornikiem:
      // od górnej krawędzi ściany na zewnątrz, w górę ponad okap i do środka nad dachem
      const [tz, ty] = top, [rz, ry] = q.rolka_gora;
      rollers.push(cylGeom(0.03, 0.04, { seg: 18 }).translate(x, ry + 0.02, rz));
      steel.push(cylGeom(0.01, 0.07, { seg: 8 }).translate(x, ry + 0.065, rz));
      const yb = ry + 0.1, zb = tz + 0.058;  // ramię nad dachem, pion wspornika za okapem
      wallSide.push(boxGeom(0.06, 0.015, zb + 0.008 - (tz - 0.02), [x, ty - 0.0075, (zb + 0.008 + tz - 0.02) / 2]));
      wallSide.push(boxGeom(0.06, yb + 0.01 - (ty - 0.015), 0.015, [x, (yb + 0.01 + ty - 0.015) / 2, zb]));
      links.push([box(0.06, 0.02, 1, M.paintDark, { pos: [x, yb, 0], parent: g }), rz - 0.01, zb]);
    } else {
      // rolka prowadząca górna (oś pionowa) na wsporniku nad pasem górnym
      steel.push(boxGeom(0.12, 0.05, 0.05, [x, q.wysokosc + 0.025, -0.03], 0.004));
      rollers.push(cylGeom(0.035, 0.05, { seg: 18 }).translate(x, q.wysokosc + 0.075, -0.03));
    }
  }
  const stat = new THREE.Group(); // wózki i rolki – nieruchome względem prowadnic
  g.add(stat);
  merged(steel, M.paintDark, { parent: stat });
  merged(rollers, M.steelRaw, { parent: stat });
  const ws = new THREE.Group(); // wsporniki przymocowane do ściany
  g.add(ws);
  if (wallSide.length) merged(wallSide, M.paintDark, { parent: ws });
  const setLinks = (d) => {
    for (const [m, z0, z1] of links) { const l = Math.max(0.01, z1 + d - z0); m.scale.z = l; m.position.z = z0 + l / 2; }
  };
  setLinks(0);
  g.userData.onOpen = (t) => {
    const d = q.odsuniecie * phase1(t);
    g.position.z -= d; // ściana odsunięta o d – wózki zostają na szynie
    ws.position.z = d;
    setLinks(d);
  };
  return g;
}

// ---------- Zamknięcie ściany ----------
// Drążek ryglujący wzdłuż słupka końcowego (część pionowa ściany), zaczepy u góry i u dołu,
// dźwignia z rękojeścią; przy otwieraniu drążek obraca się (dźwignia odchyla się od ściany),
// potem jedzie ze ścianą.
export function buildWallLock(node) {
  const g = part('zamkniecie_sciany');
  const q = W(node), L = q.dlugosc, H = vertH(q);
  const bz = (y) => (q.profil?.length ? 0 : q.wybrzuszenie * Math.sin((Math.PI * y) / q.wysokosc));
  // drążek tuż nad poszyciem (płaskie zamknięcie, SZACUNKOWE)
  const x = q.zamek * (L / 2 - 0.12), zr = (q.profil?.length ? 0 : q.wybrzuszenie) + SKIN_T + 0.011;
  const h = new THREE.Group();
  h.position.set(x, 0, zr);
  g.add(h);
  mesh(cylGeom(0.009, H + 0.04, { seg: 12 }), M.steelRaw, { pos: [0, H / 2, 0], parent: h });
  for (const y of [-0.01, H + 0.01]) box(0.05, 0.025, 0.018, M.steelRaw, { pos: [0, y, 0], r: 0.004, parent: h }); // zaczepy
  // dźwignia (czerwona rękojeść) – w położeniu zamkniętym leży płasko na ścianie
  box(0.04, 0.05, 0.018, M.paintDark, { pos: [0, 1.0, 0], r: 0.006, parent: h });
  rod([0, 1.0, 0], [-q.zamek * 0.42, 1.0, 0.002], 0.009, M.paintRed, { parent: h });
  // prowadniki drążka (nieruchome względem ściany): od poszycia do drążka
  const guides = [];
  for (const y of [0.25, H / 2 + 0.3, H - 0.25]) guides.push(boxGeom(0.05, 0.03, zr - bz(y) + 0.004, [x, y, (zr + bz(y)) / 2], 0.003));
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
  if (p.gora_z !== undefined) {
    // prowadnica górna na dachu (ściana z profilem): ceownik otwarty w górę, w nim rolki górne;
    // spód ceownika na wysokości gora_y, wsporniki do dachu (gora_wsporniki: wysokość dachu pod
    // zewnętrzną krawędzią ceownika)
    const zc = p.gora_z, yc = p.gora_y;
    geo.push(boxGeom(p.dlugosc, 0.01, 0.1, [0, yc - 0.005, zc], 0.002));
    for (const dz of [-0.045, 0.045]) geo.push(boxGeom(p.dlugosc, 0.05, 0.008, [0, yc + 0.025, zc + dz], 0.002));
    if (p.gora_wsporniki !== undefined) {
      const h = yc - 0.01 - p.gora_wsporniki;
      for (let x = -p.dlugosc / 2 + 0.3; x <= p.dlugosc / 2 - 0.29; x += 1.2) geo.push(boxGeom(0.04, h, 0.008, [x, p.gora_wsporniki + h / 2, zc + 0.045]));
    }
  } else {
    // prowadnica górna: ceownik nad ścianami (rolki prowadzące jadą w środku)
    const yg = p.y_gora;
    geo.push(boxGeom(p.dlugosc, 0.012, z1 - z0, [0, yg + 0.13, (z0 + z1) / 2], 0.003));
    for (const zz of [p.z - 0.09, z1]) geo.push(boxGeom(p.dlugosc, 0.08, 0.01, [0, yg + 0.09, zz], 0.002));
  }
  merged(geo, M.paintDark, { parent: g });
  // bieżnia (stal surowa) pod rolkami
  box(p.dlugosc, 0.006, 0.05, M.steelRaw, { pos: [0, yr + 0.003, p.z + ROLL_DZ], r: 0.002, parent: g });
  return g;
}

// ---------- Przegroda ładunkowa ----------

export function buildPartition(node) {
  const g = part('przegroda_ladunkowa');
  const p = chainParam(node, 'przegroda', DEF_PART);
  const w = p.szerokosc - 0.06, H = p.wysokosc - 0.06;
  // obrys przegrody (z, y): prostokąt albo z górą zwężoną wg profilu (pół szerokości, y nad podłogą)
  const prof = p.profil?.length ? p.profil : [[w / 2, H + 0.03]];
  const side = [[w / 2, 0.03], ...prof.map(([hz, y]) => [Math.min(hz, w / 2), y])];
  const yTop = side.at(-1)[1], zTop = side.at(-1)[0];
  // rama z rur prostokątnych: obwód (odcinki obrysu) i rygiel w połowie wysokości
  const fr = [];
  const seg = (a, b) => {
    const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy);
    const geo = boxGeom(0.06, l, 0.06);
    geo.rotateX(Math.atan2(dz, dy));
    geo.translate(0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2);
    return geo;
  };
  const inset = side.map(([z, y]) => [z - 0.03, Math.min(y, yTop - 0.03)]);
  for (const s of [1, -1]) for (let i = 0; i < inset.length - 1; i++) fr.push(seg([s * inset[i][0], inset[i][1]], [s * inset[i + 1][0], inset[i + 1][1]]));
  for (const y of [0.06, 0.03 + H / 2]) fr.push(boxGeom(0.06, 0.06, w, [0, y, 0], 0.005));
  fr.push(boxGeom(0.06, 0.06, 2 * zTop - 0.06, [0, yTop - 0.03, 0], 0.005));
  merged(fr, M.paintDark, { parent: g });
  // blacha (obrys pomniejszony o 5 cm)
  const sh = side.map(([z, y]) => [z - 0.05, Math.min(Math.max(y, 0.08), yTop - 0.05)]);
  const sheet = [...sh, ...sh.slice().reverse().map(([z, y]) => [-z, y])];
  mesh(plateGeom(sheet, 0.03, 0.034, (u, v, x) => [x, v, u]), M.aluminium, { parent: g });
  // rolki jezdne górne w prowadnicy dachowej
  const zr = p.z_rolek ?? w / 2 - 0.2;
  for (const s of [-1, 1]) mesh(cylGeom(0.03, 0.04, { seg: 16 }), M.steelRaw, { pos: [0, yTop + 0.02, s * zr], parent: g });
  // rygle: górne i dolne, cofane dźwignią na początku przesuwu
  const bolts = new THREE.Group();
  g.add(bolts);
  const zb = Math.min(w / 2 - 0.12, zTop - 0.12);
  for (const s of [-1, 1]) {
    mesh(cylGeom(0.014, 0.18, { seg: 10 }), M.steelMachined, { pos: [0, 0.03, s * (w / 2 - 0.12)], parent: bolts });
    mesh(cylGeom(0.014, 0.18, { seg: 10 }), M.steelMachined, { pos: [0, yTop - 0.02, s * zb], parent: bolts });
  }
  // dźwignia ryglowania (czerwona) w połowie wysokości
  const lev = new THREE.Group();
  lev.position.set(0.05, 0.03 + H / 2, 0);
  g.add(lev);
  rod([0, 0, 0], [0, -0.35, 0], 0.014, M.paintRed, { parent: lev });
  g.userData.onOpen = (t) => {
    const k = phase1(t);
    bolts.children.forEach((b, i) => { b.position.y = (i % 2 ? yTop - 0.02 - 0.05 * k : 0.03 + 0.05 * k); });
    lev.rotation.x = (Math.PI / 2) * k;
  };
  return g;
}

// ---------- Prowadnica przegród ----------

export function buildPartitionRail(node) {
  const g = part('prowadnica_przegrod');
  const pp = chainParam(node, 'przegroda', DEF_PART);
  const p = chainParam(node, 'prowadnica_przegrod', { dlugosc: 21.9, y_podlogi: 1.2, y_dachu: 4.2, wieszaki: [-9.55, 1.3] });
  const zr = pp.z_rolek ?? (pp.szerokosc - 0.06) / 2 - 0.2;
  const yTop = pp.profil?.length ? pp.profil.at(-1)[1] : pp.wysokosc - 0.03;
  const y = p.y_podlogi + yTop + 0.02; // oś rolek górnych przegród
  const [x0, dx] = p.wieszaki;
  const parts = [];
  for (const s of [1, -1]) {
    parts.push(boxGeom(p.dlugosc, 0.012, 0.12, [0, y + 0.066, s * zr], 0.002));                                   // półka górna
    for (const dz of [-0.05, 0.05]) parts.push(boxGeom(p.dlugosc, 0.07, 0.008, [0, y + 0.025, s * (zr + dz)], 0.002)); // ścianki
    for (let x = x0; x < p.dlugosc / 2; x += dx) parts.push(boxGeom(0.03, p.y_dachu - (y + 0.072), 0.03, [x, (p.y_dachu + y + 0.072) / 2, s * zr], 0.003)); // wieszaki
  }
  merged(parts, M.paintDark, { parent: g });
  return g;
}

export const slidingWallBuilders = {
  prowadnica_przegrod: buildPartitionRail,
  sciana_przesuwna: buildSlidingWall,
  poszycie_sciany: buildWallSkin,
  wozki_jezdne_sciany: buildWallRollers,
  zamkniecie_sciany: buildWallLock,
  prowadnica_sciany: buildWallGuides,
  przegroda_ladunkowa: buildPartition,
};
