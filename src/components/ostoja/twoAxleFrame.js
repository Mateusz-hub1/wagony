// Wspólna ostoja wagonu dwuosiowego (etap 19: Es, Fcs, Kbs, Lgs, Gbs, Hbbins) – dopasowana do
// podwozia z src/components/podwozie_dwuosiowe: ostojnice nad ramionami wideł (LEG_Z), nakładki pod
// wspornikami resorów, poprzecznice nad belkami hamulcowymi (wieszaki i strzemiona belek) i przy
// zaworze rozrządczym (x = ±0,7 – zawór obejmuje poprzecznicę wspornikami, jak w Eaos).
// Wagon dodaje je do swoich builderów:
//   ...twoAxleFrameBuilders({ half, rozstaw, ... }, '<seria>')
// i dostaje typy ostoja_<seria>, ostojnica_<seria>, belka_czolowa_<seria>, belka_srodkowa_<seria>,
// poprzecznice_<seria>. Opisy: "opis_wspolny": "components/ostoja.json#<ostoja|ostojnica|…>".
// c: { half     – lico belki czołowej od środka wagonu [m] (długość ze zderzakami / 2 − 0,62)
//      rozstaw  – rozstaw osi [m] (jak param.rozstaw_osi podwozia)
//      UF_TOP   – góra ostoi (spód podłogi / pomostu) [m], domyślnie 1,2
//      Y_SOLE   – spód ostojnicy [m] (jak param.y_ostojnicy podwozia), domyślnie 0,95
//      EDGE_Z   – zewnętrzna ściana belki krawędziowej na wspornikach (szerokie pudło / pomost) [m];
//                 null – bez belki krawędziowej (wąska ostoja, np. ostojnica = krawędź)
//      BUF_Y, BUF_Z – oś zderzaków nad główką szyny i pół rozstawu zderzaków [m]
//      sill     – belka środkowa: true – na całej długości, liczba – odcinki tej długości od belek
//                 czołowych (np. Fcs – pod lejem przerwa), false – bez belki
//      cross    – położenia x zwykłych poprzecznic (domyślnie crossX(c)); poprzecznice nad belkami
//                 hamulcowymi są zawsze
//      stopnie  – false: bez gniazd stopni i poręczy manewrowych (domyślnie są, ostoja.json)
//      resor    – parametry resoru, jeśli wagon zmienia domyślne (położenie wsporników) }
// Wymiary profili – SZACUNKOWE.
import { M, part, slot, box, boxFromTo, merged, boxGeom, weld } from '../../lib/geom.js';
import { LEG_Z, SPRING_Z, BEAM_OFF, DEFAULTS, linkGeo } from '../podwozie_dwuosiowe/config.js';

const CORNERS = { 1: [1, 1], 2: [1, -1], 3: [-1, 1], 4: [-1, -1] };
const T = 0.012;            // grubość blach profili
const SILL_Z = 0.13;        // wewnętrzna ściana belki środkowej (jak Eaos – miejsce na urządzenie cięgłowe)

export function frameCfg(c) {
  return { UF_TOP: 1.2, Y_SOLE: DEFAULTS.y_ostojnicy, EDGE_Z: null, BUF_Y: 1.03, BUF_Z: 0.875, sill: true, stopnie: true, ...c };
}
// Domyślne zwykłe poprzecznice: przy zaworze (±0,7) i w połowie drogi do belek hamulcowych.
// Te same x podaje hamulec jako wieszaki przewodu głównego (hamulec/config.js, twoAxle).
export function crossX(c) {
  const xb = c.rozstaw / 2 - BEAM_OFF, m = (0.7 + xb) / 2;
  return [-m, -0.7, 0.7, m];
}

export function twoAxleFrameBuilders(c0, suf) {
  const c = frameCfg(c0);
  const { half, UF_TOP, Y_SOLE, EDGE_Z, BUF_Y, BUF_Z } = c;
  const HEAD_X = half - 0.2;                       // wewnętrzna krawędź belki czołowej
  const xb = c.rozstaw / 2 - BEAM_OFF;             // oś belek hamulcowych
  const wz = Math.max(EDGE_Z ?? 0, LEG_Z + 0.1, BUF_Z + 0.25) + 0.03; // pół szerokości belki czołowej
  const L = linkGeo({ ...DEFAULTS.resor, ...(c.resor ?? {}) });
  const P = M.paintBody;

  function buildFrame() {
    const g = part('ostoja');
    slot(g, 'ostojnica_1', { explode: [0, 0, 0.6] });
    slot(g, 'ostojnica_2', { rot: [0, Math.PI, 0], explode: [0, 0, -0.6] });
    slot(g, 'belka_czolowa_1', { explode: [0.7, 0, 0] });
    slot(g, 'belka_czolowa_2', { rot: [0, Math.PI, 0], explode: [-0.7, 0, 0] });
    if (c.sill) slot(g, 'belka_srodkowa', { explode: [0, -0.25, 0] });
    slot(g, 'poprzecznice', { explode: [0, 0.3, 0] });
    if (c.stopnie) for (const [n, [sx, sz]] of Object.entries(CORNERS)) {
      slot(g, `stopien_manewrowy_${n}`, { explode: [sx * 0.3, -0.25, sz * 0.5] });
      slot(g, `porecz_manewrowa_${n}`, { explode: [sx * 0.5, 0.2, sz * 0.4] });
    }
    return g;
  }

  // Ostojnica (strona +z): ceownik nad widłami (środnik nad ramionami wideł, półki do środka),
  // nakładki pod wspornikami resorów; przy EDGE_Z – belka krawędziowa na wspornikach.
  function buildSoleBar() {
    const g = part('ostojnica');
    const zw = [LEG_Z - T / 2, LEG_Z + T / 2], fl = 0.1;
    const geoms = [
      boxGeom(2 * HEAD_X, UF_TOP - Y_SOLE, T, [0, (Y_SOLE + UF_TOP) / 2, LEG_Z]),
      boxGeom(2 * HEAD_X, T, fl, [0, Y_SOLE + T / 2, zw[1] - fl / 2]),
      boxGeom(2 * HEAD_X, T, fl, [0, UF_TOP - T / 2, zw[1] - fl / 2]),
    ];
    // nakładki pod wspornikami resorów (wspornik wystaje poza półkę na zewnątrz)
    const za = zw[0], zb = SPRING_Z + L.cheekZ[1] + 0.025;
    for (const sa of [1, -1]) for (const se of [1, -1]) {
      const x = sa * c.rozstaw / 2 + se * (L.xc + 0.01);
      geoms.push(boxGeom(0.24, T, zb - za, [x, Y_SOLE + T / 2, (za + zb) / 2]));
      geoms.push(boxGeom(0.012, UF_TOP - Y_SOLE - 2 * T, zb - zw[1], [x, (Y_SOLE + UF_TOP) / 2, (zw[1] + zb) / 2])); // żebro
    }
    // przepony wewnątrz ceownika – co ok. 1 m
    for (let x = -HEAD_X + 0.5; x < HEAD_X - 0.3; x += 1.0) geoms.push(boxGeom(0.01, UF_TOP - Y_SOLE - 2 * T, fl - T, [x, (Y_SOLE + UF_TOP) / 2, zw[0] - (fl - T) / 2]));
    if (EDGE_Z) {
      // belka krawędziowa (ceownik, środnik na zewnątrz) i wsporniki od ostojnicy
      const eh = 0.16, ed = 0.08;
      geoms.push(boxGeom(2 * HEAD_X, eh, T, [0, UF_TOP - eh / 2, EDGE_Z - T / 2]));
      geoms.push(boxGeom(2 * HEAD_X, T, ed, [0, UF_TOP - eh + T / 2, EDGE_Z - ed / 2]));
      geoms.push(boxGeom(2 * HEAD_X, T, ed, [0, UF_TOP - T / 2, EDGE_Z - ed / 2]));
      for (let x = -HEAD_X + 0.6; x < HEAD_X - 0.4; x += 1.2) {
        geoms.push(boxGeom(0.012, eh - 0.01, EDGE_Z - ed - zw[1], [x, UF_TOP - eh / 2, (EDGE_Z - ed + zw[1]) / 2]));
        geoms.push(boxGeom(0.1, T, EDGE_Z - ed - zw[1], [x, UF_TOP - eh + T / 2, (EDGE_Z - ed + zw[1]) / 2]));
      }
    }
    merged(geoms, P, { parent: g });
    return g;
  }

  // Belka czołowa (koniec +x): jak w Eaos – blacha czołowa, półki, nakładki pod zderzaki, rama otworu haka
  function buildHeadstock() {
    const g = part('belka_czolowa');
    const y0 = Math.min(0.85, BUF_Y - 0.2), xf = half - 0.012;
    const zr = [-wz, wz];
    boxFromTo([xf - T, xf], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
    boxFromTo([HEAD_X, xf - T], [UF_TOP - T, UF_TOP], zr, P, { r: 0.004, parent: g });
    boxFromTo([HEAD_X, xf - T], [y0, y0 + T], zr, P, { r: 0.004, parent: g });
    boxFromTo([HEAD_X, HEAD_X + T], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
    for (const s of [1, -1]) {
      boxFromTo([xf, half], [BUF_Y - 0.19, Math.min(BUF_Y + 0.19, UF_TOP)], [s * BUF_Z - 0.2, s * BUF_Z + 0.2], P, { r: 0.004, parent: g });
      merged([-0.12, 0.12].map((dz) => boxGeom(0.18, UF_TOP - y0 - 2 * T, 0.01, [(HEAD_X + xf) / 2, (y0 + UF_TOP) / 2, s * BUF_Z + dz])), P, { parent: g });
    }
    const hy = [BUF_Y - 0.1, BUF_Y + 0.1], hz = 0.08;
    merged([
      boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[1] + 0.015, 0]),
      boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
      boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, BUF_Y, hz + 0.015]),
      boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, BUF_Y, -hz - 0.015]),
    ], P, { parent: g });
    box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, BUF_Y, 0], r: 0.002, parent: g });
    for (const s of [1, -1]) weld([HEAD_X, y0 + 0.01, s * (LEG_Z - 0.008)], [HEAD_X, UF_TOP - 0.01, s * (LEG_Z - 0.008)], 0.006, { parent: g });
    return g;
  }

  // Belka środkowa: dwa ceowniki (wewnątrz urządzenie cięgłowe), na całej długości albo odcinki przy czołach
  function buildCenterSill() {
    const g = part('belka_srodkowa');
    const y0 = 0.96, fl = 0.08;
    const spans = c.sill === true ? [[-HEAD_X, HEAD_X]] : [[HEAD_X - c.sill, HEAD_X], [-HEAD_X, -HEAD_X + c.sill]];
    const geoms = [];
    for (const [a, b] of spans) for (const s of [1, -1]) {
      geoms.push(boxGeom(b - a, UF_TOP - y0, T, [(a + b) / 2, (y0 + UF_TOP) / 2, s * (SILL_Z + T / 2)]));
      geoms.push(boxGeom(b - a, T, fl, [(a + b) / 2, y0 + T / 2, s * (SILL_Z + fl / 2)]));
    }
    merged(geoms, P, { parent: g });
    return g;
  }

  // Poprzecznice: zwykłe (spód 1,05 – mocowanie zaworu, zbiornika, wieszaków przewodu) i nad belkami
  // hamulcowymi (do spodu ostojnicy – wieszaki belek i strzemiona zabezpieczające)
  function buildCrossBearers() {
    const g = part('poprzecznice');
    const z0 = c.sill === true ? SILL_Z + T : 0, z1 = LEG_Z - T / 2;
    const geoms = [];
    const add = (x, yb, w) => {
      for (const s of z0 ? [1, -1] : [1]) {
        const za = z0 ? s * z0 : -z1, zb = s * z1, len = Math.abs(zb - za), zc = (za + zb) / 2;
        geoms.push(boxGeom(0.008, UF_TOP - yb, len, [x, (yb + UF_TOP) / 2, zc]));
        geoms.push(boxGeom(w, T, len, [x, yb + T / 2, zc]));
        geoms.push(boxGeom(w, T, len, [x, UF_TOP - T / 2, zc]));
      }
    };
    for (const x of c.cross ?? crossX(c)) add(x, 1.05, 0.1);
    for (const s of [1, -1]) add(s * xb, Y_SOLE, 0.16);
    merged(geoms, P, { parent: g });
    return g;
  }

  return {
    [`ostoja_${suf}`]: buildFrame,
    [`ostojnica_${suf}`]: buildSoleBar,
    [`belka_czolowa_${suf}`]: buildHeadstock,
    [`belka_srodkowa_${suf}`]: buildCenterSill,
    [`poprzecznice_${suf}`]: buildCrossBearers,
  };
}
