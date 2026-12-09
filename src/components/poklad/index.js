// Wspólne pokłady wagonów do przewozu samochodów (etap 18, Hccrrs) – typy w data/components/poklad.json:
//   poklad_dolny / poklad_gorny – pokład z blachy (z przetłoczeniami przeciwpoślizgowymi) z listwami
//                   z otworami na kliny pod koła i krawężnikami prowadzącymi wzdłuż boków; wysokość
//                   zmienia się wzdłuż wagonu (np. niżej między wózkami, wyżej nad wózkami – profil)
//   najazd        – pomost przejazdowy (klapa) na końcu pokładu: łączy pokłady sąsiednich członów
//                   albo wagonów; podnoszony i zabezpieczany na czas jazdy, „Otwórz” opuszcza go
//   slupy_pokladu – słupy z wspornikami, na których leży pokład górny
//
// Wg GCU (Zał. 9 usterki 6.6.5.1–6.6.5.10, Zał. 10 pkt 6.47–6.49): pokład górny leży na
// wspornikach i jest zabezpieczony (wskaźnik zabezpieczenia), pomosty przejazdowe i klapy końcowe
// podnoszone i zabezpieczone, kliny pod koła i listwy prowadzące na miejscu. DB Cargo (Hccrrs 332):
// kliny pod koła 48 szt., wysokość 110 mm; podłoga ze sklejki 30 mm z powłoką przeciwpoślizgową
// (pokład dolny). Wymiary profili i blach – SZACUNKOWE.
//
// Pokład – układ wagonu / członu (x wzdłuż, y na główce szyny = 0, z w poprzek); param.poklad:
//   profil    – [[x, y], …] wierzch pokładu w osi wagonu wzdłuż x (łamana, od −x do +x) [m]
//   szerokosc – szerokość pokładu [m]
//   luk       – wzniesienie środka nad krawędziami w przekroju (pokład wypukły) [m], domyślnie 0
//   grubosc   – grubość pokładu [m]; material – "sklejka" albo "blacha"
//   listwy    – odległość listew z otworami na kliny od osi [m] (dwie listwy), [] – bez listew
// Najazd – układ lokalny: oś zawiasu na końcu pokładu, x wzdłuż wagonu (+x = poza pokład), y w górę;
//   zbudowany w położeniu podniesionym (pionowo, do góry); gniazdo wagonu: removeRot [0, 0, −π/2]
//   na końcu +x (dla końca −x obrót gniazda [0, π, 0]); param.najazd: { dlugosc, szerokosc }.
// Słupy – układ wagonu; param.slupy: { x: [..], z – odległość od osi [m], y0, y1 – dół i góra [m],
//   wspornik – y wierzchu wspornika (spód pokładu górnego) [m] }.
import { M, part, mesh, box, merged, boxGeom, cylGeom, plateGeom } from '../../lib/geom.js';

const DEF_DECK = { profil: [[-6, 1.2], [6, 1.2]], szerokosc: 2.8, luk: 0, grubosc: 0.03, material: 'blacha', listwy: [0.65] };
const DEF_RAMP = { dlugosc: 0.7, szerokosc: 2.5 };
const DEF_POST = { x: [], z: 1.4, y0: 1.2, y1: 3.0, wspornik: 2.5 };

function chain(node, key, def) {
  const list = [];
  for (let n = node; n; n = n.parent) if (n.param?.[key]) list.unshift(n.param[key]);
  return Object.assign({ ...def }, ...list);
}
const alongX = (u, v, w) => [w, v, u];
// Wysokość wierzchu w osi w punkcie x (łamana profilu)
function profY(pr, x) {
  if (x <= pr[0][0]) return pr[0][1];
  for (let i = 0; i < pr.length - 1; i++) {
    const [[xa, ya], [xb, yb]] = [pr[i], pr[i + 1]];
    if (x <= xb) return ya + ((yb - ya) * (x - xa)) / Math.max(1e-6, xb - xa);
  }
  return pr.at(-1)[1];
}
// Pas o przekroju (z, y) wyciągnięty wzdłuż odcinka profilu: geometria w położeniu płaskim,
// potem wierzchołki podniesione o wysokość profilu w danym x
function alongProfile(section, xa, xb, ya, yb) {
  const geo = plateGeom(section, xa, xb, alongX);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), k = (x - xa) / Math.max(1e-6, xb - xa);
    p.setY(i, p.getY(i) + ya + (yb - ya) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------- Pokład ----------

export function buildDeck(node) {
  const g = part(node.typ);
  const p = chain(node, 'poklad', DEF_DECK);
  const W = p.szerokosc / 2, t = p.grubosc, pr = p.profil;
  const arch = (z) => p.luk * (1 - (z / W) ** 2);
  // przekrój pokładu (z, y) względem wierzchu w osi
  const N = 12, topS = [], botS = [];
  for (let i = 0; i <= N; i++) { const z = -W + (2 * W * i) / N; topS.push([z, arch(z) - p.luk]); botS.push([z, arch(z) - p.luk - t]); }
  const sec = [...topS, ...botS.reverse()];
  const plates = [], beams = [], rails = [], holes = [];
  for (let i = 0; i < pr.length - 1; i++) {
    const [[xa, ya], [xb, yb]] = [pr[i], pr[i + 1]];
    plates.push(alongProfile(sec, xa, xb, ya, yb));
    // podłużnice pod pokładem przy krawędziach (kątowniki) – w osi wysokości krawędzi
    for (const s of [1, -1]) beams.push(alongProfile([[s * (W - 0.01), -p.luk - t], [s * (W - 0.09), -p.luk - t], [s * (W - 0.09), -p.luk - t - 0.08], [s * (W - 0.01), -p.luk - t - 0.08]], xa, xb, ya, yb));
    // krawężniki prowadzące wzdłuż boków (koła nie zjeżdżają z pokładu)
    for (const s of [1, -1]) rails.push(alongProfile([[s * (W - 0.01), -p.luk], [s * (W - 0.05), -p.luk], [s * (W - 0.05), -p.luk + 0.08], [s * (W - 0.01), -p.luk + 0.08]], xa, xb, ya, yb));
  }
  // listwy z otworami na kliny pod koła (co 0,1 m otwór – ciemny prostokąt)
  const x0 = pr[0][0], x1 = pr.at(-1)[0];
  for (const zl of p.listwy) for (const s of [1, -1]) {
    const z = s * zl;
    for (let i = 0; i < pr.length - 1; i++) {
      const [[xa, ya], [xb, yb]] = [pr[i], pr[i + 1]];
      rails.push(alongProfile([[z - 0.04, arch(z) - p.luk], [z + 0.04, arch(z) - p.luk], [z + 0.04, arch(z) - p.luk + 0.006], [z - 0.04, arch(z) - p.luk + 0.006]], xa + 0.05, xb - 0.05, ya, yb));
    }
    for (let x = x0 + 0.2; x < x1 - 0.15; x += 0.1) holes.push(boxGeom(0.05, 0.002, 0.03, [x, profY(pr, x) + arch(z) - p.luk + 0.0062, z]));
  }
  merged(plates, p.material === 'sklejka' ? M.wood : M.steelRaw, { parent: g });
  merged(beams, M.paintDark, { parent: g });
  merged(rails, M.paintDark, { parent: g });
  if (holes.length) merged(holes, M.rubber, { parent: g });
  return g;
}

// ---------- Najazd (pomost przejazdowy) ----------
// Blacha z przetłoczeniami i żebrami od spodu, zawiasy na osi, uchwyt; w położeniu podniesionym
// stoi pionowo nad zawiasem (płaszczyzna x = 0, żebra od strony −x – od pokładu).
export function buildRamp(node) {
  const g = part('najazd');
  const p = chain(node, 'najazd', DEF_RAMP);
  const L = p.dlugosc, W = p.szerokosc / 2;
  box(0.012, L, 2 * W, M.steelRaw, { pos: [0.006, L / 2, 0], r: 0.003, parent: g });
  const ribs = [];
  for (const z of [-W + 0.1, -W / 2, 0, W / 2, W - 0.1]) ribs.push(boxGeom(0.05, L - 0.06, 0.01, [-0.025, L / 2, z]));
  merged(ribs, M.paintDark, { parent: g });
  // zawiasy na osi
  for (const z of [-W + 0.25, 0, W - 0.25]) mesh(cylGeom(0.02, 0.16, { axis: 'z', seg: 14 }), M.steelMachined, { pos: [0, 0, z], parent: g });
  // uchwyt i zatrzask (czerwony) do zabezpieczenia w położeniu podniesionym
  box(0.03, 0.04, 0.2, M.paintRed, { pos: [-0.02, L - 0.08, W - 0.3], r: 0.006, parent: g });
  return g;
}

// ---------- Słupy pokładu górnego ----------

export function buildDeckPosts(node) {
  const g = part('slupy_pokladu');
  const p = chain(node, 'slupy', DEF_POST);
  const posts = [], brackets = [];
  for (const x of p.x) for (const s of [1, -1]) {
    const z = s * p.z;
    posts.push(boxGeom(0.12, p.y1 - p.y0, 0.08, [x, (p.y0 + p.y1) / 2, z], 0.005));
    // wspornik pokładu górnego (półka do środka wagonu) z żebrem
    brackets.push(boxGeom(0.2, 0.02, 0.14, [x, p.wspornik - 0.01, z - s * 0.11], 0.003));
    brackets.push(boxGeom(0.012, 0.12, 0.12, [x, p.wspornik - 0.08, z - s * 0.1]));
  }
  merged(posts, M.paintDark, { parent: g });
  merged(brackets, M.paintDark, { parent: g });
  // wskaźniki zabezpieczenia pokładu (czerwone) przy pierwszym słupie
  if (p.x.length) for (const s of [1, -1]) box(0.03, 0.08, 0.02, M.paintRed, { pos: [p.x[0] + 0.08, p.wspornik + 0.05, s * (p.z - 0.05)], r: 0.004, parent: g });
  return g;
}

export const deckBuilders = {
  poklad_dolny: buildDeck,
  poklad_gorny: buildDeck,
  najazd: buildRamp,
  slupy_pokladu: buildDeckPosts,
};
