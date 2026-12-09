// Wspólne bryły ostoi wagonów lejowych z wyładunkiem sterowanym (Facns, Faccpp): ostojnica
// (ceownik z przeponami, przenosi też siły pociągowe i zderzakowe), belka czołowa, belka skrętowa
// i odcinki belki środkowej przy czołownicach (pod lejem miejsce na zsuwnie).
// Wagon dodaje je do swoich builderów:
//   ...hopperFrameBuilders({ half, pivot, sillFrom }, '<seria>')
// i dostaje typy ostojnica_<seria>, belka_czolowa_<seria>, belka_skretowa_<seria>, belka_srodkowa_<seria>.
// c: { half     – lico belki czołowej od środka wagonu [m]
//      pivot    – pół rozstawu czopów skrętu [m]
//      sillFrom – początek odcinków belki środkowej (od środka wagonu) [m]
//      SOLE_Z, UF_TOP, UF_BOT – zewnętrzna ściana ostojnicy, góra i spód ostoi [m] (opcjonalnie)
//      BUF_Y, BUF_Z – oś zderzaków nad główką szyny i pół rozstawu zderzaków [m] (opcjonalnie)
//      SILL_BOT, SILL_TOP – spód i góra belki środkowej [m] (opcjonalnie)
//      BOLSTER_Z – koniec belki skrętowej w poprzek [m] (opcjonalnie, domyślnie SOLE_Z − 0,012) }
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, weld } from '../../lib/geom.js';

// Wartości domyślne = Facns
const DEF = {
  SOLE_Z: 1.4, UF_TOP: 1.16, UF_BOT: 0.92, // ostoja – SZACUNKOWE
  BUF_Y: 1.064,                            // oś zderzaków nad główką szyny (jak w innych wagonach, SZACUNKOWE)
  BUF_Z: 0.875,                            // pół rozstawu osi zderzaków (1750 / 2, UIC 528)
  SILL_BOT: 0.92, SILL_TOP: 1.22,          // belka środkowa – SZACUNKOWE
};

const sorted = (a, b) => (a < b ? [a, b] : [b, a]);

export function hopperFrameBuilders(c, suf) {
  const { half, pivot } = c;
  const { SOLE_Z, UF_TOP, UF_BOT, BUF_Y, BUF_Z, SILL_BOT, SILL_TOP } = { ...DEF, ...c };
  const headX = half - 0.2;
  const P = M.paintBody;

  // Ostojnica (strona +z): ceownik z przeponami – tu przenosi też siły pociągowe i zderzakowe
  function buildSoleBar() {
    const g = part('ostojnica');
    const t = 0.012, fl = 0.1;
    boxFromTo([-headX, headX], [UF_BOT, UF_TOP], [SOLE_Z - t, SOLE_Z], P, { r: 0.004, parent: g });
    boxFromTo([-headX, headX], [UF_BOT, UF_BOT + t], [SOLE_Z - fl, SOLE_Z], P, { r: 0.004, parent: g });
    boxFromTo([-headX, headX], [UF_TOP - t, UF_TOP], [SOLE_Z - fl, SOLE_Z], P, { r: 0.004, parent: g });
    const ribs = [];
    for (let x = -headX + 0.4; x < headX - 0.3; x += 0.9) ribs.push(boxGeom(0.01, UF_TOP - UF_BOT - 2 * t, fl - t, [x, (UF_BOT + UF_TOP) / 2, SOLE_Z - t - (fl - t) / 2]));
    merged(ribs, P, { parent: g });
    weld([-headX, UF_TOP - 0.004, SOLE_Z - fl - 0.003], [headX, UF_TOP - 0.004, SOLE_Z - fl - 0.003], 0.005, { parent: g });
    // uchwyty do podnoszenia wagonu nad belkami skrętowymi
    for (const sx of [1, -1]) box(0.3, 0.05, 0.03, M.paintDark, { pos: [sx * (pivot + 0.35), UF_BOT + 0.03, SOLE_Z + 0.016], r: 0.006, parent: g });
    return g;
  }

  // Belka czołowa (koniec +x): blacha czołowa z półkami, nakładki pod zderzaki, otwór haka
  function buildHeadstock() {
    const g = part('belka_czolowa');
    const y0 = 0.84, t = 0.012, xf = half - 0.012;
    const zr = [-(SOLE_Z + 0.04), SOLE_Z + 0.04];
    boxFromTo([xf - t, xf], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
    boxFromTo([headX, xf - t], [UF_TOP - t, UF_TOP], zr, P, { r: 0.004, parent: g });
    boxFromTo([headX, xf - t], [y0, y0 + t], zr, P, { r: 0.004, parent: g });
    boxFromTo([headX, headX + t], [y0, UF_TOP], zr, P, { r: 0.004, parent: g });
    for (const s of [1, -1]) {
      boxFromTo([xf, half], [BUF_Y - 0.19, Math.min(BUF_Y + 0.19, UF_TOP)], [s * BUF_Z - 0.2, s * BUF_Z + 0.2], P, { r: 0.004, parent: g });
      merged([-0.12, 0.12].map((dz) => boxGeom(0.18, UF_TOP - y0 - 2 * t, 0.01, [(headX + xf) / 2, (y0 + UF_TOP) / 2, s * BUF_Z + dz])), P, { parent: g });
    }
    const hy = [BUF_Y - 0.1, BUF_Y + 0.08], hz = 0.08;
    merged([
      boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[1] + 0.015, 0]),
      boxGeom(0.02, 0.03, 2 * hz + 0.06, [xf + 0.006, hy[0] - 0.015, 0]),
      boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, hz + 0.015]),
      boxGeom(0.02, hy[1] - hy[0], 0.03, [xf + 0.006, (hy[0] + hy[1]) / 2, -hz - 0.015]),
    ], P, { parent: g });
    box(0.006, hy[1] - hy[0], 2 * hz, M.rubber, { pos: [xf + 0.001, (hy[0] + hy[1]) / 2, 0], r: 0.002, parent: g });
    for (const s of [1, -1]) weld([headX, y0 + 0.01, s * (SOLE_Z - 0.006)], [headX, UF_TOP - 0.01, s * (SOLE_Z - 0.006)], 0.006, { parent: g });
    return g;
  }

  // Belka skrętowa: belka skrzynkowa w poprzek wagonu nad wózkiem. Początek: oś czopa skrętu.
  function buildBolster() {
    const g = part('belka_skretowa');
    slot(g, 'czop_skretu', { pos: [0, 0.865, 0], explode: [0, -0.35, 0] });
    const sh = new THREE.Shape();
    const zc = 0.95, ze = c.BOLSTER_Z ?? SOLE_Z - 0.012, yb = 0.95, ye = 1.06;
    sh.moveTo(-ze, UF_TOP); sh.lineTo(ze, UF_TOP); sh.lineTo(ze, ye); sh.lineTo(zc, yb);
    sh.lineTo(-zc, yb); sh.lineTo(-ze, ye); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
    geo.translate(0, 0, -0.18);
    geo.rotateY(Math.PI / 2);
    mesh(geo, P, { parent: g });
    for (const z of [0.82, -0.82]) {
      box(0.2, 0.13, 0.12, P, { pos: [0, 0.88, z], r: 0.008, parent: g });
      box(0.18, 0.012, 0.1, M.steelMachined, { pos: [0, 0.809, z], r: 0.002, parent: g });
    }
    for (const s of [1, -1]) for (const dx of [-0.186, 0.186]) weld([dx, ye, s * (ze - 0.004)], [dx, UF_TOP - 0.01, s * (ze - 0.004)], 0.006, { parent: g });
    return g;
  }

  // Belka środkowa: dwa ceowniki wzdłuż osi tylko przy czołownicach (wewnątrz – urządzenie
  // cięgłowe); między nimi pod lejem miejsce na zsuwnie, siły przenoszą ostojnice (SZACUNKOWE)
  function buildCenterSill() {
    const g = part('belka_srodkowa');
    const y0 = SILL_BOT, y1 = SILL_TOP, t = 0.01, fl = 0.08;
    for (const e of [1, -1]) for (const s of [1, -1]) {
      const xs = sorted(e * c.sillFrom, e * headX);
      boxFromTo(xs, [y0, y1], sorted(s * 0.13, s * (0.13 + t)), P, { r: 0.003, parent: g });
      boxFromTo(xs, [y0, y0 + t], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
      boxFromTo(xs, [y1 - t, y1], sorted(s * 0.13, s * (0.13 + fl)), P, { r: 0.003, parent: g });
    }
    const ties = [];
    for (const e of [1, -1]) for (let x = c.sillFrom + 0.5; x < headX - 0.4; x += 1.0) ties.push(boxGeom(0.08, 0.01, 0.26, [e * x, y0 - 0.005, 0]));
    merged(ties, P, { parent: g });
    return g;
  }

  return {
    [`ostojnica_${suf}`]: buildSoleBar,
    [`belka_czolowa_${suf}`]: buildHeadstock,
    [`belka_skretowa_${suf}`]: buildBolster,
    [`belka_srodkowa_${suf}`]: buildCenterSill,
  };
}
