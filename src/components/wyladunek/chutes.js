// Wspólne zsuwnie i zamknięcia wyładunku sterowanego (etap 16):
//   Facns – wysyp pod wagon / obok toru (zsuwnie stałe z zasuwami obrotowymi, zsuwnie ruchome),
//   Faccpp – dozowany wysyp na tor: zsuwnie środkowe (między szyny) i boczne (na zewnątrz toru),
//            zamknięcia segmentowe sterowane pneumatycznie.
// Klucz = "typ" części w data/components/wyladunek.json.
//
// Zsuwnia (typ "zsuwnia") – układ lokalny: początek w środku górnego otworu (pod lejem),
// y w górę (zsuwnia idzie w dół), +z = na zewnątrz wagonu (dla drugiej strony gniazdo z obrotem
// [0, Math.PI, 0]). Parametry (param węzła zsuwni, dziedziczone):
//   polozenie – "pod_wagon" | "srodkowa" | "boczna" (ustawia wartości domyślne poniżej)
//   gora      – [dł. wzdłuż x, szer. w poprzek z] górnego otworu [m]
//   dol       – [dł. x, szer. z] wylotu [m]
//   wysokosc  – wysokość zsuwni [m]
//   wysuniecie – przesunięcie środka wylotu w +z względem środka otworu górnego [m]
//   kat_otwarcia – kąt otwarcia zamknięcia [stopnie]; dodatni: dół zamknięcia odchyla się w +z
//   kat_zsuwni_ruchomej – kąt wychylenia zsuwni ruchomej [stopnie] (z położenia złożonego)
//   dlugosc_zsuwni_ruchomej – długość rynny zsuwni ruchomej [m] (domyślnie 0,45, najmniej 0,35)
//   szerokosc_zsuwni_ruchomej – szerokość rynny [m] (domyślnie szerokość wylotu + 0,04)
//   burty_zsuwni_ruchomej – wysokość burt rynny [m] (domyślnie 0,09)
//   blacha_zsuwni_ruchomej – grubość dna rynny [m] (domyślnie jak blachy zsuwni, 8 mm)
// Dzieci zsuwni (opcjonalne, gniazda wg typu):
//   zamkniecie_segmentowe – łukowa zasuwa segmentowa pod wylotem (obraca się na osi wzdłuż x)
//   zasuwa_obrotowa       – zasuwa obrotowa (bęben z wycięciem) w wylocie, z dźwignią ręczną
//   zsuwnia_ruchoma       – wychylna przedłużka zsuwni (rynna) na zawiasie przy zewnętrznej krawędzi wylotu
// Zamknięcia i zsuwnia ruchoma otwierają się przyciskiem „Otwórz” (removeRot).
//
// Napęd zamknięć (typ "naped_zamkniec") i pulpit (typ "sterowanie_dozowaniem") – w układzie
// rodzica (np. wagonu), położenie w param:
//   naped: { x0, x1, y, z – wał wzdłuż x, dzwignie: [x, ...] – dźwignie wału do zamknięć (w górę,
//            ramię GATE_ARM, x = sworzeń dźwigni zamknięcia), dzwignie_napedowe: [{ x, dl }] – dźwignie
//            w dół do tłoczyska siłownika (dl domyślnie dl_dzwigni), zamkniecia: ["zsuwnia_1/zamkniecie", …]
//            – zamknięcia połączone cięgłami (ścieżki względem rodzica napędu), reczna: true – dźwignia
//            ręczna na końcu x1 }
//   Wał, zamknięcia i siłownik jednej linii otwierają się razem: param grupa_otwierania (ten sam tekst)
//   w napędzie, siłowniku i zsuwniach – „Otwórz” na dowolnej z tych części otwiera całą linię.
//   pulpit: { poz: [x, y, z], obrot – obrót wokół y [rad], dzwignie – liczba dźwigni (zsuwni
//             lub grup zsuwni), manometr: true }
// Siłownik i przewody – istniejące typy silownik_pneumatyczny / przewody_sterujace (index.js).
// Wszystkie wymiary – SZACUNKOWE (brak publicznych rysunków).
import { THREE, M, part, slot, mesh, box, boxGeom, cylGeom, merged, plateGeom, rod, inheritedParam } from '../../lib/geom.js';

const T = 0.008; // grubość blach zsuwni – SZACUNKOWE
// Dźwignia zamknięcia segmentowego: ramię (oś obrotu → sworzeń cięgła) i odsunięcie od boku
// zamknięcia wzdłuż x. Dźwignie wału napędu do zamknięć mają to samo ramię (równoległobok –
// cięgło przesuwa się równolegle, zamknięcie obraca się o ten sam kąt co wał). SZACUNKOWE.
export const GATE_ARM = 0.1;
export const LEVER_DX = 0.07;

const PRESETS = {
  pod_wagon: { gora: [0.8, 0.6], dol: [0.6, 0.35], wysokosc: 0.45, wysuniecie: 0, kat_otwarcia: 70 },
  srodkowa: { gora: [0.7, 0.5], dol: [0.5, 0.3], wysokosc: 0.4, wysuniecie: 0, kat_otwarcia: 65 },
  boczna: { gora: [0.7, 0.45], dol: [0.5, 0.3], wysokosc: 0.45, wysuniecie: 0.35, kat_otwarcia: 65 },
};
function chuteParams(node) {
  const p = inheritedParam(node, {});
  const base = PRESETS[p.polozenie] ?? PRESETS.pod_wagon;
  return { kat_zsuwni_ruchomej: 120, ...base, ...p };
}
// Zsuwnia, do której należy część (zamknięcie, zsuwnia ruchoma)
function chuteOf(node) {
  for (let n = node; n; n = n.parent) if (n.typ === 'zsuwnia') return n;
  return node;
}
const deg = (a) => (a * Math.PI) / 180;

// Bryła o 8 narożnikach (dolny czworobok a0..a3, górny b0..b3) – płyta o dowolnym kształcie
function hexaGeom(c) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(c.flat(), 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  return ng;
}
// Ściana zsuwni między krawędzią górną (p0–p1) a dolną (q0–q1), grubość t do środka zsuwni
function wall(p0, p1, q0, q1, inward, t = T) {
  const off = (v) => [v[0] + inward[0] * t, v[1], v[2] + inward[1] * t];
  return hexaGeom([q0, q1, p1, p0, off(q0), off(q1), off(p1), off(p0)]);
}

// ---------- Zsuwnia ----------

export function buildChute(node) {
  const g = part('zsuwnia');
  const p = chuteParams(node);
  const [gx, gz] = p.gora, [dx, dzw] = p.dol, h = p.wysokosc, s = p.wysuniecie;
  const top = (xs, zs) => [xs * gx / 2, 0, zs * gz / 2];
  const bot = (xs, zs) => [xs * dx / 2, -h, s + zs * dzw / 2];
  const geoms = [
    wall(top(-1, 1), top(1, 1), bot(-1, 1), bot(1, 1), [0, -1]),     // ściana zewnętrzna (+z)
    wall(top(-1, -1), top(1, -1), bot(-1, -1), bot(1, -1), [0, 1]),  // ściana wewnętrzna (−z)
    wall(top(1, -1), top(1, 1), bot(1, -1), bot(1, 1), [-1, 0]),     // ściany czołowe
    wall(top(-1, -1), top(-1, 1), bot(-1, -1), bot(-1, 1), [1, 0]),
  ];
  merged(geoms, M.paintDark, { parent: g });
  // kołnierz górny (rama przykręcona pod lejem) i obramowanie wylotu
  const fl = [];
  for (const zs of [-1, 1]) fl.push(boxGeom(gx + 0.08, 0.015, 0.05, [0, -0.008, zs * (gz / 2 + 0.02)], 0.004));
  for (const xs of [-1, 1]) fl.push(boxGeom(0.05, 0.015, gz + 0.08, [xs * (gx / 2 + 0.02), -0.008, 0], 0.004));
  for (const zs of [-1, 1]) fl.push(boxGeom(dx + 0.03, 0.03, 0.012, [0, -h + 0.015, s + zs * (dzw / 2 + 0.006)], 0.003));
  merged(fl, M.paintDark, { parent: g });

  // gniazda dzieci wg typu
  const pivotY = -h - 0.04, R = Math.max(dzw * 0.75, 0.22);
  for (const ch of node.children) {
    if (ch.typ === 'zamkniecie_segmentowe') {
      // oś obrotu nad wylotem, łuk zasuwy domyka wylot od spodu
      slot(g, ch.id, { pos: [0, pivotY + R, s], explode: [0, -0.35, 0.25], removeRot: [-deg(p.kat_otwarcia), 0, 0] });
    } else if (ch.typ === 'zasuwa_obrotowa') {
      slot(g, ch.id, { pos: [0, -h + 0.05, s], explode: [0, -0.3, 0.3], removeRot: [-deg(p.kat_otwarcia), 0, 0] });
    } else if (ch.typ === 'zsuwnia_ruchoma') {
      // złożona wzdłuż zewnętrznej ściany zsuwni; „Otwórz” wychyla ją w dół na zewnątrz
      const vz = gz / 2 - (s + dzw / 2), vy = h;
      const a0 = Math.atan2(vz, vy) + 0.06;
      slot(g, ch.id, { pos: [0, -h, s + dzw / 2 + 0.03], rot: [a0, 0, 0], explode: [0, -0.2, 0.5], removeRot: [deg(p.kat_zsuwni_ruchomej), 0, 0] });
    } else {
      slot(g, ch.id, { explode: [0, -0.3, 0] });
    }
  }
  g.userData.zsuwnia = { R, pivotY };
  return g;
}

// ---------- Zamknięcie segmentowe ----------
// Początek: oś obrotu. Łuk o promieniu R pod osią, ramiona boczne (segmenty) do czopów,
// dźwignia do cięgna napędu nad osią.
export function buildSectorGate(node) {
  const g = part('zamkniecie_segmentowe');
  const p = chuteParams(chuteOf(node));
  const [dx, dzw] = p.dol;
  const R = Math.max(dzw * 0.75, 0.22), w = dx + 0.06;
  const half = Math.asin(Math.min(0.95, (dzw / 2 + 0.05) / R)) + 0.08; // połowa kąta łuku
  const arc = (r) => {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const a = -half + (2 * half * i) / 16;
      pts.push([r * Math.sin(a), -r * Math.cos(a)]); // (z, y)
    }
    return pts;
  };
  // blacha łukowa
  mesh(plateGeom([...arc(R + T), ...arc(R).reverse()], -w / 2, w / 2, (u, v, x) => [x, v, u]), M.paintDark, { parent: g });
  // ramiona segmentowe (trójkąty z blachy) po obu stronach
  const tri = [[0, 0], ...arc(R).filter((_, i) => i % 4 === 0)];
  const arms = [];
  for (const sx of [-1, 1]) arms.push(plateGeom(tri, sx * w / 2 - (sx > 0 ? 0.012 : 0), sx * w / 2 + (sx > 0 ? 0 : 0.012), (u, v, x) => [x, v, u]));
  merged(arms, M.paintDark, { parent: g });
  // czopy osi
  for (const sx of [-1, 1]) mesh(cylGeom(0.025, 0.06, { axis: 'x', seg: 14 }), M.steelMachined, { pos: [sx * (w / 2 + 0.02), 0, 0], parent: g });
  // dźwignia do cięgna napędu (w górę od osi) ze sworzniem na końcu – punkt zaczepienia cięgła
  const lx = w / 2 + LEVER_DX;
  box(0.04, 0.025, 0.05, M.paintDark, { pos: [w / 2 + 0.03, 0, 0], r: 0.004, parent: g }); // piasta na czopie
  box(0.02, GATE_ARM + 0.03, 0.04, M.paintDark, { pos: [lx, GATE_ARM / 2, 0], r: 0.004, parent: g });
  mesh(cylGeom(0.012, 0.05, { axis: 'x', seg: 12 }), M.steelMachined, { pos: [lx, GATE_ARM, 0], parent: g });
  g.userData.pin = new THREE.Vector3(lx, GATE_ARM, 0);
  // listwa uszczelniająca (guma) na krawędzi łuku od strony zamknięcia
  box(w - 0.02, 0.012, 0.02, M.rubber, { pos: [0, -R * Math.cos(half) + 0.002, R * Math.sin(half) - 0.01], r: 0.003, parent: g });
  return g;
}

// ---------- Zasuwa obrotowa ----------
// Początek: oś bębna (wzdłuż x) w wylocie. Bęben: wycinek walca zamykający wylot, tarcze
// boczne, dźwignia ręczna z zapadką na zewnętrznym końcu.
export function buildRotaryValve(node) {
  const g = part('zasuwa_obrotowa');
  const p = chuteParams(chuteOf(node));
  const [dx, dzw] = p.dol;
  const R = dzw / 2 + 0.03, w = dx - 0.02;
  const shell = [];
  for (let i = 0; i <= 20; i++) {
    const a = -Math.PI * 0.55 + (Math.PI * 1.1 * i) / 20;
    shell.push([R * Math.sin(a), -R * Math.cos(a)]);
  }
  const inner = shell.map(([z, y]) => [(z * (R - T)) / R, (y * (R - T)) / R]).reverse();
  mesh(plateGeom([...shell, ...inner], -w / 2, w / 2, (u, v, x) => [x, v, u]), M.paintDark, { parent: g });
  for (const sx of [-1, 1]) {
    mesh(cylGeom(R, 0.012, { axis: 'x', seg: 28 }), M.paintDark, { pos: [sx * (w / 2 + 0.006), 0, 0], parent: g });
    mesh(cylGeom(0.03, 0.08, { axis: 'x', seg: 14 }), M.steelMachined, { pos: [sx * (w / 2 + 0.05), 0, 0], parent: g });
  }
  // dźwignia ręczna (czerwona rękojeść) na końcu +x
  rod([w / 2 + 0.09, 0, 0], [w / 2 + 0.09, -0.05, 0.42], 0.014, M.paintRed, { parent: g });
  box(0.03, 0.05, 0.05, M.paintDark, { pos: [w / 2 + 0.09, 0, 0], r: 0.006, parent: g });
  return g;
}

// ---------- Zsuwnia ruchoma ----------
// Rynna (dno + burty) na zawiasie; w układzie lokalnym skierowana w +y (złożona), wychyla się obrotem.
export function buildSwingChute(node) {
  const g = part('zsuwnia_ruchoma');
  const p = chuteParams(chuteOf(node));
  const [dx] = p.dol;
  const L = Math.max(0.35, p.dlugosc_zsuwni_ruchomej ?? 0.45), w = p.szerokosc_zsuwni_ruchomej ?? dx + 0.04;
  const hb = p.burty_zsuwni_ruchomej ?? 0.09, tb = p.blacha_zsuwni_ruchomej ?? T;
  merged([
    boxGeom(w, L, tb, [0, L / 2, 0.01], 0.003),                          // dno rynny
    boxGeom(0.008, L, hb, [-w / 2, L / 2, 0.005 + hb / 2], 0.003),       // burty
    boxGeom(0.008, L, hb, [w / 2, L / 2, 0.005 + hb / 2], 0.003),
  ], M.paintDark, { parent: g });
  for (const sx of [-1, 1]) mesh(cylGeom(0.018, 0.05, { axis: 'x', seg: 12 }), M.steelMachined, { pos: [sx * (w / 2 + 0.02), 0, 0], parent: g });
  return g;
}

// ---------- Napęd zamknięć ----------
// Wał wzdłuż x w łożyskach, dźwignie do zamknięć (w górę, ramię GATE_ARM), dźwignie napędowe
// (w dół, do tłoczyska siłownika), cięgła od dźwigni wału do sworzni dźwigni zamknięć.
// param naped.zamkniecia – ścieżki zamknięć względem rodzica napędu (np. "zsuwnia_srodkowa_1/zamkniecie").
// Ruch: część w grupie otwierania (param grupa_otwierania, src/engine/navigator.js) razem z zamknięciami
// i siłownikiem; onOpen(t) czyta bieżący kąt zamknięcia i obraca wał o ten sam kąt, cięgła idą za
// dźwigniami. Położenia liczone w układzie rodzica bez rozsunięcia (po „Rozłóż” cięgła jadą z napędem).
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _one = new THREE.Vector3(1, 1, 1);
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// Macierz obiektu względem rodzica w położeniu bazowym (bez rozsunięcia), z bieżącym obrotem
function baseMatrix(o, out) {
  return out.compose(o.userData.basePos ?? o.position, _q.setFromEuler(o.rotation), _one);
}
// Szukanie części po ścieżce względem węzła
function nodeAt(from, path) {
  let n = from;
  for (const id of path.split('/')) { n = n?.children.find((c) => c.id === id); }
  return n ?? null;
}

export function buildGateDrive(node) {
  const g = part('naped_zamkniec');
  const { naped: n = {} } = inheritedParam(node, {});
  const { x0 = -2, x1 = 2, y = 0.6, z = 0, dzwignie = [], dl_dzwigni = 0.2, dzwignie_napedowe = [], zamkniecia = [], reczna = false } = n;
  // wał (rura) z łożyskami – wał obraca się razem z dźwigniami (grupa shaft)
  const shaft = new THREE.Group();
  shaft.position.set(0, y, z);
  g.add(shaft);
  mesh(cylGeom(0.03, x1 - x0, { axis: 'x', seg: 18 }), M.steelRaw, { pos: [(x0 + x1) / 2, 0, 0], parent: shaft });
  const bear = [];
  for (const x of [x0 + 0.08, (x0 + x1) / 2, x1 - 0.08]) bear.push(boxGeom(0.08, 0.09, 0.1, [x, y + 0.02, z], 0.008));
  merged(bear, M.paintDark, { parent: g });
  // dźwignie do zamknięć (w górę, ramię = ramię dźwigni zamknięcia) i napędowe (w dół)
  const lev = [];
  for (const x of dzwignie) {
    lev.push(boxGeom(0.025, 0.07, 0.07, [x, 0, 0], 0.006)); // piasta na wale
    lev.push(boxGeom(0.02, GATE_ARM + 0.03, 0.04, [x, GATE_ARM / 2, 0], 0.004));
  }
  for (const d of dzwignie_napedowe) {
    const dl = d.dl ?? dl_dzwigni;
    lev.push(boxGeom(0.025, 0.07, 0.07, [d.x, 0, 0], 0.006));
    lev.push(boxGeom(0.025, dl + 0.03, 0.05, [d.x, -dl / 2, 0], 0.004));
  }
  if (lev.length) merged(lev, M.paintDark, { parent: shaft });
  for (const x of dzwignie) mesh(cylGeom(0.012, 0.05, { axis: 'x', seg: 12 }), M.steelMachined, { pos: [x, GATE_ARM, 0], parent: shaft });
  if (reczna) {
    // dźwignia ręczna z rękojeścią na końcu wału
    rod([x1 + 0.03, 0, 0], [x1 + 0.03, -0.15, 0.45], 0.014, M.paintRed, { parent: shaft });
    box(0.04, 0.08, 0.08, M.paintDark, { pos: [x1 + 0.03, 0, 0], r: 0.008, parent: shaft });
  }
  // cięgła: pręt (walec o długości 1 wzdłuż y, skalowany) z oczkami na końcach
  const links = zamkniecia.map(() => {
    const r = mesh(cylGeom(0.012, 1, { seg: 12 }), M.steelRaw, { parent: g });
    const e0 = mesh(cylGeom(0.022, 0.03, { axis: 'x', seg: 14 }), M.steelRaw, { parent: g });
    const e1 = mesh(cylGeom(0.022, 0.03, { axis: 'x', seg: 14 }), M.steelRaw, { parent: g });
    return { r, e0, e1 };
  });
  g.userData.phi = 0;
  // Ustawienie cięgieł: sworzeń zamknięcia (z jego bieżącym obrotem) w układzie napędu
  const pins = () => zamkniecia.map((path) => {
    const gate = nodeAt(node.parent, path)?.object, chute = gate?.parent;
    if (!gate?.userData.pin || !chute || !g.parent) return null;
    _m.copy(baseMatrix(chute, new THREE.Matrix4())).multiply(baseMatrix(gate, new THREE.Matrix4()));
    const pin = gate.userData.pin.clone().applyMatrix4(_m);
    const piv = new THREE.Vector3().applyMatrix4(_m);
    const inv = baseMatrix(g, new THREE.Matrix4()).invert();
    return { pin: pin.applyMatrix4(inv), piv: piv.applyMatrix4(inv) };
  });
  g.userData.onOpen = () => {
    const ps = pins();
    const first = ps.find(Boolean);
    if (!first) return;
    // kąt wału = kąt dźwigni zamknięcia (równoległobok)
    const phi = Math.atan2(first.pin.z - first.piv.z, first.pin.y - first.piv.y);
    g.userData.phi = phi;
    shaft.rotation.x = phi;
    ps.forEach((p, i) => {
      const L = links[i];
      if (!p) { L.r.visible = L.e0.visible = L.e1.visible = false; return; }
      // dźwignia wału najbliższa sworzniowi zamknięcia (wzdłuż x)
      const lx = dzwignie.reduce((b, x) => (Math.abs(x - p.pin.x) < Math.abs(b - p.pin.x) ? x : b), dzwignie[0] ?? p.pin.x);
      const a = _a.set(lx, y + GATE_ARM * Math.cos(phi), z + GATE_ARM * Math.sin(phi));
      const b = p.pin;
      _v.subVectors(b, a);
      const len = _v.length();
      L.r.position.addVectors(a, b).multiplyScalar(0.5);
      L.r.quaternion.setFromUnitVectors(_up, _v.normalize());
      L.r.scale.set(1, Math.max(len - 0.03, 0.001), 1);
      L.e0.position.copy(a).addScaledVector(_v, 0.015);
      L.e1.position.copy(b).addScaledVector(_v, -0.015);
    });
  };
  return g;
}

// ---------- Pulpit sterowania dozowaniem ----------
export function buildDosingControl(node) {
  const g = part('sterowanie_dozowaniem');
  const { pulpit: q = {} } = inheritedParam(node, {});
  const { poz = [0, 1.3, 0], obrot = 0, dzwignie = 4, manometr = true } = q;
  const h = new THREE.Group();
  h.position.set(...poz);
  h.rotation.y = obrot;
  g.add(h);
  const W = Math.max(0.3, 0.1 * dzwignie + 0.12);
  box(W, 0.32, 0.16, M.paintDark, { pos: [0, 0, 0], r: 0.01, parent: h });              // skrzynka zaworów
  box(W - 0.02, 0.012, 0.1, M.paintDark, { pos: [0, 0.166, 0.02], r: 0.003, parent: h }); // daszek
  for (let i = 0; i < dzwignie; i++) {
    const x = -W / 2 + 0.11 + i * 0.1;
    mesh(cylGeom(0.012, 0.03, { axis: 'z', seg: 10 }), M.steelRaw, { pos: [x, 0.06, 0.095], parent: h });
    rod([x, 0.06, 0.1], [x, 0.2, 0.15], 0.008, M.paintRed, { parent: h });
    box(0.07, 0.03, 0.003, M.paintWhite, { pos: [x, -0.06, 0.081], r: 0.001, parent: h }); // tabliczka położeń
  }
  if (manometr) {
    mesh(cylGeom(0.045, 0.03, { axis: 'z', seg: 24 }), M.steelMachined, { pos: [W / 2 - 0.07, -0.1, 0.09], parent: h });
    mesh(cylGeom(0.038, 0.004, { axis: 'z', seg: 24 }), M.paintWhite, { pos: [W / 2 - 0.07, -0.1, 0.106], parent: h });
  }
  // wspornik do ramy / pomostu
  box(0.06, 0.3, 0.06, M.paintDark, { pos: [0, -0.31, -0.03], r: 0.006, parent: h });
  return g;
}

export const chuteBuilders = {
  zsuwnia: buildChute,
  zamkniecie_segmentowe: buildSectorGate,
  zasuwa_obrotowa: buildRotaryValve,
  zsuwnia_ruchoma: buildSwingChute,
  naped_zamkniec: buildGateDrive,
  sterowanie_dozowaniem: buildDosingControl,
};
