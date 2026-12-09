// Sprzęg stały członów (etap 18, Hccrrs): drążek sprzęgowy łączący dwa człony jednostki
// (krótkie sprzęgnięcie, bez haka i sprzęgu śrubowego), typy w data/components/ciegla_zderzaki.json:
//   sprzeg_staly        – zespół: drążek i dwie obudowy (po jednej na belce czołowej każdego członu)
//   drazek_sprzegowy    – drążek z okami na obu końcach i sworzniami z zawleczkami
//   obudowa_drazka      – obudowa z amortyzatorem (zespół sprężyn) przyspawana do belki czołowej
// Wg GCU (Zał. 9 usterka 5.8.1, Zał. 10 pkt 5.15): drążek nie może być złamany ani pęknięty,
// tuleje, sworznie i zawleczki nie mogą być złamane ani brakujące.
// Układ: początek w połowie odstępu między licami belek czołowych członów, na wysokości osi
// drążka; x wzdłuż wagonu. param.sprzeg: { odstep – odległość lic belek czołowych [m] }.
// Wymiary – SZACUNKOWE (brak publicznych rysunków).
import { M, part, slot, mesh, box, merged, boxGeom, cylGeom, inheritedParam } from '../../lib/geom.js';

const DEF = { odstep: 0.64 };
const HOUSING = 0.32; // długość obudowy od lica belki do środka (wzdłuż x) – SZACUNKOWE

export function buildPermanentCoupling(node) {
  const g = part('sprzeg_staly');
  const { sprzeg: p = DEF } = inheritedParam(node, { sprzeg: DEF });
  const h = p.odstep / 2;
  for (const ch of node.children) {
    if (ch.typ === 'obudowa_drazka') {
      const s = ch.param?.strona ?? 1;
      slot(g, ch.id, { pos: [s * h, 0, 0], rot: [0, s > 0 ? 0 : Math.PI, 0], explode: [s * 0.4, 0, 0] });
    } else slot(g, ch.id, { explode: [0, 0.35, 0] });
  }
  return g;
}

// Drążek: płaskownik z okami na końcach (sworznie pionowe w obudowach)
export function buildDrawbar(node) {
  const g = part('drazek_sprzegowy');
  const { sprzeg: p = DEF } = inheritedParam(node, { sprzeg: DEF });
  const L = p.odstep + 2 * (HOUSING - 0.1); // od sworznia do sworznia
  box(L - 0.16, 0.08, 0.1, M.paintDark, { pos: [0, 0, 0], r: 0.01, parent: g });
  for (const s of [1, -1]) {
    mesh(cylGeom(0.075, 0.08, { seg: 28 }), M.paintDark, { pos: [s * L / 2, 0, 0], parent: g });          // oko
    mesh(cylGeom(0.035, 0.2, { seg: 18 }), M.steelMachined, { pos: [s * L / 2, 0, 0], parent: g });       // sworzeń
    mesh(cylGeom(0.05, 0.015, { seg: 18 }), M.steelMachined, { pos: [s * L / 2, 0.105, 0], parent: g });  // podkładka
    box(0.01, 0.01, 0.07, M.steelRaw, { pos: [s * L / 2, -0.11, 0], parent: g });                         // zawleczka
  }
  return g;
}

// Obudowa: skrzynka z kołnierzem do belki czołowej, w środku zespół sprężyn (widoczne przez okno)
// Układ: początek na licu belki czołowej członu, +x w stronę drugiego członu (obudowa leży w −x).
export function buildDrawbarHousing() {
  const g = part('obudowa_drazka');
  const P = M.paintDark;
  box(0.03, 0.3, 0.36, P, { pos: [-0.015, 0, 0], r: 0.004, parent: g });                        // kołnierz
  merged([
    boxGeom(HOUSING, 0.02, 0.24, [-HOUSING / 2 + 0.06, 0.12, 0], 0.003),                       // płyta górna
    boxGeom(HOUSING, 0.02, 0.24, [-HOUSING / 2 + 0.06, -0.12, 0], 0.003),                      // płyta dolna
    boxGeom(HOUSING, 0.22, 0.015, [-HOUSING / 2 + 0.06, 0, 0.115], 0.003),
    boxGeom(HOUSING, 0.22, 0.015, [-HOUSING / 2 + 0.06, 0, -0.115], 0.003),
  ], P, { parent: g });
  // sprężyny pierścieniowe (amortyzator) w obudowie
  for (let i = 0; i < 4; i++) mesh(cylGeom(0.07, 0.035, { axis: 'x', seg: 20 }), M.steelRaw, { pos: [-0.25 + i * 0.04, 0, 0], parent: g });
  return g;
}

export const drawbarBuilders = {
  sprzeg_staly: buildPermanentCoupling,
  drazek_sprzegowy: buildDrawbar,
  obudowa_drazka: buildDrawbarHousing,
};
