// Hamulec postojowy obsługiwany z ziemi (wariant hamulca ręcznego): koło ręczne przy ostojnicy
// (a nie na ścianie czołowej), wałek, przekładnia i cięgło do dźwigni stałej hamulca.
// Wagon włącza go w data/<seria>.json, w węźle "hamulec":
//   "nadpisz": { "hamulec_reczny": { "typ": "hamulec_reczny_z_ziemi", ... } }
// a położenie podaje w "param": { "uklad": { "hb": { ... } } } (domyślne wartości w config.js):
//   kolo: [x, y, z]     – środek koła ręcznego w układzie wagonu [m] (oś koła w poprzek wagonu)
//   ostojnica_z         – zewnętrzna ściana środnika ostojnicy [m]
//   mocowanie           – "wspornik": łożysko koła na wsporniku przyspawanym do środnika,
//                                     przekładnia pod ostojnicą (Res, Rs, Rgns),
//                         "przez_srodnik": wałek przez otwór w środniku, łożysko przykręcone
//                                     do środnika, przekładnia od środka (Sgnss),
//                         "obustronny": dwa koła (po obu stronach wagonu) połączone wałkiem
//                                     poprzecznym pod ostoją (Eas)
//   wspornik_y          – górny koniec wspornika ("wspornik")
//   polka: [y, z]       – wspornik zwisa spod półki dolnej ostojnicy: wysokość spodu półki
//                         i jej wewnętrzna krawędź (np. Rgns); bez pola – wspornik na środniku
//   walek_wysun         – o ile wałek koła wystaje za środnik / wspornik do środka
//   kolano_y            – wysokość załamania cięgła do dźwigni stałej
//   wal_y               – wysokość wałka poprzecznego ("obustronny")
//   R, szprychy, wieniec_r, szprycha_r, piasta_r, rekojesc – wygląd koła
//   tabliczka: { pos, wym } – biała tabliczka pod znak hamulca (oznakowanie/hamulec_reczny)
// Wszystkie wymiary i położenia – SZACUNKOWE.
import { THREE, M, part, mesh, box, boxFromTo, cylinder, rod, bolts } from '../../lib/geom.js';
import { cfg, layout } from './config.js';

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);

// Koło ręczne w płaszczyźnie xy (oś wzdłuż z – do obsługi z ziemi): wieniec, szprychy, piasta
function wheel(g, hb, [x, y, z]) {
  const R = hb.R;
  mesh(new THREE.TorusGeometry(R, hb.wieniec_r, 10, 48), M.paintDark, { pos: [x, y, z], parent: g });
  const n = hb.szprychy;
  for (let i = 0; i < n; i++) {
    // 4 szprychy po skosie (45°), 3 szprychy – jedna pionowo w górę
    const a = n === 3 ? (i * 2 * Math.PI) / 3 + Math.PI / 2 : (i * Math.PI) / 2 + Math.PI / 4;
    rod([x, y, z], [x + Math.cos(a) * R, y + Math.sin(a) * R, z], hb.szprycha_r, M.paintDark, { seg: 8, parent: g });
  }
  cylinder(hb.piasta_r, 0.06, M.paintDark, { axis: 'z', pos: [x, y, z], parent: g });
  // rękojeść obrotowa na wieńcu
  if (hb.rekojesc) cylinder(0.012, 0.08, M.paintRed, { axis: 'z', pos: [x + R, y, z + 0.04], seg: 10, parent: g });
}

// Cięgło od przekładni (p0) przez załamanie do dźwigni stałej hamulca
function pullRod(g, lay, p0, p1) {
  const p2 = [lay.lever2X, lay.leverY, lay.hb.leverZ];
  rod(p0, p1, 0.013, M.steelRaw, { seg: 10, parent: g });
  rod(p1, p2, 0.013, M.steelRaw, { seg: 10, parent: g });
  mesh(new THREE.SphereGeometry(0.02, 10, 8), M.steelRaw, { pos: p1, parent: g });
}

// Jedno koło przy ostojnicy: "wspornik" albo "przez_srodnik"
function sideWheel(g, lay) {
  const hb = lay.hb;
  const [x, y, z] = hb.kolo;
  const SZ = hb.ostojnica_z;
  const through = hb.mocowanie === 'przez_srodnik';
  const zin = SZ - hb.srodnik_t;      // wewnętrzna ściana środnika
  const base = through ? zin : SZ;    // od tej płaszczyzny wałek wystaje do środka o walek_wysun
  const w = hb.walek_wysun;
  wheel(g, hb, [x, y, z]);
  // wałek koła i łożysko
  cylinder(0.018, z - base + w, M.steelRaw, { axis: 'z', pos: [x, y, (z + base - w) / 2], seg: 12, parent: g });
  if (through) {
    // łożysko przykręcone do zewnętrznej ściany środnika (4 śruby)
    box(0.1, 0.1, 0.05, M.paintDark, { pos: [x, y, SZ + 0.026], r: 0.01, parent: g });
    bolts([[-0.035, 0.035], [0.035, 0.035], [-0.035, -0.035], [0.035, -0.035]].map(([dx, dy]) => ({ pos: [x + dx, y + dy, SZ + 0.052], dir: [0, 0, 1] })), 0.008, M.bolt, { parent: g, stick: 0 });
    // przekładnia (skrzynka) po wewnętrznej stronie środnika
    box(0.14, 0.12, 0.07, M.paintDark, { pos: [x, y, zin - 0.037], r: 0.012, parent: g });
    pullRod(g, lay, [x, y - 0.04, zin - 0.075], [x + 0.15, hb.kolano_y, hb.leverZ]);
  } else {
    // łożysko na wsporniku
    box(0.09, 0.09, 0.05, M.paintDark, { pos: [x, y, SZ + 0.045], r: 0.01, parent: g });
    if (hb.polka) {
      // wspornik przykręcony pod półką dolną ostojnicy (zwisa w dół)
      const [yb, zf] = hb.polka;
      boxFromTo([x - 0.045, x + 0.045], [y - 0.05, yb - 0.014], [SZ + 0.001, SZ + 0.017], M.paintDark, { r: 0.004, parent: g });
      boxFromTo([x - 0.06, x + 0.06], [yb - 0.026, yb - 0.014], [zf + 0.01, SZ + 0.017], M.paintDark, { r: 0.003, parent: g });
    } else {
      // wspornik przyspawany do środnika ostojnicy
      boxFromTo([x - 0.045, x + 0.045], [y - 0.05, hb.wspornik_y], [SZ + 0.001, SZ + 0.017], M.paintDark, { r: 0.004, parent: g });
    }
    // przekładnia (skrzynka) za wspornikiem, pod ostojnicą
    box(0.14, 0.12, 0.07, M.paintDark, { pos: [x, y, SZ - 0.04], r: 0.012, parent: g });
    pullRod(g, lay, [x, y, SZ - 0.08], [x + 0.15, hb.kolano_y, hb.leverZ]);
  }
}

// Dwa koła po obu stronach wagonu, wałek poprzeczny pod ostoją, dźwignia i cięgło (Eas)
function bothSides(g, lay) {
  const hb = lay.hb;
  const [x, y, zw] = hb.kolo;
  const SZ = hb.ostojnica_z;
  const zg = SZ + 0.06;               // wałek pionowy przy licu ostojnicy
  const yw = hb.wal_y;
  for (const s of [1, -1]) {
    wheel(g, hb, [x, y, s * zw]);
    // przekładnia kątowa i wspornik przykręcony do lica ostojnicy
    box(0.12, 0.14, 0.08, M.paintDark, { pos: [x, y, s * (zg + 0.01)], r: 0.012, parent: g });
    boxFromTo([x - 0.1, x + 0.1], [y - 0.03, y + 0.15], sorted(s * SZ, s * (SZ + 0.012)), M.paintDark, { r: 0.003, parent: g });
    bolts([-0.07, 0.07].map((dx) => ({ pos: [x + dx, y + 0.1, s * (SZ + 0.012)], dir: [0, 0, s] })), 0.016, M.bolt, { parent: g });
    // wałek pionowy z przekładni w dół do wałka poprzecznego
    rod([x, y - 0.07, s * zg], [x, yw, s * zg], 0.018, M.steelRaw, { seg: 12, parent: g });
    box(0.07, 0.07, 0.07, M.paintDark, { pos: [x, yw, s * zg], r: 0.01, parent: g });
  }
  // wałek poprzeczny pod ostoją (łączy oba koła)
  rod([x, yw, -zg], [x, yw, zg], 0.02, M.steelRaw, { seg: 12, parent: g });
  // dźwignia na wałku i cięgło do dźwigni stałej hamulca
  const zl = hb.leverZ;
  const p0 = [x + 0.04, yw - 0.12, zl];
  box(0.05, 0.16, 0.025, M.paintDark, { pos: [x + 0.02, yw - 0.06, zl], rot: [0, 0, -0.3], r: 0.005, parent: g });
  rod(p0, [lay.lever2X, lay.leverY, zl], 0.013, M.steelRaw, { seg: 10, parent: g });
  mesh(new THREE.SphereGeometry(0.02, 10, 8), M.steelRaw, { pos: p0, parent: g });
}

export function buildGroundHandBrake(node) {
  const g = part('hamulec_reczny');
  const lay = layout(cfg(node));
  const hb = lay.hb;
  if (!hb.kolo || hb.ostojnica_z == null) {
    console.warn(`[model] Hamulec postojowy z ziemi bez param.uklad.hb.kolo / ostojnica_z (${node.path})`);
    return g;
  }
  if (hb.mocowanie === 'obustronny') bothSides(g, lay);
  else sideWheel(g, lay);
  // biała tabliczka obok koła – na niej znak hamulca ręcznego (oznakowanie/hamulec_reczny)
  if (hb.tabliczka) {
    const [tw, th] = hb.tabliczka.wym;
    box(tw, th, 0.004, M.paintWhite, { pos: hb.tabliczka.pos, r: 0.002, parent: g });
  }
  return g;
}
