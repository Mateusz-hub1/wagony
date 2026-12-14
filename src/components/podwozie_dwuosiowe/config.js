// Podwozie wagonu dwuosiowego – parametry wspólne dla wszystkich części modułu.
// Układ wagonu: x wzdłuż (0 = środek), y w górę (0 = główka szyny), z w poprzek.
//
// Parametry ustawia wagon w węźle "podwozie" (data/<seria>.json), np.:
//   "param": { "rozstaw_osi": 6.0, "y_ostojnicy": 0.95,
//              "resor": { "dlugosc": 1.2, "piora": 8 } }
// Części odczytują je przez inheritedParam (bliższy przodek ma pierwszeństwo).
import { inheritedParam } from '../../lib/geom.js';
import { WHEEL_R, JOURNAL_Z } from '../y25/wheelset.js';
import { GUIDE } from '../y25/axlebox.js';

export const DEFAULTS = {
  rozstaw_osi: 6.0,      // [m] – wagon podaje wartość ze źródeł
  srednica_kol: 0.92,    // [m] – zestaw kołowy z modułu Y25 ma koła Ø920 (inna średnica nie jest obsługiwana)
  y_ostojnicy: 0.95,     // spód ostojnicy (mocowanie wideł i wsporników resoru) – SZACUNKOWE, wagon podaje swoje
  // resor piórowy – SZACUNKOWE (typowy resor wagonu dwuosiowego), do sprawdzenia z kartą UIC 517
  resor: { dlugosc: 1.2, piora: 8, szerokosc: 0.12, grubosc: 0.016, strzalka: 0.05 },
};

export function pcfg(node) {
  const p = inheritedParam(node);
  const c = { ...DEFAULTS, ...pick(p), resor: { ...DEFAULTS.resor, ...(p.resor ?? {}) } };
  if (Math.abs(c.srednica_kol - 0.92) > 1e-6) console.warn(`[model] ${node?.path}: średnica kół ${c.srednica_kol} m – zestaw kołowy ma tylko Ø920`);
  return c;
}
const pick = (p) => Object.fromEntries(Object.keys(DEFAULTS).filter((k) => k !== 'resor' && p[k] !== undefined).map((k) => [k, p[k]]));

// Wymiary pochodne (w układzie zespołu osi: początek nad środkiem osi na główce szyny)
export const R = WHEEL_R;
export const BOX_Z = JOURNAL_Z;                    // środek maźnicy w poprzek
export const SEAT_Y = R + GUIDE.seatTop;           // góra gniazda obejmy resoru (spód obejmy)
export const SPRING_Z = BOX_Z + GUIDE.seatZ;       // oś resoru w poprzek
export const LEG_Z = BOX_Z + GUIDE.legZ;           // płaszczyzna ramion wideł
// Belka hamulcowa osi: od strony środka wagonu, jak w wózku Y25 (klocek na okręgu tocznym)
export const BEAM_OFF = 0.56;                      // oś belki od osi zestawu – SZACUNKOWE
export const LEVER_TOP_Y = 0.78;                   // górny punkt dźwigni belki (cięgło od hamulca wagonu) – SZACUNKOWE
export const LEVER_X = -0.15;                      // dźwignia belki względem osi belki – SZACUNKOWE

// Grubość pakietu piór i położenia pomocnicze resoru (układ resoru: początek na górze gniazda)
export function springGeo(r) {
  const y0 = 0.026;                                  // spód najniższego pióra (czop + dno obejmy)
  const lens = [];
  for (let k = 0; k < r.piora; k++) lens.push(r.dlugosc * (0.25 + (0.75 * (k + 1)) / r.piora));
  const half = r.dlugosc / 2;
  const camber = (x) => r.strzalka * (x / half) ** 2; // pióra wygięte do góry na końcach (pod obciążeniem)
  const top = y0 + r.piora * r.grubosc;              // góra pióra głównego w środku
  return { y0, lens, half, camber, top, endBottom: top - r.grubosc + r.strzalka, endTop: top + r.strzalka };
}

// Punkty zawieszenia dwuogniwowego na końcu resoru (układ resoru, koniec +x)
export function linkGeo(r) {
  const s = springGeo(r);
  const xc = s.half - 0.03;               // oś ogniw (tuż przed końcem pióra głównego)
  const bar = 0.014;                      // promień pręta ogniwa – SZACUNKOWE
  const stoneTop = s.endTop + 0.025;      // kamień na końcu pióra głównego
  const upTop = stoneTop + bar;           // ogniwo górne: pręt górny (nad kamieniem)
  const upBot = s.endBottom - 0.048;      // ogniwo górne: pręt dolny (pod piórem, w ogniwie dolnym)
  const loTop = upBot + 2 * bar;          // ogniwo dolne: pręt górny (opiera się na pręcie dolnym ogniwa górnego)
  const loBot = loTop - 0.14;             // ogniwo dolne: pręt dolny
  const pinY = loBot + bar + 0.02;        // sworzeń wspornika (leży na pręcie dolnym ogniwa dolnego)
  const upHalfZ = r.szerokosc / 2 + 0.01; // wewnętrzna połowa szerokości ogniwa górnego
  return { xc, bar, stoneTop, upTop, upBot, loTop, loBot, pinY, upHalfZ, cheekZ: [upHalfZ + 2 * bar + 0.012, upHalfZ + 2 * bar + 0.028] };
}
