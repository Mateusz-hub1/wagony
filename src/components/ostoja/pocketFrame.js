// Wspólne bryły ostoi wagonów kieszeniowych (etap 18, Sdggmrs): ostojnica – skrzynkowa belka
// boczna, nad wózkami płytka, wzdłuż kieszeni głęboka (dno kieszeni wisi między ostojnicami),
// z obniżeniami górnego pasa w miejscach chwytaków dźwigu (Wikipedia de, Taschenwagen: „obniżone
// krawędzie chwytne”). Belka czołowa, belka skrętowa i odcinki belki środkowej – z modułu
// hopperFrame.js (te same bryły co w wagonach lejowych).
// Wagon dodaje je do swoich builderów:
//   ...pocketFrameBuilders({ x0, x1, kieszen, half, pivot, sillFrom, … }, '<seria>')
// i dostaje typy ostojnica_<seria>, belka_czolowa_<seria>, belka_skretowa_<seria>, belka_srodkowa_<seria>.
// c: { x0, x1        – końce ostojnicy w układzie członu / wagonu [m]
//      kieszen       – [xa, xb] zakres głębokiej części (wzdłuż kieszeni) [m]
//      przejscie     – długość skosu między częścią płytką a głęboką [m]
//      y_gora        – wierzch ostojnicy [m], y_konce – spód nad wózkami [m], y_kieszen – spód wzdłuż kieszeni [m]
//      SOLE_Z        – zewnętrzna ściana ostojnicy [m], szer – szerokość skrzynki [m]
//      chwyty        – [x, …] środki obniżeń pasa górnego (chwytaki dźwigu) [m], dl_chwytu, gl_chwytu
//      half, pivot, sillFrom, UF_TOP, UF_BOT, BUF_Y, BUF_Z, SILL_BOT, SILL_TOP – jak w hopperFrame.js }
// Ostojnica strony −z: param.strona = −1 w jej węźle (lustro w poprzek, bez obrotu – kieszeń nie musi
// być symetryczna względem środka członu). Wszystkie wymiary profili – SZACUNKOWE.
import { M, part, mesh, merged, boxGeom, beamGeom, weld, plateGeom } from '../../lib/geom.js';
import { hopperFrameBuilders } from './hopperFrame.js';

const DEF = {
  przejscie: 0.8, y_gora: 1.135, y_konce: 0.82, y_kieszen: 0.2, SOLE_Z: 1.45, szer: 0.3,
  chwyty: [], dl_chwytu: 0.7, gl_chwytu: 0.08,
};
const T = 0.012; // grubość środników i pasów – SZACUNKOWE

export function pocketFrameBuilders(c0, suf) {
  const c = { ...DEF, ...c0 };
  const { x0, x1, kieszen: [ka, kb], przejscie: tr, y_gora: yt, y_konce: ye, y_kieszen: yk, SOLE_Z: zo, szer } = c;
  const P = M.paintBody;
  // spód ostojnicy wzdłuż x (łamana): płytko nad wózkami, skos, głęboko wzdłuż kieszeni
  const bottom = [[x0, ye], [ka - tr, ye], [ka, yk], [kb, yk], [kb + tr, ye], [x1, ye]];
  // przedziały pasa górnego z obniżeniami w miejscach chwytaków
  const notches = c.chwyty.map((x) => [x - c.dl_chwytu / 2, x + c.dl_chwytu / 2]).sort((a, b) => a[0] - b[0]);

  function buildSoleBar(node) {
    const g = part('ostojnica');
    const sd = node?.param?.strona ?? 1;
    const zz = (a, b) => (sd > 0 ? [a, b] : [-b, -a]); // zakres z dla strony
    // obrys środnika (x, y): góra z obniżeniami, dół wg łamanej
    const top = [[x1, yt]];
    for (const [a, b] of notches.slice().reverse()) top.push([b, yt], [b - 0.05, yt - c.gl_chwytu], [a + 0.05, yt - c.gl_chwytu], [a, yt]);
    top.push([x0, yt]);
    const outline = [...bottom, ...top];
    const xy = (u, v, w) => [u, v, w];
    mesh(plateGeom(outline, ...zz(zo - T, zo), xy), P, { parent: g });                 // środnik zewnętrzny
    mesh(plateGeom(outline, ...zz(zo - szer, zo - szer + T), xy), P, { parent: g });   // środnik wewnętrzny
    // pas dolny wzdłuż łamanej
    const fl = [];
    for (let i = 0; i < bottom.length - 1; i++) {
      const [[xa, ya], [xb, yb]] = [bottom[i], bottom[i + 1]];
      fl.push(beamGeom([xa, ya + T / 2, sd * (zo - szer / 2)], [xb, yb + T / 2, sd * (zo - szer / 2)], T, szer));
    }
    merged(fl.map((q) => (q.index ? q.toNonIndexed() : q)), P, { parent: g });
    // pas górny (przerwany w obniżeniach – tam niższa półka)
    const tops = [];
    let x = x0;
    for (const [a, b] of notches) { if (a > x) tops.push([x, a]); x = b; }
    if (x < x1) tops.push([x, x1]);
    const tf = tops.map(([a, b]) => boxGeom(b - a, T, szer + 0.02, [(a + b) / 2, yt - T / 2, sd * (zo - szer / 2)], 0.003));
    for (const [a, b] of notches) tf.push(boxGeom(b - a - 0.1, T, szer + 0.02, [(a + b) / 2, yt - c.gl_chwytu - T / 2, sd * (zo - szer / 2)], 0.003));
    merged(tf, P, { parent: g });
    // przepony co ok. 1 m wewnątrz skrzynki
    const dia = [];
    for (let xx = x0 + 0.5; xx < x1 - 0.3; xx += 1.0) {
      const yb = ybAt(xx);
      dia.push(boxGeom(0.01, yt - yb - 2 * T, szer - 2 * T, [xx, (yt + yb) / 2, sd * (zo - szer / 2)]));
    }
    merged(dia, P, { parent: g });
    weld([x0 + 0.05, yt + 0.002, sd * (zo - szer - 0.002)], [x1 - 0.05, yt + 0.002, sd * (zo - szer - 0.002)], 0.005, { parent: g });
    return g;
  }
  function ybAt(x) {
    for (let i = 0; i < bottom.length - 1; i++) {
      const [[xa, ya], [xb, yb]] = [bottom[i], bottom[i + 1]];
      if (x >= xa && x <= xb) return ya + ((yb - ya) * (x - xa)) / Math.max(1e-6, xb - xa);
    }
    return ye;
  }

  // belka czołowa na całą szerokość, belka skrętowa do wewnętrznego środnika ostojnicy
  const hf = hopperFrameBuilders({ ...c, SOLE_Z: zo, BOLSTER_Z: zo - szer }, suf);
  return { ...hf, [`ostojnica_${suf}`]: buildSoleBar };
}
