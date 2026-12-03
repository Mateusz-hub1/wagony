// Podnośnik hydrauliczny do wagonów (jezdny, z pompą ręczną) – rekwizyt pokazu, bez marek.
// Stoi na podkładkach drewnianych (stos z kawałków podkładów) na ławie podsypki.
// Początek: środek spodu stosu podkładek. Wymiary SZACUNKOWE.
import { THREE, M, P, mesh, noPick } from './common.js';
import { box, boxFromTo, cylinder, lathe, rodGeom, bolts } from '../../lib/geom.js';

const BODY_H = 0.62;     // korpus (cylinder) od stopy
const STROKE = 0.62;     // skok tłoczyska
const BLOCK_H = 0.15;    // jedna warstwa podkładek

// height – wysokość od spodu stosu do siodła przy wsuniętym tłoczysku (dobierana liczbą warstw
// podkładek i wkładką dystansową na tłoczysku, tak żeby siodło było tuż pod ostojnicą)
// pack – podkładka wyrównująca pod zewnętrzną częścią stosu (gdy stos wystaje poza końce podkładów
// toru i opiera się tam na tłuczniu): { x0 – od którego miejsca (lokalne x, na zewnątrz = +x), h – grubość }
// inletSide – z której strony (lokalne z: +1 / −1) jest przyłącze węża z agregatu hydraulicznego
export function buildJack({ height = 1.3, pack = null, inletSide = 1 } = {}) {
  const g = new THREE.Group();
  g.name = 'podnosnik';
  // stos podkładek: warstwy na krzyż
  const layers = Math.max(1, Math.floor((height - BODY_H - 0.25) / BLOCK_H));
  for (let i = 0; i < layers; i++) {
    const y = i * BLOCK_H;
    for (const o of [-0.13, 0.13]) {
      if (i % 2) boxFromTo([o - 0.11, o + 0.11], [y + 0.004, y + BLOCK_H], [-0.36, 0.36], P.timber, { r: 0.012, parent: g });
      else boxFromTo([-0.36, 0.36], [y + 0.004, y + BLOCK_H], [o - 0.11, o + 0.11], P.timber, { r: 0.012, parent: g });
    }
  }
  if (pack) boxFromTo([pack.x0, 0.36], [-pack.h, -0.004], [-0.36, 0.36], P.timber, { r: 0.012, parent: g });
  const base = layers * BLOCK_H;
  const jack = new THREE.Group();
  jack.position.y = base;
  g.add(jack);
  // stopa, korpus cylindra, kołnierz
  boxFromTo([-0.2, 0.2], [0, 0.05], [-0.2, 0.2], P.jack, { r: 0.012, parent: jack });
  lathe([[0, 0.05], [0.13, 0.05], [0.13, BODY_H - 0.06], [0.145, BODY_H - 0.06], [0.145, BODY_H], [0.085, BODY_H]].map(([r, y]) => [r, -y]),
    P.jack, { rot: [Math.PI / 2, 0, 0], parent: jack, seg: 40 });
  // żebra i uchwyty do przenoszenia
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const r = box(0.02, 0.2, 0.08, P.jack, { r: 0.004 });
    r.position.set(Math.cos(a) * 0.15, 0.15, Math.sin(a) * 0.15);
    r.rotation.y = -a;
    jack.add(r);
  }
  for (const s of [1, -1]) mesh(rodGeom([-0.06, BODY_H - 0.15, s * 0.14], [0.06, BODY_H - 0.15, s * 0.14], 0.012), M.steelRaw, { parent: jack });
  // pompa ręczna z dźwignią (z boku)
  boxFromTo([0.12, 0.26], [0.05, 0.25], [-0.07, 0.07], P.jack, { r: 0.01, parent: jack });
  cylinder(0.03, 0.16, M.steelRaw, { pos: [0.2, 0.33, 0], parent: jack, seg: 16 });
  const lever = mesh(rodGeom([0, 0, 0], [0.55, 0.28, 0], 0.014), M.steelRaw);
  lever.position.set(0.2, 0.41, 0);
  jack.add(lever);
  mesh(rodGeom([0.13, 0.12, 0], [0.13, 0.35, 0], 0.006), P.rubber, { parent: jack }); // wąż pompy
  // tłoczysko (wysuwane) z wkładką dystansową i siodłem
  const ram = new THREE.Group();
  ram.position.y = BODY_H;
  jack.add(ram);
  const spacerH = Math.max(0.02, height - base - BODY_H - 0.06);
  cylinder(0.085, STROKE + 0.04, P.chrome, { pos: [0, -STROKE / 2 + 0.02, 0], parent: ram, seg: 32 });
  cylinder(0.075, spacerH, M.steelRaw, { pos: [0, spacerH / 2 + 0.02, 0], parent: ram, seg: 24 });
  const saddle = new THREE.Group();
  saddle.position.y = 0.02 + spacerH;
  ram.add(saddle);
  boxFromTo([-0.11, 0.11], [0, 0.04], [-0.09, 0.09], M.steelRaw, { r: 0.008, parent: saddle });
  // wkładka gumowa / drewniana na siodle (nie uszkadza ostojnicy)
  boxFromTo([-0.1, 0.1], [0.04, 0.06], [-0.08, 0.08], P.rubber, { r: 0.006, parent: saddle });
  bolts([[-0.08, 0.04, 0.07], [0.08, 0.04, 0.07], [-0.08, 0.04, -0.07], [0.08, 0.04, -0.07]].map((pos) => ({ pos })), 0.012, M.bolt, { parent: saddle, stick: 0 });
  // przyłącze węża hydraulicznego (z agregatu) – szybkozłączka na korpusie
  const inlet = new THREE.Vector3(0, 0.12, inletSide * 0.2);
  cylinder(0.022, 0.08, M.steelMachined, { axis: 'z', pos: [0, 0.12, inletSide * 0.165], parent: jack, seg: 16 });
  boxFromTo([-0.04, 0.04], [0.07, 0.17], inletSide > 0 ? [0.1, 0.13] : [-0.13, -0.1], P.jack, { r: 0.008, parent: jack });
  // tabliczka znamionowa bez nazwy (pusta plakietka)
  boxFromTo([-0.05, 0.05], [0.3, 0.36], [0.131, 0.134], P.white, { r: 0.002, parent: jack });

  noPick(g);
  const closed = base + BODY_H + 0.02 + spacerH + 0.06; // wysokość wierzchu siodła przy wsuniętym tłoczysku
  return {
    object: g,
    closedHeight: closed,
    stroke: STROKE,
    lever,
    // przyłącze węża w układzie świata
    inletWorld: () => jack.localToWorld(inlet.clone()),
    // wysuw tłoczyska (m); dźwignia pompy ręcznej stoi (zasilanie z agregatu)
    set(ext) {
      ram.position.y = BODY_H + Math.min(Math.max(ext, 0), STROKE);
    },
  };
}
