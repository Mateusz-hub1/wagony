// Wspólne burty opuszczane platform (etap 19, Kbs) – na wzór burt Res (src/wagons/res.js), z parametrami.
// Typy w data/components/pudlo.json:
//   burta_opuszczana – burta boczna albo czołowa (param.czolowa), dzieci: zawias_N, zamkniecie_N
//   zawias_burty_opuszczanej – kolanko na osi zawiasu z okuciem na ramie burty
//   zamkniecie_burty_opuszczanej – rygiel w prowadnicach z rękojeścią (param.sx – przy którym końcu)
// Układ burty: początek na osi zawiasów (środek długości), burta stoi nad osią (+y), blacha od strony
// ładunku (−z), ramy na zewnątrz; burta czołowa – to samo obrócone tak, że długość jest wzdłuż z,
// a zewnątrz = +x (wagon stawia ją na końcu +x, drugą z obrotem [0, π, 0]).
// „Otwórz”: wagon daje gniazdu removeRot – boczna [π/2, 0, 0], czołowa [0, 0, −π/2] (jak Res).
// Parametry (param.burta, dziedziczone; burta może nadpisać pola):
//   dlugosc  – długość burty [m]
//   wysokosc – wysokość burty nad podłogą [m]
//   os_pod_podloga – odległość osi zawiasów pod górą podłogi [m] (domyślnie 0,035)
//   gleb     – odległość wewnętrznej powierzchni blachy od osi zawiasów (do środka wagonu) [m]
//   zawiasy  – położenia zawiasów wzdłuż burty od środka [m] (domyślnie ±0,6 – albo ±0,45 dla czołowej)
// Wymiary profili – SZACUNKOWE (jak w Res).
import { THREE, M, part, slot, mesh, box, boxFromTo, merged, boxGeom, cylinder, rod, weld, inheritedParam } from '../../lib/geom.js';

const ZO = -0.04;   // zewnętrzna krawędź ram (bliżej osi zawiasu – nie zahacza o ucha)
const YB = -0.025;  // dolna krawędź burty

function cfg(node) {
  const p = inheritedParam(node);
  const b = { dlugosc: 2.0, wysokosc: 0.44, os_pod_podloga: 0.035, gleb: 0.1, ...(p.burta ?? {}) };
  b.czolowa = !!(node.param?.czolowa ?? p.czolowa);
  b.zawiasy ??= b.czolowa ? [-0.45, 0.45] : [-0.6, 0.6];
  b.YT = b.wysokosc + b.os_pod_podloga;
  b.ZI = -b.gleb;
  return b;
}
// burta czołowa: układ boczny obrócony o +90° wokół y (z lokalne → +x wagonu)
const map = (b, [x, y, z]) => (b.czolowa ? [z, y, -x] : [x, y, z]);
function inner(g, b) {
  if (!b.czolowa) return g;
  const r = new THREE.Group();
  r.rotation.y = Math.PI / 2;
  g.add(r);
  return r;
}

export function buildDropSide(node) {
  const g = part('burta_opuszczana');
  const b = cfg(node), hl = b.dlugosc / 2, { YT, ZI } = b, t = 0.004;
  const zaw = node.children.filter((c) => c.id.startsWith('zawias'));
  zaw.forEach((c, i) => slot(g, c.id, { pos: map(b, [b.zawiasy[i] ?? 0, 0, 0]), explode: map(b, [0, -0.15, 0.2]) }));
  for (const c of node.children.filter((c) => c.id.startsWith('zamkniecie'))) {
    const sx = c.param?.sx ?? 1;
    slot(g, c.id, { pos: map(b, [sx * hl, 0, 0]), explode: map(b, [sx * 0.15, 0.12, 0.25]) });
  }
  const g2 = inner(g, b), P = M.paintBody;
  boxFromTo([-hl, hl], [YB + 0.01, YT - 0.01], [ZI, ZI + t], P, { r: 0.002, parent: g2 });
  const frame = [
    boxGeom(2 * hl, 0.06, ZO - ZI, [0, YT - 0.03, (ZI + ZO) / 2], 0.006),
    boxGeom(0.05, YT - YB, ZO - ZI, [-hl + 0.025, (YB + YT) / 2, (ZI + ZO) / 2], 0.005),
    boxGeom(0.05, YT - YB, ZO - ZI, [hl - 0.025, (YB + YT) / 2, (ZI + ZO) / 2], 0.005),
  ];
  // rama dolna – przerwana przy zawiasach (po otwarciu nie zahacza o ucha)
  const cuts = [-hl + 0.05, ...b.zawiasy.flatMap((x) => [x - 0.08, x + 0.08]).sort((p, q) => p - q), hl - 0.05];
  for (let k = 0; k < cuts.length; k += 2) frame.push(boxGeom(cuts[k + 1] - cuts[k], 0.05, ZO - ZI, [(cuts[k] + cuts[k + 1]) / 2, YB + 0.025, (ZI + ZO) / 2], 0.005));
  merged(frame, P, { parent: g2 });
  // przetłoczenia pionowe co ok. 0,6 m (z dala od zawiasów) i listwa w połowie wysokości
  const ribs = [], y0 = YB + 0.05, y1 = YT - 0.06, zc = ZI + t;
  for (let x = -hl + 0.3; x < hl - 0.2; x += 0.6) {
    if (b.zawiasy.some((z) => Math.abs(z - x) < 0.12)) continue;
    ribs.push(boxGeom(0.06, y1 - y0, 0.004, [x, (y0 + y1) / 2, ZO - 0.004]));
    for (const dx of [-0.03, 0.03]) ribs.push(boxGeom(0.004, y1 - y0, ZO - 0.004 - zc, [x + dx, (y0 + y1) / 2, (zc + ZO - 0.004) / 2]));
  }
  ribs.push(boxGeom(2 * hl - 0.1, 0.04, 0.03, [0, (YB + YT) / 2, ZO - 0.015], 0.004));
  merged(ribs, P, { parent: g2 });
  weld([-hl + 0.05, YT - 0.062, ZO - 0.003], [hl - 0.05, YT - 0.062, ZO - 0.003], 0.004, { parent: g2 });
  weld([-hl + 0.05, YB + 0.052, ZO - 0.003], [hl - 0.05, YB + 0.052, ZO - 0.003], 0.004, { parent: g2 });
  box(0.12, 0.08, 0.003, M.paintWhite, { pos: [0, (YB + YT) / 2 + 0.08, ZO - 0.003], r: 0.001, parent: g2 });
  return g;
}

// Zawias: kolanko (tuleja) na osi zawiasu i okucie przykręcone do ramy burty. Sworzeń i ucha – na ostoi.
export function buildDropSideHinge(node) {
  const g = part('zawias_burty_opuszczanej');
  const b = cfg(node), g2 = inner(g, b);
  const tube = new THREE.CylinderGeometry(0.022, 0.022, 0.11, 20);
  tube.rotateZ(Math.PI / 2);
  mesh(tube, M.paintDarkRound, { parent: g2 });
  merged([
    boxGeom(0.1, 0.03, 0.045, [0, 0.012, -0.022], 0.005),
    boxGeom(0.1, Math.min(0.24, b.YT - 0.08), 0.01, [0, Math.min(0.24, b.YT - 0.08) / 2 + 0.02, ZO + 0.005], 0.003),
  ], M.paintDark, { parent: g2 });
  return g;
}

// Zamknięcie: dwa skoble (prowadnice) i rygiel wysunięty za koniec burty, rękojeść z czerwoną gałką
export function buildDropSideLock(node) {
  const g = part('zamkniecie_burty_opuszczanej');
  const b = cfg(node), g2 = inner(g, b), sx = node.param?.sx ?? 1;
  const y = Math.min(b.YT - 0.06, 0.44) - 0.04, z = ZO + 0.016;
  const geoms = [];
  for (const d of [0.04, 0.16]) {
    geoms.push(boxGeom(0.03, 0.008, 0.032, [-sx * d, y + 0.016, z]));
    geoms.push(boxGeom(0.03, 0.008, 0.032, [-sx * d, y - 0.016, z]));
    geoms.push(boxGeom(0.03, 0.04, 0.006, [-sx * d, y, ZO + 0.032]));
  }
  merged(geoms, M.paintDark, { parent: g2 });
  rod([-sx * 0.2, y, z], [sx * 0.025, y, z], 0.011, M.steelRaw, { seg: 14, parent: g2 });
  const hx = -sx * 0.1, yl = y - 0.09;
  rod([hx, y, z], [hx, yl, z], 0.009, M.steelRaw, { seg: 10, parent: g2 });
  rod([hx, yl, z], [hx, yl, z + 0.03], 0.009, M.steelRaw, { seg: 10, parent: g2 });
  mesh(new THREE.SphereGeometry(0.014, 12, 8), M.paintRed, { pos: [hx, yl, z + 0.035], parent: g2 });
  cylinder(0.004, 0.06, M.steelMachined, { pos: [-sx * 0.06, y, z], seg: 8, parent: g2 }); // zawleczka
  return g;
}

export const dropSideBuilders = {
  burta_opuszczana: buildDropSide,
  zawias_burty_opuszczanej: buildDropSideHinge,
  zamkniecie_burty_opuszczanej: buildDropSideLock,
};
