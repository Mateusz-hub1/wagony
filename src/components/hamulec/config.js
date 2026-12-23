// Hamulec zespolony – parametry i rozmieszczenie elementów pod ostoją.
// Wszystkie części hamulca (poza tymi z własnym układem lokalnym) są budowane od razu
// w układzie WAGONU: x wzdłuż (0 = środek), y w górę (0 = główka szyny), z w poprzek.
// Parametry przychodzą z JSON wagonu: "param": { "dlugosc": ..., "x_wozka": ..., "hamulec_reczny": true, "uklad": { ... } }.
// Położenia elementów – SZACUNKOWE (układ typowy, do sprawdzenia na wagonie).
// "uklad" (opcjonalny) nadpisuje wybrane położenia z layout(), np. gdy pod środkiem wagonu
// są leje (Fals): { "cyl": [x, y, z], "valve": [...], "reservoir": [...], "hb": { "wheel": [...] } }.
// Klucze jak w layout() poniżej; "hb" jest łączony pole po polu (pola hamulca postojowego
// obsługiwanego z ziemi – patrz opis w handbrakeGround.js).
import { THREE, rodGeom } from '../../lib/geom.js';
import { LEVER_ROD_END } from '../y25/brake.js';
import { BEAM_OFF, LEVER_X, LEVER_TOP_Y, LEG_Z } from '../podwozie_dwuosiowe/config.js';

export const DEFAULTS = {
  dlugosc: 12.8,          // odległość między licami belek czołowych [m]
  x_wozka: 4.5,           // pół rozstawu czopów skrętu [m]
  hamulec_reczny: true,   // czy wagon ma hamulec ręczny
  // Człon wagonu przegubowego (np. Sggrss) – hamulec jednego członu, w układzie członu:
  koniec_2: 'czolo',      // "czolo" (belka czołowa z kurkiem i sprzęgiem) albo "przegub"
                          //   (przewód główny kończy się przy przegubie; wagon dodaje
                          //   "bez": ["kurek_koncowy_2", "sprzeg_hamulcowy_2"])
  x_konca_2: null,        // odległość końca 2 od środka [m] (domyślnie dlugosc / 2)
  x_wozka_2: null,        // odległość wózka 2 od środka [m] (domyślnie x_wozka)
  ciegla_wozek_2: true,   // false: bez cięgien do wózka 2 (np. wózek środkowy hamowany przez drugi człon)
};

// Parametry hamulca: szukamy w górę drzewa węzła z param.dlugosc (to węzeł "hamulec" w wagonie)
export function cfg(node) {
  for (let n = node; n; n = n.parent) if (n.param?.dlugosc) return { ...DEFAULTS, ...n.param };
  return { ...DEFAULTS };
}

// Czy hamulec wagonu ma daną część (wagon może ją pominąć w JSON przez "bez", np. przestawiacz
// próżny/ładowny przy samoczynnej regulacji siły hamowania) – dla części, które się z nią łączą
export function hasPart(node, id) {
  for (let n = node; n; n = n.parent) if (n.typ === 'hamulec') return (n.children ?? []).some((ch) => ch.id === id);
  return true;
}

// Rozmieszczenie elementów (wszystko w metrach, w układzie wagonu)
export function layout(c) {
  const L = c.dlugosc / 2;
  const L2 = c.x_konca_2 ?? L;
  const xw2 = c.x_wozka_2 ?? c.x_wozka;
  const base = {
    L, L2,
    przegub2: c.koniec_2 === 'przegub',
    ciegla2: c.ciegla_wozek_2 !== false,
    pipeY: 0.93, pipeZ: 0.32,                // przewód główny
    cock: [L + 0.03, 0.8, 0.32],             // kurek końcowy (koniec 1; koniec 2 symetrycznie względem środka)
    valve: [-0.7, 0.86, 0.6],                // zawór rozrządczy (valveMountY – góra wspornika, domyślnie y + 0,3)
    reservoir: [-1.9, 0.82, 0.72], resR: 0.2, resLen: 0.9, // zbiornik pomocniczy (oś wzdłuż x)
    cyl: [0.3, 0.82, 0.62], cylR: 0.203, cylLen: 0.45,     // cylinder hamulcowy: środek tylnej pokrywy, oś +x
    loadValve: [-0.25, 0.86, 1.0],           // przestawiacz próżny/ładowny
    release: [-1.25, 0.86, 0.72],            // luzownik (na przewodzie do zbiornika)
    leverY: 0.82,
    lever1X: 1.3,                            // dźwignia cylindrowa
    lever2X: 0.05,                           // dźwignia stała (za cylindrem)
    leverZ: [0.3, 1.0],                      // zakres dźwigni w poprzek
    rodZ: 0.95,                              // punkt cięgien do wózków na dźwigniach
    slackX: [1.55, 2.65],                    // nastawiacz skoku tłoka (od–do po x)
    via1: [c.x_wozka - 1.2, 0.66, 0.1],      // punkt pośredni cięgła nad osią zestawu kołowego
    via2: [-(xw2 - 1.2), 0.66, 0.1],
    bogie1: [c.x_wozka + LEVER_ROD_END[0], LEVER_ROD_END[1], LEVER_ROD_END[2]],
    bogie2: [-(xw2 + LEVER_ROD_END[0]), LEVER_ROD_END[1], -LEVER_ROD_END[2]],
    // hamulec ręczny na końcu 2; rodX – załamanie cięgła pod belką czołową (domyślnie przy końcu 2)
    hb: {
      wheel: [-(L + 0.12), 1.65, -0.5], gear: [-(L + 0.07), 1.0, -0.5], leverZ: 0.45, rodY: 0.8, rodX: -(L - 0.25),
      // wariant „obsługiwany z ziemi” (typ hamulec_reczny_z_ziemi, handbrakeGround.js) – SZACUNKOWE;
      // wagon musi podać kolo i ostojnica_z (oraz wspornik_y / polka / wal_y zależnie od mocowania)
      mocowanie: 'wspornik', R: 0.2, szprychy: 4, wieniec_r: 0.014, szprycha_r: 0.01, piasta_r: 0.035,
      rekojesc: true, srodnik_t: 0.012, walek_wysun: 0.05, kolano_y: 0.78,
    },
    mountY: 1.05,                            // wysokość mocowania wsporników do ostoi (spód poprzecznic)
    sideZ: 1.46,                             // dźwignia przestawiacza wyprowadzona za ostojnicę
    plateZ: 1.402,                           // tabliczka próżny/ładowny na zewnętrznej ścianie ostojnicy (Eaos)
    pipeHangersX: [-3.3, -2.0, -0.7, 0.7, 2.0, 3.3, 5.45, -5.45], // wieszaki przewodu głównego (pod poprzecznicami Eaos)
  };
  // Wagon dwuosiowy (param.rozstaw_osi): bez wózków – cięgła biegną do dźwigni belek hamulcowych
  // obu osi (src/components/podwozie_dwuosiowe), układ zwarty między osiami – SZACUNKOWE.
  if (c.rozstaw_osi) Object.assign(base, twoAxle(c));
  // nadpisania z wagonu (param.uklad)
  const u = c.uklad ?? {};
  return { ...base, ...u, hb: { ...base.hb, ...(u.hb ?? {}) } };
}

// Położenia hamulca wagonu dwuosiowego. Punkt końcowy cięgła = górny sworzeń dźwigni belki hamulcowej
// (oś belki BEAM_OFF od osi zestawu w stronę środka, dźwignia LEVER_X od osi belki).
function twoAxle(c) {
  const xl = c.rozstaw_osi / 2 - BEAM_OFF + LEVER_X; // dźwignia belki osi 1
  const end = [xl, LEVER_TOP_Y, 0];
  return {
    cyl: [-0.25, 0.82, 0.62],
    lever1X: 0.65, lever2X: -0.45,
    slackX: [0.85, xl - 0.4],
    via1: [xl - 0.3, 0.8, 0.45],
    via2: [-(xl - 0.3), 0.8, 0.45],
    bogie1: end,
    bogie2: [-xl, LEVER_TOP_Y, 0],
    // zawór, zbiornik i luzownik po drugiej stronie osi wagonu niż cięgła
    valve: [-0.7, 0.86, -0.45],
    reservoir: [-(xl - 0.5), 0.82, -0.62],
    release: [-(xl - 0.5) + 0.65, 0.86, -0.7],
    // przestawiacz próżny/ładowny przy zaworze, po stronie cięgien, wewnątrz ostojnicy; dźwignia
    // przez środnik ostojnicy na bok wagonu, tabliczka na zewnętrznej ścianie środnika (ostojnica nad
    // ramionami wideł – LEG_Z, ostoja/twoAxleFrame.js; blacha 12 mm)
    loadValve: [-0.7, 0.9, 0.6],
    plateZ: LEG_Z + 0.006 + 0.002,
    // wieszaki przewodu głównego pod zwykłymi poprzecznicami ostoi dwuosiowej (ostoja/twoAxleFrame.js, crossX)
    pipeHangersX: [-(0.7 + xl - LEVER_X) / 2, -0.7, 0.7, (0.7 + xl - LEVER_X) / 2],
  };
}

// Rura po łamanej: odcinki + kulki w załamaniach (do połączenia przez merged)
export function pipeGeoms(points, r, seg = 12) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) out.push(rodGeom(points[i], points[i + 1], r, seg));
  for (let i = 1; i < points.length - 1; i++) {
    const s = new THREE.SphereGeometry(r, seg, 8);
    s.translate(...points[i]);
    out.push(s);
  }
  return out;
}

// Punkt na odcinku a–b dla danego x (do ustawiania nastawiacza na linii cięgła)
export function atX(a, b, x) {
  const t = (x - a[0]) / (b[0] - a[0]);
  return a.map((v, i) => v + (b[i] - v) * t);
}
