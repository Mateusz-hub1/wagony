// Podwozie wagonu dwuosiowego (bez wózków): dwa zespoły osi, każdy z zestawem kołowym (moduł Y25,
// maźnice w wariancie „widły”), dwoma resorami piórowymi w zawieszeniu dwuogniwowym UIC,
// dwoma widłami maźnicowymi i belką hamulcową z klockami.
// Klucz = "typ" części w data/components/podwozie_dwuosiowe.json.
//
// Układ zespołu osi: początek nad środkiem osi na wysokości główki szyny, −x = strona środka wagonu
// (zespół osi 2 jest obrócony o 180°). Wymiary i położenia – SZACUNKOWE (z rysunków poglądowych
// wagonów dwuosiowych UIC), parametry w config.js.
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rod, rodGeom, beamGeom, cylGeom, inheritedParam } from '../../lib/geom.js';
import { pcfg, R, SEAT_Y, SPRING_Z, LEG_Z, BEAM_OFF, LEVER_X, LEVER_TOP_Y, springGeo, linkGeo } from './config.js';
import { GUIDE } from '../y25/axlebox.js';
import { BACK_TO_BACK } from '../y25/wheelset.js';


// ======================= ZŁOŻENIA =======================

export function buildRunningGear(node) {
  const g = part('podwozie_dwuosiowe');
  const a = pcfg(node).rozstaw_osi / 2;
  slot(g, 'os_1', { pos: [a, 0, 0], explode: [0.9, 0, 0] });
  slot(g, 'os_2', { pos: [-a, 0, 0], rot: [0, Math.PI, 0], explode: [-0.9, 0, 0] });
  // wariant "podwozie_z_oslonami" (szablon w JSON) – osłony przeciwiskrowe nad kołami
  if (node?.children?.some((c) => c.id === 'oslony_przeciwiskrowe')) slot(g, 'oslony_przeciwiskrowe', { explode: [0, 0.5, 0] });
  return g;
}

// Osłony przeciwiskrowe: blachy nad hamowanymi kołami, pod podłogą palną (drewnianą) albo w wagonie
// bez podłogi (kontenery) – GCU Zał. 10 pkt 4.6. Układ wagonu. param.y_podlogi – spód podłogi /
// góra ostoi [m] (dziedziczony, domyślnie 1,2). Wymiary i mocowanie – SZACUNKOWE.
export function buildSparkGuards(node) {
  const g = part('oslony_przeciwiskrowe');
  const c = pcfg(node), a = c.rozstaw_osi / 2;
  const top = inheritedParam(node).y_podlogi ?? 1.2;
  const y = Math.max(R * 2 + 0.06, top - 0.2);          // blacha nad wierzchołkiem obrzeża koła
  const plates = [], straps = [];
  for (const sa of [1, -1]) for (const sz of [1, -1]) {
    const x0 = sa * a - sa * 0.4, x1 = sa * a + sa * 0.5, z = sz * 0.74;
    const xc = (x0 + x1) / 2, len = Math.abs(x1 - x0);
    plates.push(boxGeom(len, 0.004, 0.19, [xc, y, z], 0.0015));
    for (const ze of [-0.093, 0.093]) plates.push(boxGeom(len, 0.03, 0.004, [xc, y - 0.013, z + ze], 0.0015)); // zagięcia
    for (const xe of [x0, x1]) straps.push(boxGeom(0.03, top - y, 0.006, [xe - sa * Math.sign(x1 - x0) * 0.02, (y + top) / 2, z]));
  }
  merged(plates, M.paintDark, { parent: g });
  merged(straps, M.paintDark, { parent: g });
  return g;
}

// Zespół osi: zestaw kołowy + resory + widły + belka hamulcowa
export function buildAxleUnit() {
  const g = part('uklad_biegowy');
  slot(g, 'zestaw', { pos: [0, R, 0], explode: [0, -0.45, 0] });
  slot(g, 'resor_1', { pos: [0, SEAT_Y, SPRING_Z], explode: [0, 0.4, 0.45] });
  slot(g, 'resor_2', { pos: [0, SEAT_Y, -SPRING_Z], rot: [0, Math.PI, 0], explode: [0, 0.4, -0.45] });
  slot(g, 'widly_1', { pos: [0, R, LEG_Z], explode: [0, 0.3, 0.75] });
  slot(g, 'widly_2', { pos: [0, R, -LEG_Z], rot: [0, Math.PI, 0], explode: [0, 0.3, -0.75] });
  slot(g, 'hamulec_osi', { pos: [-BEAM_OFF, R, 0], explode: [-0.45, -0.2, 0] });
  return g;
}

// ======================= RESOR PIÓROWY =======================
// Układ resoru: początek na górze gniazda obejmy w maźnicy (oś resoru wzdłuż x).

export function buildLeafSpring() {
  const g = part('resor_piorowy');
  slot(g, 'piora', {});
  slot(g, 'obejma', { explode: [0, -0.12, 0.3] });
  slot(g, 'uchwyty', { explode: [0, 0.12, 0.25] });
  slot(g, 'zawieszenie_1', { explode: [0.35, 0.1, 0] });
  slot(g, 'zawieszenie_2', { rot: [0, Math.PI, 0], explode: [-0.35, 0.1, 0] });
  return g;
}

// Pióra: pakiet piór o malejącej długości, pióro główne (najdłuższe) na górze.
export function buildSpringLeaves(node) {
  const g = part('piora');
  const r = pcfg(node).resor;
  const s = springGeo(r);
  const geoms = s.lens.map((len, k) => {
    const geo = new THREE.BoxGeometry(len, r.grubosc * 0.96, r.szerokosc - k * 0.0005, 48, 1, 1);
    geo.translate(0, s.y0 + (k + 0.5) * r.grubosc, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + s.camber(p.getX(i)));
    geo.computeVertexNormals();
    return geo;
  });
  merged(geoms, M.steelRaw, { parent: g });
  return g;
}

// Obejma: stalowa tuleja ściskająca pióra w środku; od spodu czop osadzony w gnieździe maźnicy.
export function buildSpringBuckle(node) {
  const g = part('obejma');
  const r = pcfg(node).resor;
  const s = springGeo(r);
  const hw = r.szerokosc / 2, L = 0.16, top = s.top + 0.002;
  merged([
    boxGeom(L, 0.012, r.szerokosc + 0.028, [0, 0.02, 0], 0.003),              // dno
    boxGeom(L, 0.014, r.szerokosc + 0.028, [0, top + 0.007, 0], 0.003),       // wierzch
    boxGeom(L, top - 0.014, 0.012, [0, (top + 0.014) / 2, hw + 0.008], 0.003),  // boki
    boxGeom(L, top - 0.014, 0.012, [0, (top + 0.014) / 2, -hw - 0.008], 0.003),
  ], M.paintDark, { parent: g });
  // czop obejmy (w pierścieniu gniazda maźnicy)
  mesh(cylGeom(0.03, 0.016, { seg: 32 }), M.paintDarkRound, { pos: [0, 0.008, 0], parent: g });
  // klin zabezpieczający (na wierzchu)
  box(0.05, 0.012, r.szerokosc * 0.7, M.steelRaw, { pos: [0, top + 0.02, 0], r: 0.003, parent: g });
  return g;
}

// Uchwyty (spinki) piór: opaski utrzymujące pióra w jednej linii, po jednej z każdej strony obejmy.
export function buildSpringClips(node) {
  const g = part('uchwyty');
  const r = pcfg(node).resor;
  const s = springGeo(r);
  const j = Math.max(1, r.piora - 3);                     // najniższe pióro objęte opaską
  const xc = (s.lens[j - 1] / 2 + s.lens[j] / 2) / 2;     // między końcami piór j−1 i j
  const hw = r.szerokosc / 2, geoms = [], bolts = [];
  for (const sx of [1, -1]) {
    const x = sx * xc, c = s.camber(xc);
    const yb = s.y0 + j * r.grubosc + c, yt = s.top + c;
    geoms.push(boxGeom(0.03, 0.006, r.szerokosc + 0.024, [x, yb - 0.004, 0], 0.002));
    for (const z of [hw + 0.007, -hw - 0.007]) geoms.push(boxGeom(0.03, yt - yb + 0.03, 0.006, [x, (yb + yt) / 2 + 0.008, z], 0.002));
    bolts.push(rodGeom([x, yt + 0.012, -hw - 0.014], [x, yt + 0.012, hw + 0.014], 0.006, 10));
    bolts.push(rodGeom([x, yt + 0.012, -hw * 0.6], [x, yt + 0.012, hw * 0.6], 0.011, 12)); // tulejka dystansowa
  }
  merged(geoms, M.paintDark, { parent: g });
  merged(bolts, M.steelRaw, { parent: g });
  return g;
}

// ======================= ZAWIESZENIE DWUOGNIWOWE UIC =======================
// Jeden koniec resoru (+x): wspornik (wieszak) przy ostojnicy, sworzeń, dwa ogniwa w szeregu
// (dolne na sworzniu, górne obejmuje koniec pióra głównego przez kamień).
// Ogniwa są rozciągane: koniec resoru jest powyżej sworznia wspornika.

export function buildDoubleLink() {
  const g = part('zawieszenie_dwuogniwowe');
  slot(g, 'wieszak', { explode: [0.12, 0.3, 0] });
  slot(g, 'ogniwa', { explode: [0.25, -0.05, 0] });
  slot(g, 'sworzen', { explode: [0.05, 0, 0.3] });
  return g;
}

// Wspornik resoru (wieszak): dwa policzki ze sworzniem, ścianka tylna i płyta pod ostojnicą
export function buildSpringBracket(node) {
  const g = part('wieszak');
  const c = pcfg(node), L = linkGeo(c.resor);
  const yTop = c.y_ostojnicy - SEAT_Y;          // spód ostojnicy w układzie resoru
  const [z0, z1] = L.cheekZ, x = L.xc;
  const geoms = [];
  for (const s of [1, -1]) {
    geoms.push(boxGeom(0.13, yTop - L.pinY + 0.05, z1 - z0, [x, (yTop + L.pinY - 0.05) / 2, s * (z0 + z1) / 2], 0.004));
  }
  geoms.push(boxGeom(0.015, yTop - L.pinY - 0.05, 2 * z1, [x + 0.072, (yTop + L.pinY + 0.05) / 2, 0], 0.003)); // ścianka tylna
  geoms.push(boxGeom(0.2, 0.016, 2 * z1 + 0.04, [x + 0.01, yTop - 0.008, 0], 0.004));                        // płyta mocowania
  merged(geoms, M.paintDark, { parent: g });
  // piasty sworznia na policzkach (od zewnątrz)
  for (const s of [1, -1]) mesh(cylGeom(0.038, 0.01, { axis: 'z', seg: 24 }), M.paintDarkRound, { pos: [x, L.pinY, s * (z1 + 0.005)], parent: g });
  // śruby mocowania do ostojnicy (łby pod płytą)
  const heads = [];
  for (const dx of [-0.07, 0.08]) for (const s of [1, -1]) heads.push(cylGeom(0.016, 0.012, { seg: 6 }).translate(x + dx, yTop - 0.022, s * (z1 + 0.008)));
  merged(heads, M.bolt, { parent: g });
  return g;
}

// Ogniwa: górne (w płaszczyźnie poprzecznej, obejmuje koniec pióra i kamień)
// i dolne (w płaszczyźnie podłużnej, wisi na sworzniu wspornika); kamień na końcu pióra głównego.
export function buildLinks(node) {
  const g = part('ogniwa');
  const r = pcfg(node).resor, L = linkGeo(r), b = L.bar, x = L.xc;
  const loop = (pts) => {
    const out = [];
    for (let i = 0; i < 4; i++) out.push(rodGeom(pts[i], pts[(i + 1) % 4], b, 10));
    for (const p of pts) out.push(new THREE.SphereGeometry(b, 10, 8).translate(...p));
    return out;
  };
  const zu = L.upHalfZ + b, xl = 0.026 + b;
  merged([
    ...loop([[x, L.upTop, -zu], [x, L.upTop, zu], [x, L.upBot, zu], [x, L.upBot, -zu]]),   // ogniwo górne
    ...loop([[x - xl, L.loTop, 0], [x + xl, L.loTop, 0], [x + xl, L.loBot, 0], [x - xl, L.loBot, 0]]), // ogniwo dolne
  ], M.steelRaw, { parent: g });
  // kamień (wkładka) między piórem głównym a ogniwem górnym
  box(0.06, L.stoneTop - springGeo(r).endTop - 0.001, r.szerokosc - 0.01, M.steelMachined,
    { pos: [x, (L.stoneTop + springGeo(r).endTop + 0.001) / 2, 0], r: 0.004, parent: g });
  return g;
}

// Sworzeń wspornika z podkładkami i zawleczką
export function buildLinkPin(node) {
  const g = part('sworzen');
  const r = pcfg(node).resor, L = linkGeo(r), z1 = L.cheekZ[1];
  cylinder(0.02, 2 * z1 + 0.05, M.steelMachined, { axis: 'z', pos: [L.xc, L.pinY, 0], seg: 20, parent: g });
  mesh(cylGeom(0.03, 0.012, { axis: 'z', seg: 20 }), M.steelRaw, { pos: [L.xc, L.pinY, z1 + 0.016], parent: g });   // łeb
  mesh(cylGeom(0.028, 0.006, { axis: 'z', seg: 20 }), M.steelRaw, { pos: [L.xc, L.pinY, -z1 - 0.013], parent: g }); // podkładka
  rod([L.xc, L.pinY + 0.026, -z1 - 0.022], [L.xc, L.pinY - 0.026, -z1 - 0.022], 0.003, M.steelRaw, { seg: 6, parent: g }); // zawleczka
  return g;
}

// ======================= WIDŁY MAŹNICOWE =======================
// Układ wideł: początek na wysokości osi, w płaszczyźnie ramion; +z na zewnątrz wagonu.
// Ramiona po obu stronach maźnicy, u góry płyta mocowana pod ostojnicą, u dołu rozpórka.

const LEG = { x0: GUIDE.face + 0.011, x1: 0.26, bottom: -0.2, linerT: 0.008 };

export function buildAxleGuard(node) {
  const g = part('widly_maznicowe');
  const c = pcfg(node);
  const yT = c.y_ostojnicy - R, t = GUIDE.legT;
  slot(g, 'prowadnice', { explode: [0, 0, 0.25] });
  slot(g, 'rozporka', { explode: [0, -0.25, 0] });
  const P = M.paintDark, geoms = [];
  for (const s of [1, -1]) {
    const xr = [s * LEG.x0, s * LEG.x1].sort((a, b) => a - b);
    geoms.push(boxGeom(xr[1] - xr[0], yT - LEG.bottom, t, [(xr[0] + xr[1]) / 2, (yT + LEG.bottom) / 2, 0], 0.004));  // ramię
    // półka ramienia (od strony koła – po stronie resoru nie ma miejsca)
    geoms.push(boxGeom(0.016, yT - LEG.bottom - 0.02, 0.06, [s * (LEG.x1 - 0.008), (yT + LEG.bottom) / 2 - 0.01, -t / 2 - 0.03], 0.003));
    // skośny łącznik ramienia z płytą (kształt „W”)
    geoms.push(beamGeom([s * (LEG.x1 - 0.02), yT - 0.24, 0], [s * 0.43, yT - 0.012, 0], 0.07, t));
  }
  geoms.push(boxGeom(0.9, 0.014, 0.08, [0, yT - 0.007, -0.031], 0.003)); // płyta mocowania pod ostojnicą
  merged(geoms, P, { parent: g });
  // nity mocowania ramion (łby od strony resoru)
  const heads = [];
  for (const s of [1, -1]) for (const y of [yT - 0.06, yT - 0.14]) heads.push(new THREE.SphereGeometry(0.011, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(s * (LEG.x1 - 0.035), y, t / 2));
  merged(heads, M.bolt, { parent: g });
  return g;
}

// Prowadnice (nakładki ślizgowe) na wewnętrznych powierzchniach ramion – maźnica przesuwa się po nich
export function buildGuardLiners() {
  const g = part('prowadnice');
  const geoms = [];
  for (const s of [1, -1]) geoms.push(boxGeom(LEG.linerT, 0.3, GUIDE.legT, [s * (LEG.x0 - LEG.linerT / 2), 0, 0], 0.002));
  merged(geoms, M.steelMachined, { parent: g });
  return g;
}

// Rozpórka wideł: płaskownik pod maźnicą łączący dolne końce ramion
export function buildGuardTie() {
  const g = part('rozporka');
  const y = LEG.bottom - 0.012;
  box(2 * LEG.x1 + 0.04, 0.022, 0.06, M.paintDark, { pos: [0, y, 0], r: 0.004, parent: g });
  const heads = [];
  for (const s of [1, -1]) heads.push(cylGeom(0.017, 0.012, { seg: 6 }).translate(s * (LEG.x1 - 0.04), y - 0.017, 0));
  merged(heads, M.bolt, { parent: g });
  return g;
}

// ======================= HAMULEC OSI =======================
// Belka hamulcowa z dwoma klockami (od strony środka wagonu), zawieszona na wieszakach pod ostojnicą,
// dźwignia belki (tu dochodzi cięgło hamulca wagonu – src/components/hamulec, wariant dwuosiowy)
// i strzemiona zabezpieczające. Klocki i wstawki – te same części co w wózku Y25.
// Układ: początek w osi belki na wysokości osi zestawu, +x w stronę zestawu.

const TREAD_Z = BACK_TO_BACK / 2 + 0.07;

export function buildAxleBrake(node) {
  const g = part('belka_hamulcowa_dwuosiowa');
  const c = pcfg(node);
  const yT = c.y_ostojnicy - R;
  slot(g, 'klocek_1', { pos: [BEAM_OFF, 0, TREAD_Z], explode: [0, 0, 0.3] });
  slot(g, 'klocek_2', { pos: [BEAM_OFF, 0, -TREAD_Z], explode: [0, 0, -0.3] });
  const S = M.steelRaw;
  // rura ściskana, cięgno kratownicy, rozpórka
  cylinder(0.03, 1.4, S, { axis: 'z', parent: g });
  merged([
    rodGeom([0, 0, 0.66], [-0.13, 0, 0], 0.016, 10),
    rodGeom([0, 0, -0.66], [-0.13, 0, 0], 0.016, 10),
    boxGeom(0.13, 0.06, 0.05, [-0.065, 0, 0]),
  ], S, { parent: g });
  const hang = [];
  for (const s of [1, -1]) {
    box(0.07, 0.09, 0.06, S, { pos: [0.02, 0, s * 0.70], r: 0.008, parent: g });   // głowica
    // wieszak belki do wspornika pod ostojnicą
    hang.push(rodGeom([0.0, 0.04, s * 0.70], [0.0, yT - 0.035, s * 0.80], 0.013, 10));
  }
  merged(hang, S, { parent: g });
  // wsporniki wieszaków (pod ostojnicą, od wieszaka w stronę ostojnicy – SZACUNKOWE)
  const br = [];
  for (const s of [1, -1]) {
    br.push(boxGeom(0.08, 0.035, 0.1, [0, yT - 0.0175, s * 0.81], 0.004));
    br.push(boxGeom(0.04, 0.03, 0.06, [0, yT - 0.05, s * 0.80], 0.004));
  }
  merged(br, M.paintDark, { parent: g });
  // dźwignia belki (dwa płaskowniki) ze sworzniami
  const top = LEVER_TOP_Y - R;
  for (const z of [0.022, -0.022]) box(0.05, top + 0.06, 0.012, S, { pos: [LEVER_X, (top - 0.06) / 2, z], r: 0.004, parent: g });
  for (const y of [0, top - 0.02]) cylinder(0.011, 0.07, M.steelMachined, { axis: 'z', pos: [LEVER_X, y, 0], parent: g });
  // strzemiona zabezpieczające (pod rurą belki)
  const st = [];
  for (const s of [1, -1]) {
    const z = s * 0.5;
    st.push(boxGeom(0.16, 0.012, 0.04, [0, -0.06, z], 0.003));
    for (const x of [0.074, -0.074]) st.push(boxGeom(0.012, yT + 0.06, 0.04, [x, yT / 2 - 0.03, z], 0.003));
    st.push(boxGeom(0.18, 0.012, 0.06, [0, yT - 0.006, z], 0.003));
  }
  merged(st, M.paintDark, { parent: g });
  return g;
}

export { BEAM_OFF } from './config.js';

export const runningGearBuilders = {
  podwozie_dwuosiowe: buildRunningGear,
  uklad_biegowy: buildAxleUnit,
  resor_piorowy: buildLeafSpring,
  piora_resoru: buildSpringLeaves,
  obejma_resoru: buildSpringBuckle,
  uchwyty_resoru: buildSpringClips,
  zawieszenie_dwuogniwowe: buildDoubleLink,
  wieszak_resoru: buildSpringBracket,
  ogniwa_zawieszenia: buildLinks,
  sworzen_zawieszenia: buildLinkPin,
  widly_maznicowe: buildAxleGuard,
  prowadnice_widel: buildGuardLiners,
  rozporka_widel: buildGuardTie,
  belka_hamulcowa_dwuosiowa: buildAxleBrake,
  oslony_przeciwiskrowe: buildSparkGuards,
};
