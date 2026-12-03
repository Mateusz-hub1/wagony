// Urządzenie do próby hamulca (przenośne, na kółkach) – rekwizyt pokazu, bez nazw producentów.
// Skrzynka z dwoma manometrami (ciśnienie zasilania i ciśnienie w przewodzie głównym),
// zaworem sterującym (rękojeść: napełnianie / hamowanie / luzowanie), zwiniętym wężem
// i wężem roboczym zakończonym głowicą sprzęgu hamulcowego.
// Początek: na ziemi pod środkiem skrzynki; lico panelu w stronę +z. Wymiary SZACUNKOWE.
import { THREE, M, P, mesh, Hose, canvasTexture, noPick } from './common.js';
import { box, boxFromTo, cylinder, rodGeom, bolts } from '../../lib/geom.js';

const W = 0.56, D = 0.42, H = 0.78, BASE = 0.12;   // skrzynka (bez kółek)
const GAUGE_R = 0.075;

// Tarcza manometru: skala 0–10 bar (podziałka bez nazw)
function dialTexture() {
  return canvasTexture(256, 256, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = '#f4f3ee'; ctx.beginPath(); ctx.arc(c, c, c, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px Arial, Helvetica, sans-serif';
    for (let i = 0; i <= 50; i++) {
      const a = Math.PI * 0.75 + (i / 50) * Math.PI * 1.5;
      const long = i % 5 === 0;
      ctx.lineWidth = long ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * (c - 12), c + Math.sin(a) * (c - 12));
      ctx.lineTo(c + Math.cos(a) * (c - (long ? 34 : 24)), c + Math.sin(a) * (c - (long ? 34 : 24)));
      ctx.stroke();
      if (long) ctx.fillText(String(i / 5), c + Math.cos(a) * (c - 58), c + Math.sin(a) * (c - 58));
    }
    ctx.font = '22px Arial, Helvetica, sans-serif';
    ctx.fillText('bar', c, c + 52);
    // pole zielone: zakres ciśnienia roboczego przewodu głównego (ok. 5 bar)
    ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(c, c, c - 8, Math.PI * 0.75 + 0.48 * Math.PI * 1.5, Math.PI * 0.75 + 0.52 * Math.PI * 1.5); ctx.stroke();
  });
}

export function buildBrakeTester() {
  const g = new THREE.Group();
  g.name = 'urzadzenie_proby';
  const body = new THREE.Group();
  g.add(body);
  // skrzynka z ramą rurową i uchwytem do prowadzenia
  box(W, H, D, P.case, { r: 0.025, pos: [0, BASE + H / 2, 0], parent: body });
  boxFromTo([-W / 2 + 0.03, W / 2 - 0.03], [BASE + 0.05, BASE + H - 0.05], [D / 2, D / 2 + 0.006], P.chassis, { r: 0.004, parent: body }); // panel
  for (const s of [1, -1]) {
    mesh(rodGeom([s * (W / 2 + 0.02), BASE, -D / 2 + 0.03], [s * (W / 2 + 0.02), BASE + H + 0.35, -D / 2 - 0.08], 0.014), M.steelMachined, { parent: body });
    // kółka (z tyłu) i nóżki (z przodu)
    cylinder(0.1, 0.05, P.rubber, { axis: 'x', pos: [s * (W / 2 + 0.04), 0.1, -D / 2 + 0.06], parent: body, seg: 24 });
    cylinder(0.04, 0.055, P.rim, { axis: 'x', pos: [s * (W / 2 + 0.04), 0.1, -D / 2 + 0.06], parent: body, seg: 16 });
    boxFromTo([s * W / 2 - 0.06, s * W / 2 - 0.02].sort((a, b) => a - b), [0, BASE], [D / 2 - 0.08, D / 2 - 0.03], P.chassis, { r: 0.006, parent: body });
  }
  mesh(rodGeom([-W / 2 - 0.02, BASE + H + 0.35, -D / 2 - 0.08], [W / 2 + 0.02, BASE + H + 0.35, -D / 2 - 0.08], 0.016), P.rubber, { parent: body });

  // manometry z ruchomymi wskazówkami
  const tex = dialTexture();
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, color: tex ? 0xffffff : 0xeeeeee, roughness: 0.35 });
  const needles = [];
  for (const [i, x] of [-0.13, 0.13].entries()) {
    const y = BASE + H - 0.2;
    cylinder(GAUGE_R + 0.012, 0.04, M.steelMachined, { axis: 'z', pos: [x, y, D / 2 + 0.02], parent: body, seg: 32 });
    const face = new THREE.Mesh(new THREE.CircleGeometry(GAUGE_R, 40), faceMat);
    face.position.set(x, y, D / 2 + 0.041);
    body.add(face);
    // szkło
    const glass = new THREE.Mesh(new THREE.CircleGeometry(GAUGE_R, 40), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.02, metalness: 0.4 }));
    glass.position.set(x, y, D / 2 + 0.048);
    body.add(glass);
    const n = new THREE.Group();
    n.position.set(x, y, D / 2 + 0.044);
    const needleGeo = new THREE.BoxGeometry(GAUGE_R * 0.85, 0.004, 0.002);
    needleGeo.translate(GAUGE_R * 0.35, 0, 0);
    const needle = new THREE.Mesh(needleGeo, i ? P.red : P.chassis);
    n.add(needle);
    cylinder(0.007, 0.006, P.chassis, { axis: 'z', parent: n, seg: 12 });
    body.add(n);
    needles.push(n);
  }
  // zawór sterujący z rękojeścią
  cylinder(0.04, 0.05, M.steelMachined, { axis: 'z', pos: [0, BASE + 0.32, D / 2 + 0.03], parent: body, seg: 24 });
  const handle = new THREE.Group();
  handle.position.set(0, BASE + 0.32, D / 2 + 0.06);
  mesh(rodGeom([0, 0, 0], [0, 0.14, 0], 0.012), P.red, { parent: handle });
  cylinder(0.018, 0.04, P.rubber, { pos: [0, 0.15, 0], parent: handle, seg: 12 });
  body.add(handle);
  // przełączniki i lampki (bez napisów)
  for (const x of [-0.18, 0.18]) cylinder(0.018, 0.02, x < 0 ? P.lamp : P.lens, { axis: 'z', pos: [x, BASE + 0.32, D / 2 + 0.015], parent: body, seg: 16 });
  bolts([[-0.24, BASE + 0.08, D / 2 + 0.006], [0.24, BASE + 0.08, D / 2 + 0.006], [-0.24, BASE + H - 0.08, D / 2 + 0.006], [0.24, BASE + H - 0.08, D / 2 + 0.006]].map((pos) => ({ pos, dir: [0, 0, 1] })), 0.01, M.bolt, { parent: body, stick: 0 });
  // wąż zasilający zwinięty na boku
  const coil = new THREE.TorusGeometry(0.15, 0.014, 8, 40);
  coil.rotateY(Math.PI / 2);
  for (let i = 0; i < 4; i++) mesh(coil.clone().translate(-W / 2 - 0.03 - i * 0.03, BASE + H * 0.55, 0), P.rubber, { parent: body });

  // wąż roboczy: od króćca na boku skrzynki do głowicy sprzęgu (koniec ustawiany w pokazie)
  const outlet = new THREE.Vector3(W / 2 + 0.02, BASE + 0.25, 0.05); // króciec z boku (+x)
  cylinder(0.025, 0.06, M.steelMachined, { axis: 'x', pos: [outlet.x - 0.02, outlet.y, outlet.z], parent: body, seg: 16 });
  const hose = new Hose(0.019, P.rubber, { parent: g, seg: 60 });
  const head = new THREE.Group();
  box(0.06, 0.1, 0.06, M.steelRaw, { pos: [0, -0.05, 0], r: 0.01, parent: head });
  box(0.012, 0.09, 0.08, M.steelRaw, { pos: [0.035, -0.06, 0], r: 0.004, parent: head });
  cylinder(0.022, 0.012, P.rubber, { axis: 'z', pos: [0, -0.07, 0.036], parent: head, seg: 16 });
  g.add(head);

  // Koniec węża: głowica w punkcie end (układ urządzenia); bez end – wąż zwinięty obok skrzynki
  function setHoseEnd(end = null, { minY = 0.03 } = {}) {
    const e = end ?? new THREE.Vector3(W / 2 + 0.25, 0.08, 0.25);
    head.position.copy(e);
    const top = e.clone().add(new THREE.Vector3(0, 0.0, 0));
    const mid = outlet.clone().lerp(top, 0.5);
    mid.y = Math.min(outlet.y, top.y) - 0.15 - outlet.distanceTo(top) * 0.12; // zwis węża
    mid.y = Math.max(mid.y, minY); // nad główką szyny, gdy wąż przechodzi przez tor
    hose.set([outlet.clone().add(new THREE.Vector3(0.04, 0, 0)), outlet.clone().add(new THREE.Vector3(0.15, -0.05, 0)), mid, top.clone().add(new THREE.Vector3(0, 0.05, 0)), top]);
  }
  setHoseEnd();
  noPick(g);

  // ciśnienie w bar → kąt wskazówki (skala 0–10 bar na 270°)
  const angle = (bar) => -(Math.PI * 0.75 + (Math.min(Math.max(bar, 0), 10) / 10) * Math.PI * 1.5) + Math.PI * 2;
  return {
    object: g,
    setHoseEnd,
    outletLocal: outlet,
    // wskazania: zasilanie i przewód główny (bar); pozycja rękojeści: -1 luzowanie, 0 jazda, 1 hamowanie
    set({ supply = 0, pipe = 0, handle: h = 0 } = {}) {
      needles[0].rotation.z = angle(supply);
      needles[1].rotation.z = angle(pipe);
      handle.rotation.z = -h * 0.6;
    },
  };
}
