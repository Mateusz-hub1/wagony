// Drzwi przesuwne i klapy wentylacyjne wagonu krytego (etap 19, Gbs) – typy w data/components/oslony.json:
//   drzwi_przesuwne       – skrzydło drzwi (dzieci: wozki_drzwi, zamkniecie_drzwi_przesuwnych)
//   wozki_drzwi           – wózki z rolkami jadące po prowadnicy górnej + prowadnik dolny
//   zamkniecie_drzwi_przesuwnych – drążek zamykający z dźwignią i uchem plomby
//   prowadnice_drzwi      – prowadnica górna (szyna na wspornikach) i dolna jednego otworu drzwi
//   klapa_wentylacyjna    – klapa w ścianie, zawieszona u góry, z zamknięciem
// Drzwi – układ lokalny: początek w środku dolnej krawędzi otworu drzwiowego, na zewnętrznej
// powierzchni ściany; x wzdłuż wagonu, y w górę, +z na zewnątrz (strona −z: gniazdo z obrotem
// [0, π, 0]). Skrzydło wisi na zewnątrz ściany. „Otwórz”: gniazdo drzwi z openMove: [przesuw, 0, 0]
// (drzwi zostają widoczne, przesuwają się wzdłuż ściany); prowadnice to osobna część – zostają.
// Parametry (param.drzwi, dziedziczone): szerokosc, wysokosc – otwór drzwiowy [m], przesuw – droga
// otwarcia (znak = kierunek) [m], domyślnie szerokosc.
// Klapa – początek na osi zawiasów (górna krawędź otworu), na zewnętrznej powierzchni ściany;
// param.klapa: { szerokosc, wysokosc }; „Otwórz”: removeRot [−kąt, 0, 0] (dół klapy na zewnątrz).
// Wymiary profili, rolek i zamknięć – SZACUNKOWE.
import { THREE, M, part, slot, mesh, box, boxGeom, cylGeom, merged, rod, inheritedParam } from '../../lib/geom.js';

const LEAF_Z = 0.014;   // odsunięcie poszycia skrzydła od ściany
const RIB = 0.045;      // głębokość ram i użebrowania skrzydła
const RAIL_Y = 0.2;     // oś rolek nad górną krawędzią otworu

function dcfg(node) {
  const d = { szerokosc: 2.5, wysokosc: 2.15, ...(inheritedParam(node).drzwi ?? {}) };
  d.przesuw ??= d.szerokosc;
  d.hw = d.szerokosc / 2 + 0.06;      // skrzydło zachodzi na ścianę po 60 mm
  d.top = d.wysokosc + 0.08;
  return d;
}

export function buildSlidingDoor(node) {
  const g = part('drzwi_przesuwne');
  const d = dcfg(node), { hw, top } = d, P = M.paintBody;
  slot(g, 'wozki_drzwi', { explode: [0, 0.25, 0.1] });
  slot(g, 'zamkniecie_drzwi_przesuwnych', { explode: [-0.15, 0, 0.2] });
  // poszycie
  mesh(new THREE.BoxGeometry(2 * hw, top + 0.04, 0.003), P, { pos: [0, (top - 0.04) / 2, LEAF_Z + 0.0015], parent: g });
  // rama obwodowa i użebrowanie poziome (profile zamknięte)
  const z = LEAF_Z + 0.003 + RIB / 2, geoms = [
    boxGeom(2 * hw, 0.07, RIB, [0, top - 0.035, z], 0.005),
    boxGeom(2 * hw, 0.07, RIB, [0, -0.005, z], 0.005),
    boxGeom(0.07, top, RIB, [-hw + 0.035, top / 2 - 0.02, z], 0.005),
    boxGeom(0.07, top, RIB, [hw - 0.035, top / 2 - 0.02, z], 0.005),
  ];
  for (let k = 1; k <= 3; k++) geoms.push(boxGeom(2 * hw - 0.14, 0.05, RIB * 0.8, [0, (top * k) / 4, LEAF_Z + 0.003 + RIB * 0.4], 0.004));
  geoms.push(boxGeom(0.05, top - 0.14, RIB * 0.8, [0, top / 2 - 0.02, LEAF_Z + 0.003 + RIB * 0.4], 0.004));
  merged(geoms, P, { parent: g });
  // uchwyty do przesuwania
  for (const x of [-hw + 0.2, hw - 0.2]) rod([x, 1.0, LEAF_Z + RIB + 0.003], [x, 1.35, LEAF_Z + RIB + 0.003], 0.012, M.steelRaw, { seg: 10, parent: g });
  return g;
}

// Wózki drzwi: dwa wieszaki z rolkami na prowadnicy górnej i prowadnik dolny w prowadnicy dolnej
export function buildDoorRollers(node) {
  const g = part('wozki_drzwi');
  const d = dcfg(node), { hw, top } = d, ry = d.wysokosc + RAIL_Y, rz = LEAF_Z + RIB + 0.035;
  const plates = [], wheels = [];
  for (const x of [-hw + 0.25, hw - 0.25]) {
    plates.push(boxGeom(0.14, ry - top + 0.08, 0.012, [x, (ry + top - 0.08) / 2, LEAF_Z + RIB + 0.01], 0.003));
    wheels.push(cylGeom(0.04, 0.03, { axis: 'z', seg: 24 }).translate(x, ry, rz));
    wheels.push(cylGeom(0.012, 0.05, { axis: 'z', seg: 12 }).translate(x, ry, rz - 0.01));
  }
  merged(plates, M.paintDark, { parent: g });
  merged(wheels, M.steelMachined, { parent: g });
  // prowadnik dolny (ślizg w prowadnicy dolnej)
  box(0.12, 0.05, 0.02, M.steelRaw, { pos: [0, -0.055, LEAF_Z + 0.02], r: 0.004, parent: g });
  return g;
}

// Zamknięcie: drążek pionowy z dźwignią na krawędzi skrzydła (strona −x), ucho plomby
export function buildDoorLock(node) {
  const g = part('zamkniecie_drzwi_przesuwnych');
  const { hw, top } = dcfg(node), x = -hw + 0.11, z = LEAF_Z + RIB + 0.02;
  rod([x, 0.1, z], [x, top - 0.12, z], 0.014, M.steelRaw, { seg: 12, parent: g });
  for (const y of [0.25, top - 0.3]) box(0.05, 0.03, 0.03, M.paintDark, { pos: [x, y, z - 0.01], r: 0.004, parent: g });
  rod([x, 1.1, z], [x + 0.28, 1.1, z + 0.04], 0.012, M.steelRaw, { seg: 10, parent: g });   // dźwignia
  mesh(new THREE.SphereGeometry(0.016, 12, 8), M.paintRed, { pos: [x + 0.28, 1.1, z + 0.04], parent: g });
  mesh(new THREE.TorusGeometry(0.014, 0.004, 8, 16), M.steelMachined, { pos: [x + 0.05, 1.22, z + 0.01], parent: g }); // ucho plomby
  return g;
}

// Prowadnice drzwi: szyna górna (ceownik na wspornikach) nad otworem i drogą otwarcia, prowadnica dolna
export function buildDoorRails(node) {
  const g = part('prowadnice_drzwi');
  const d = dcfg(node), ry = d.wysokosc + RAIL_Y, rz = LEAF_Z + RIB + 0.035;
  const x0 = Math.min(-d.hw, -d.hw + d.przesuw) - 0.1, x1 = Math.max(d.hw, d.hw + d.przesuw) + 0.1;
  const len = x1 - x0, xc = (x0 + x1) / 2, geoms = [];
  geoms.push(boxGeom(len, 0.012, 0.07, [xc, ry - 0.046, rz], 0.003));               // bieżnia rolek
  geoms.push(boxGeom(len, 0.1, 0.008, [xc, ry, rz + 0.04], 0.003));                 // ścianka zewnętrzna
  geoms.push(boxGeom(len, 0.012, 0.09, [xc, ry + 0.056, rz - 0.005], 0.003));       // półka górna
  for (let x = x0 + 0.15; x < x1 - 0.1; x += 0.8) geoms.push(boxGeom(0.06, 0.1, rz + 0.04, [x, ry + 0.02, (rz + 0.04) / 2], 0.003)); // wsporniki
  geoms.push(boxGeom(len, 0.012, 0.06, [xc, -0.092, LEAF_Z + 0.03], 0.003));        // prowadnica dolna
  geoms.push(boxGeom(len, 0.04, 0.008, [xc, -0.07, LEAF_Z + 0.064], 0.003));
  merged(geoms, M.paintDark, { parent: g });
  return g;
}

// Klapa wentylacyjna: blacha z ramą, zawias u góry, zasuwka u dołu
export function buildVentFlap(node) {
  const g = part('klapa_wentylacyjna');
  const k = { szerokosc: 0.6, wysokosc: 0.4, ...(inheritedParam(node).klapa ?? {}) };
  const hw = k.szerokosc / 2, h = k.wysokosc;
  merged([
    boxGeom(2 * hw, h, 0.004, [0, -h / 2, 0.006], 0.002),
    boxGeom(2 * hw, 0.035, 0.03, [0, -0.0175, 0.02], 0.004),
    boxGeom(2 * hw, 0.035, 0.03, [0, -h + 0.0175, 0.02], 0.004),
    boxGeom(0.035, h, 0.03, [-hw + 0.0175, -h / 2, 0.02], 0.004),
    boxGeom(0.035, h, 0.03, [hw - 0.0175, -h / 2, 0.02], 0.004),
  ], M.paintBody, { parent: g });
  for (const x of [-hw + 0.1, hw - 0.1]) mesh(cylGeom(0.012, 0.08, { axis: 'x', seg: 12 }), M.paintDarkRound, { pos: [x, 0, 0.012], parent: g });
  box(0.08, 0.025, 0.02, M.steelRaw, { pos: [0, -h + 0.04, 0.045], r: 0.003, parent: g });
  return g;
}

export const slidingDoorBuilders = {
  drzwi_przesuwne: buildSlidingDoor,
  wozki_drzwi: buildDoorRollers,
  zamkniecie_drzwi_przesuwnych: buildDoorLock,
  prowadnice_drzwi: buildDoorRails,
  klapa_wentylacyjna: buildVentFlap,
};
