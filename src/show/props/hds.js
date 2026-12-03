// Samochód ciężarowy z żurawiem przeładunkowym (HDS) – główny rekwizyt pokazu, bez marek i logo.
// Układ lokalny: x – do przodu samochodu, y – w górę (0 = nawierzchnia), z – w bok (+z = lewa strona),
// początek na osi kolumny obrotowej żurawia (za kabiną).
// Wszystkie wymiary SZACUNKOWE (typowy 3-osiowy samochód z kabiną nad silnikiem i żurawiem
// przegubowym za kabiną; brak publicznego źródła dla konkretnego wykonania).
//
// Żuraw przegubowy: podstawa z mechanizmem obrotu (dwa siłowniki z listwą zębatą), kolumna obrotowa,
// ramię główne (siłownik podnoszenia przy kolumnie), ramię składane (siłownik na ramieniu głównym,
// działający przez dźwignię przy przegubie), dwa wysuwy teleskopowe (siłownik wysuwu pod ramieniem),
// hak na krętliku z zawiesiem łańcuchowym, stanowisko sterowania z dźwigniami przy podstawie.
import { THREE, M, P, mesh, Stretch, Ram, noPick } from './common.js';
import { box, boxFromTo, cylinder, cylGeom, merged, boxGeom, rodGeom, bolts, plateGeom } from '../../lib/geom.js';

// ---------- Wymiary (SZACUNKOWE) ----------
const WHEEL_R = 0.53, WHEEL_W = 0.3;
const AXLES = [2.15, -4.3, -5.65];          // oś przednia, tandem tylny
const FRAME_Y = [0.86, 1.12];               // podłużnice ramy
const CAB_X = [0.78, 3.0], CAB_Z = 1.24;    // kabina (od tyłu do przodu), pół szerokości
const BED = { x: [-7.05, -0.62], y: 1.32, z: 1.25 };
const P1 = new THREE.Vector2(0.02, 2.32);   // przegub ramienia głównego na kolumnie (x, y)
const L1 = 1.8;                             // ramię główne: od przegubu kolumny do przegubu ramienia składanego
const KNUCKLE_OFF = 0.3;                    // przegub ramienia składanego nad osią ramienia głównego
const L2 = 2.15;                            // ramię składane (część stała) od przegubu do końca
export const TELE_MAX = 3.3;                // wysuw obu teleskopów razem
const TIP = 0.1;                            // krętlik haka za końcem ostatniego teleskopu
const LK = Math.hypot(L1, KNUCKLE_OFF);
const LK_ANG = Math.atan2(KNUCKLE_OFF, L1);
const OUTRIGGERS = [{ x: 0, max: 1.3 }, { x: -6.9, max: 1.05 }]; // podpory: położenie i wysuw w bok
const PAD_H = 0.08;                         // podkładki pod stopy podpór

const lr = (a, b) => (a < b ? [a, b] : [b, a]);

export function buildHDS() {
  const g = new THREE.Group();
  g.name = 'hds';
  const parts = {};

  buildChassis(g);
  parts.wheels = buildWheels(g);
  parts.beacon = buildCab(g);
  buildBed(g);
  parts.outriggers = buildOutriggers(g);
  const crane = buildCrane(g);

  // ---------- Stan (pozy) ----------
  const state = { slew: 0, a: 0, b: 0, ext: 0, rope: 0.35, outrig: 0, leg: 0 };
  const tmp = new THREE.Vector3();

  function apply() {
    crane.slew.rotation.y = state.slew;
    crane.boom1.rotation.z = state.a;
    crane.boom2.rotation.z = state.b - state.a;
    crane.tele1.position.x = state.ext / 2;
    crane.tele2.position.x = state.ext / 2;
    // siłowniki w układzie obrotnicy (płaszczyzna x–y kolumny)
    const ca = Math.cos(state.a), sa = Math.sin(state.a);
    const onB1 = (u, v) => new THREE.Vector3(P1.x + u * ca - v * sa, P1.y + u * sa + v * ca, 0);
    const K = onB1(L1, KNUCKLE_OFF);
    const rb = state.b, cb = Math.cos(rb), sb = Math.sin(rb);
    const onB2 = (u, v) => new THREE.Vector3(K.x + u * cb - v * sb, K.y + u * sb + v * cb, 0);
    // podnoszenie ramienia głównego: od nasady kolumny (z przodu) do spodu ramienia
    crane.ramLift.set(new THREE.Vector3(0.3, 1.86, 0), onB1(0.78, -0.17));
    // ramię składane: z wierzchu ramienia głównego do dźwigni za przegubem
    crane.ramFold.set(onB1(0.42, 0.18), onB2(-0.3, 0.2));
    // wysuw teleskopów: pod ramieniem składanym
    crane.ramTele.set(onB2(0.15, -0.17), onB2(0.3 + state.ext * 0.55 + L2 * 0.5, -0.15));
    for (const ram of [crane.ramLift, crane.ramFold, crane.ramTele]) for (const s of [ram.barrel, ram.rod]) s.mesh.position.z = 0;
    // podpory: wysuw belek w bok, opuszczenie nóg do ziemi
    for (const o of parts.outriggers) {
      for (const [i, { obj, s }] of o.beams.entries()) {
        obj.position.z = s * o.max * state.outrig;
        const leg = o.legs[i];
        const footY = 0.55 + (PAD_H - 0.55) * state.leg; // stopa od schowanej (0,55 m) do podkładki
        leg.position.y = footY - 1.16;
        const pad = leg.userData.pad;
        pad.visible = state.leg > 0.02;
        pad.position.set(o.x, PAD_H / 2, s * (o.max * state.outrig + 1.36));
      }
    }
    // hak na krętliku pod końcem teleskopu (w układzie samochodu)
    g.updateMatrixWorld(true);
    const tipL = g.worldToLocal(crane.tip.localToWorld(tmp.set(0, 0, 0)).clone());
    crane.link.set(tipL.clone().add(new THREE.Vector3(0, -state.rope + 0.2, 0)), tipL);
    crane.hook.position.copy(tipL).add(new THREE.Vector3(0, -state.rope, 0));
  }

  // Punkt zaczepu haka (gardziel) w układzie samochodu
  const hookPoint = () => crane.hook.position.clone().add(new THREE.Vector3(0, -0.12, 0));

  // Zawiesie dwucięgnowe: od haka do punktów zaczepu (świat); null – zawiesie schowane
  function setSlings(points) {
    crane.ring.visible = !!points;
    crane.slings.forEach((s, i) => {
      s.mesh.visible = !!points;
      if (!points) return;
      s.set(hookPoint(), g.worldToLocal(points[i].clone()));
    });
    crane.ring.position.copy(hookPoint());
  }

  // Ustawienie żurawia tak, żeby gardziel haka była w punkcie target (świat).
  // b – kąt ramienia składanego względem poziomu (rad), długość ramienia z teleskopów (IK 2D).
  // Poza żurawia (bez ustawiania), przy której gardziel haka jest w punkcie target (świat); null – poza zasięgiem.
  // Kąt obrotu kolumny w zakresie 0..2π (ciągły przy przejściu od złożenia nad skrzynią do pracy nad torem).
  function solve(target, { b = -0.05, rope = state.rope } = {}) {
    g.updateMatrixWorld(true);
    const t = g.worldToLocal(target.clone());
    const slew = Math.atan2(-t.z, t.x);
    const R = Math.hypot(t.x, t.z);
    const dx = R - P1.x, dy = t.y + 0.12 + rope - P1.y; // krętlik nad hakiem
    let best = null;
    // szukamy kąta b najbliższego zadanemu, przy którym teleskop mieści się w zakresie
    for (let k = 0; k <= 60 && !best; k++) {
      for (const sign of [1, -1]) {
        const bb = b + sign * k * 0.02;
        const cb = Math.cos(bb), sb = Math.sin(bb);
        const kk = dx * cb + dy * sb;
        const disc = kk * kk - (dx * dx + dy * dy - LK * LK);
        if (disc < 0) continue;
        const Lo = kk - Math.sqrt(disc);           // przegub nad linią kolumna–hak (ramię główne w górę)
        const ext = Lo - L2 - TIP;
        if (ext < 0 || ext > TELE_MAX) continue;
        const a = Math.atan2(dy - Lo * sb, dx - Lo * cb) - LK_ANG;
        if (a < -0.1 || a > 1.5) continue;
        best = { slew: (slew + 2 * Math.PI) % (2 * Math.PI), a, b: bb, ext, rope };
        break;
      }
    }
    return best;
  }
  function reach(target, opts) {
    const best = solve(target, opts);
    if (!best) return false;
    Object.assign(state, best);
    apply();
    return true;
  }
  function setPose(p) { Object.assign(state, p); apply(); }

  // Pozycja transportowa: ramię główne pionowo, ramię składane złożone w dół wzdłuż niego, nad skrzynią
  const FOLD = { slew: Math.PI, a: 1.5, b: 1.5 - Math.PI + 0.04, ext: 0, rope: 0.3 };
  function fold() { Object.assign(state, FOLD); apply(); }

  // Jazda: obrót kół o przejechaną drogę (m)
  function roll(dist) { for (const w of parts.wheels) w.rotation.z = -dist / WHEEL_R; }

  fold();
  setSlings(null);
  noPick(g);
  return {
    object: g, state, apply, reach, solve, setPose, fold, roll, setSlings,
    foldPose: FOLD,
    hookWorld: () => g.localToWorld(hookPoint()),
    setOutriggers(outrig, leg) { state.outrig = outrig; state.leg = leg; apply(); },
    beacon: parts.beacon,
    dims: { length: 10.2, bedY: BED.y, bedX: BED.x },
  };
}

// ======================= PODWOZIE =======================
function buildChassis(g) {
  // podłużnice i poprzeczki ramy
  for (const s of [1, -1]) boxFromTo([-7.3, 2.9], FRAME_Y, lr(s * 0.38, s * 0.5), P.chassis, { r: 0.01, parent: g });
  merged([-7.0, -5.0, -3.2, -1.5, 1.2, 2.6].map((x) => boxGeom(0.08, 0.18, 0.76, [x, 0.99, 0])), P.chassis, { parent: g });
  // zbiornik paliwa (lewy bok), zbiorniki powietrza i skrzynka akumulatorów (prawy bok)
  cylinder(0.3, 1.15, M.steelMachined, { axis: 'x', pos: [-0.95, 0.74, 0.86], parent: g, seg: 32 });
  for (const x of [-1.6, -0.75]) boxFromTo([x - 0.03, x + 0.03], [0.44, 1.0], lr(0.5, 0.6), P.chassis, { r: 0.006, parent: g });
  for (const y of [0.58, 0.86]) cylinder(0.12, 0.9, P.chassis, { axis: 'x', pos: [-2.6, y, -0.8], parent: g, seg: 24 });
  boxFromTo([-1.75, -1.05], [0.5, 0.92], [-1.02, -0.62], P.chassis, { r: 0.02, parent: g });
  // osłony boczne przeciwnajazdowe (między osiami) i tylny zderzak przeciwnajazdowy
  for (const s of [1, -1]) for (const y of [0.5, 0.78]) boxFromTo([-3.75, -2.2], [y, y + 0.08], lr(s * 1.16, s * 1.2), M.steelMachined, { r: 0.008, parent: g });
  boxFromTo([-7.35, -7.2], [0.48, 0.62], [-1.05, 1.05], P.chassis, { r: 0.01, parent: g });
  for (const s of [1, -1]) {
    boxFromTo([-7.3, -7.24], [0.6, 0.9], lr(s * 0.6, s * 0.7), P.chassis, { r: 0.006, parent: g });
    // lampy tylne zespolone
    boxFromTo([-7.36, -7.3], [0.98, 1.1], lr(s * 0.85, s * 1.15), P.red, { r: 0.008, parent: g });
  }
  // błotniki kół tylnych z chlapaczami
  for (const s of [1, -1]) {
    boxFromTo([-6.3, -3.65], [1.14, 1.19], lr(s * 0.78, s * 1.24), P.chassis, { r: 0.012, parent: g });
    boxFromTo([-6.35, -6.3], [0.35, 1.14], lr(s * 0.8, s * 1.22), P.rubber, { r: 0.006, parent: g });
  }
}

// ======================= KOŁA =======================
function buildWheels(g) {
  const wheels = [];
  const tyre = new THREE.TorusGeometry(WHEEL_R - 0.11, 0.11, 14, 40);
  tyre.scale(1, 1, WHEEL_W / 0.22);
  // bieżnik: poprzeczne klocki na obwodzie
  const tread = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const b = boxGeom(0.05, 0.018, WHEEL_W * 0.8, [0, 0, 0], 0.004);
    b.rotateZ(a);
    b.translate(Math.cos(a + Math.PI / 2) * (WHEEL_R - 0.004), Math.sin(a + Math.PI / 2) * (WHEEL_R - 0.004), 0);
    tread.push(b);
  }
  const treadGeo = merged(tread, P.rubber).geometry;
  const rimGeo = cylGeom(0.29, WHEEL_W * 0.86, { axis: 'z', seg: 28 });
  const hubGeo = cylGeom(0.11, WHEEL_W + 0.04, { axis: 'z', seg: 18 });
  for (const ax of AXLES) {
    const dual = ax < 0;
    for (const s of [1, -1]) for (const k of dual ? [0, 1] : [0]) {
      const w = new THREE.Group();
      w.position.set(ax, WHEEL_R, s * (1.05 - k * 0.31));
      mesh(tyre.clone(), P.rubber, { parent: w });
      mesh(treadGeo.clone(), P.rubber, { parent: w });
      mesh(rimGeo.clone(), P.rim, { parent: w });
      mesh(hubGeo.clone(), M.steelRaw, { parent: w });
      if (!dual || k === 0) {
        bolts(Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return { pos: [Math.cos(a) * 0.16, Math.sin(a) * 0.16, s * (WHEEL_W / 2)], dir: [0, 0, s] };
        }), 0.018, M.bolt, { parent: w, stick: 0.3 });
      }
      g.add(w);
      wheels.push(w);
    }
  }
  return wheels;
}

// ======================= KABINA (nad silnikiem, bez znaczków) =======================
function buildCab(g) {
  const cab = new THREE.Group();
  cab.name = 'kabina';
  g.add(cab);
  const [x0, x1] = CAB_X;
  // Bryła kabiny z otworami okiennymi (przez szyby widać wnętrze): dolna część i dach – profile
  // boczne (x–y) wyciągnięte na szerokość z fazą do wewnątrz obrysu; nad linią okien – słupki, parapety, ściana tylna.
  const bev = 0.05;
  const ext = (pts, mat) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))),
      { depth: 2 * CAB_Z - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelOffset: -bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 4 });
    geo.translate(0, 0, -CAB_Z + bev);
    return mesh(geo, mat, { parent: cab });
  };
  ext([[x0, 1.12], [x1 - 0.06, 1.12], [x1, 1.2], [x1, 1.92], [x1 - 0.04, 2.0], [x0, 2.0]], P.cab);          // dół (pod oknami)
  ext([[x0, 2.89], [x1 - 0.16, 2.89], [x1 - 0.175, 2.94], [x1 - 0.32, 3.06], [x0 + 0.1, 3.08], [x0, 2.98]], P.cab); // dach
  boxFromTo([x0, x0 + 0.07], [1.96, 2.95], [-CAB_Z + 0.03, CAB_Z - 0.03], P.cab, { r: 0.02, parent: cab }); // ściana tylna
  for (const s of [1, -1]) {
    const zr = lr(s * (CAB_Z - 0.05), s * (CAB_Z - 0.002));
    boxFromTo([x0 + 0.02, 1.52], [1.98, 2.92], zr, P.cab, { r: 0.012, parent: cab });   // bok za oknem
    boxFromTo([1.5, 2.67], [1.98, 2.1], zr, P.cab, { r: 0.01, parent: cab });           // parapet okna
    boxFromTo([1.5, 2.63], [2.84, 2.92], zr, P.cab, { r: 0.01, parent: cab });          // nadproże
    // słupek A: między oknem bocznym a szybą przednią (pochyły)
    mesh(plateGeom([[2.66, 1.98], [x1 - 0.035, 1.98], [x1 - 0.165, 2.93], [2.6, 2.93], [2.62, 2.84], [2.68, 2.1]], zr[0], zr[1], (u, v, w) => [u, v, w]), P.cab, { parent: cab });
  }

  // szyba przednia: płaszczyzna pochylona jak przód kabiny; słupki A z przodu i uszczelka wokół szyby
  const ws = (u, v, w) => [x1 - 0.04 - 0.13 * v + w, 2.0 + 0.92 * v, u]; // u – w poprzek, v – 0..1 w górę szyby
  const rake = (outline, w0, w1, mat) => mesh(plateGeom(outline, w0, w1, (u, v, w) => ws(u, v, w)), mat, { parent: cab });
  // słupki A z przodu (po bokach szyby)
  for (const sg of [1, -1]) rake([[sg * 1.12, 0], [sg * CAB_Z, 0], [sg * CAB_Z, 1], [sg * 1.12, 1]], -0.05, 0.012, P.cab);
  rake([[-1.12, -0.01], [1.12, -0.01], [1.12, 0.045], [-1.12, 0.045]], 0.0, 0.016, P.rubber);
  rake([[-1.12, 0.955], [1.12, 0.955], [1.12, 1.0], [-1.12, 1.0]], 0.0, 0.016, P.rubber);
  for (const sg of [1, -1]) rake([[sg * 1.08, 0.04], [sg * 1.12, 0.04], [sg * 1.12, 0.96], [sg * 1.08, 0.96]], 0.0, 0.016, P.rubber);
  rake([[-1.1, 0.04], [1.1, 0.04], [1.1, 0.96], [-1.1, 0.96]], 0.008, 0.014, P.glass);

  // wnętrze kabiny (widoczne przez szyby): ciemna wykładzina, deska rozdzielcza, fotele, kierownica
  const IN = P.interior, SEAT = P.seat;
  // wyściółka odsunięta 1–2 cm od ścian, dachu i podłogi (bez tego z-fighting – ukośna „kratka” na ścianach)
  const lining = new THREE.Mesh(new THREE.BoxGeometry(x1 - 0.24 - (x0 + 0.09), 0.86, 2 * CAB_Z - 0.14), IN.clone());
  lining.material.side = THREE.BackSide; // widać tylko wewnętrzne ściany
  lining.position.set((x1 - 0.24 + x0 + 0.09) / 2, 2.45, 0);
  lining.receiveShadow = true;
  cab.add(lining);
  boxFromTo([x0 + 0.07, x1 - 0.06], [1.995, 2.005], [-CAB_Z + 0.05, CAB_Z - 0.05], IN, { r: 0.002, parent: cab }); // podłoga na linii okien
  mesh(plateGeom([[2.56, 2.0], [x1 - 0.06, 2.0], [x1 - 0.1, 2.16], [2.66, 2.22], [2.56, 2.16]], -CAB_Z + 0.06, CAB_Z - 0.06, (u, v, w) => [u, v, w]), IN, { parent: cab }); // deska rozdzielcza
  boxFromTo([2.58, 2.68], [2.18, 2.26], lr(0.38, 0.8), IN, { r: 0.02, parent: cab });   // osłona zegarów (przed kierowcą, lewa strona)
  for (const z of [0.58, -0.58]) {
    // fotel: oparcie z zagłówkiem (siedzisko poniżej linii okien)
    mesh(plateGeom([[-0.25, 0], [0.25, 0], [0.23, 0.6], [-0.23, 0.6]], 1.68, 1.8, (u, v, w) => [w + v * 0.12, 2.0 + v, z + u]), SEAT, { parent: cab });
    boxFromTo([1.79, 1.9], [2.64, 2.82], [z - 0.13, z + 0.13], SEAT, { r: 0.03, parent: cab });
  }
  // kierownica przed fotelem kierowcy (lewa strona, +z), pochylona do kierowcy
  const wheel = new THREE.Group();
  wheel.position.set(2.42, 2.3, 0.58);
  wheel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-0.55, 0.83, 0).normalize());
  mesh(new THREE.TorusGeometry(0.21, 0.017, 10, 36), IN, { parent: wheel });
  for (const a of [0, 2.1, 4.2]) mesh(rodGeom([0, 0, 0], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], 0.012), IN, { parent: wheel });
  cylinder(0.05, 0.05, IN, { axis: 'z', parent: wheel, seg: 16 });
  cab.add(wheel);
  mesh(rodGeom([2.42, 2.3, 0.58], [2.66, 2.12, 0.58], 0.03), IN, { parent: cab }); // kolumna kierownicy
  // górna część kabiny (cienkie, dwustronne panele: słupki, boki nad linią okien, ściana tylna, dach) bez
  // odbierania cieni – od środka (przez szyby) dawały „kratki” cienia (shadow acne); cień rzucają nadal
  for (const m of cab.children) {
    if (!m.isMesh || m.material !== P.cab) continue;
    m.geometry.computeBoundingBox();
    if (m.geometry.boundingBox.min.y > 1.9 || m.position.y > 1.9) m.receiveShadow = false;
  }
  // wnętrze za szybą bez cieni (cienkie, drobne elementy dawały „kratki” cienia – shadow acne)
  for (const o of [lining, wheel, ...cab.children.filter((c) => c.isMesh && (c.material === IN || c.material === SEAT))]) {
    o.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
  }
  for (const z of [-0.55, 0.45]) mesh(rodGeom([x1 - 0.02, 2.04, z], [x1 - 0.07, 2.34, z + 0.45], 0.008), P.chassis, { parent: cab });
  // osłona przeciwsłoneczna nad szybą
  mesh(plateGeom([[-1.2, 0], [1.2, 0], [1.16, 0.22], [-1.16, 0.22]], 0, 0.03, (u, v, w) => [x1 - 0.24 + v, 3.01 - 0.12 * v + w, u]), P.chassis, { parent: cab });
  // atrapa: ramka i poziome listwy
  boxFromTo([x1 - 0.01, x1 + 0.012], [1.36, 1.9], [-0.82, 0.82], P.chassis, { r: 0.01, parent: cab });
  merged(Array.from({ length: 7 }, (_, i) => boxGeom(0.025, 0.03, 1.56, [x1 + 0.02, 1.42 + i * 0.07, 0], 0.006)), M.steelMachined, { parent: cab });
  // reflektory (zespolone, przy narożnikach pod atrapą) i kierunkowskazy
  for (const s of [1, -1]) {
    boxFromTo([x1 - 0.02, x1 + 0.03], [1.24, 1.42], lr(s * 0.86, s * 1.16), P.chassis, { r: 0.02, parent: cab });
    boxFromTo([x1 + 0.025, x1 + 0.04], [1.26, 1.4], lr(s * 0.89, s * 1.04), P.lens, { r: 0.012, parent: cab });
    boxFromTo([x1 + 0.025, x1 + 0.04], [1.28, 1.38], lr(s * 1.06, s * 1.13), P.lamp, { r: 0.01, parent: cab });
  }
  // zderzak przedni z halogenami i stopniem pośrodku
  boxFromTo([x1 - 0.12, x1 + 0.06], [0.66, 1.14], [-1.24, 1.24], P.chassis, { r: 0.04, parent: g });
  for (const s of [1, -1]) cylinder(0.06, 0.03, P.lens, { axis: 'x', pos: [x1 + 0.065, 0.85, s * 0.95], parent: g, seg: 20 });
  boxFromTo([x1 + 0.0, x1 + 0.1], [0.62, 0.66], [-0.3, 0.3], M.steelMachined, { r: 0.006, parent: g });

  // nadkola nad kołami przedniej osi (ciemne, łukowe) i stopnie wejściowe za kołem
  for (const s of [1, -1]) {
    const arch = new THREE.CylinderGeometry(WHEEL_R + 0.1, WHEEL_R + 0.1, 0.42, 24, 1, true, Math.PI * 0.5 - 1.25, 2.5);
    arch.rotateX(Math.PI / 2);
    arch.rotateZ(Math.PI / 2);
    mesh(arch, P.rubber, { pos: [AXLES[0], WHEEL_R, s * 1.05], parent: g });
    for (const [y0, y1] of [[0.5, 0.54], [0.8, 0.84]]) {
      boxFromTo([1.0, 1.42], [y0, y1], lr(s * 0.98, s * 1.2), M.steelMachined, { r: 0.008, parent: g });
    }
    boxFromTo([1.0, 1.42], [0.46, 1.12], lr(s * 0.96, s * 0.99), P.chassis, { r: 0.006, parent: g });
    // drzwi: szczeliny, klamka, szyba boczna (z małą szybką przy słupku)
    const zf = s * (CAB_Z + 0.004);
    for (const x of [1.45, 2.62]) boxFromTo([x - 0.006, x + 0.006], [1.22, 2.92], lr(zf, zf + s * 0.004), P.chassis, { r: 0.002, parent: cab });
    boxFromTo([1.45, 2.62], [1.22, 1.228], lr(zf, zf + s * 0.004), P.chassis, { r: 0.002, parent: cab });
    boxFromTo([1.6, 1.78], [1.98, 2.02], lr(zf, zf + s * 0.025), M.steelMachined, { r: 0.008, parent: cab });
    mesh(plateGeom([[1.52, 2.1], [2.48, 2.1], [2.68, 2.1], [2.62, 2.84], [1.52, 2.84]], zf - s * 0.004, zf + s * 0.008, (u, v, w) => [u, v, w]), P.glass, { parent: cab });
    // uchwyt przy wejściu
    mesh(rodGeom([1.4, 1.35, s * (CAB_Z + 0.06)], [1.4, 2.2, s * (CAB_Z + 0.06)], 0.014), M.steelMachined, { parent: cab });
    // lusterka: główne i szerokokątne na ramionach od słupka A
    const zA = s * (CAB_Z - 0.05);
    mesh(rodGeom([x1 - 0.12, 2.72, zA], [x1 + 0.05, 2.7, s * (CAB_Z + 0.24)], 0.014), P.chassis, { parent: cab });
    mesh(rodGeom([x1 - 0.08, 2.18, zA], [x1 + 0.05, 2.2, s * (CAB_Z + 0.24)], 0.014), P.chassis, { parent: cab });
    boxFromTo([x1 + 0.02, x1 + 0.1], [2.28, 2.74], lr(s * (CAB_Z + 0.2), s * (CAB_Z + 0.4)), P.chassis, { r: 0.02, parent: cab });
    boxFromTo([x1 + 0.015, x1 + 0.025], [2.31, 2.71], lr(s * (CAB_Z + 0.215), s * (CAB_Z + 0.385)), P.mirror, { r: 0.004, parent: cab });
    boxFromTo([x1 + 0.02, x1 + 0.1], [2.0, 2.2], lr(s * (CAB_Z + 0.22), s * (CAB_Z + 0.38)), P.chassis, { r: 0.02, parent: cab });
  }
  // kogut (światło ostrzegawcze) na belce na dachu
  boxFromTo([1.15, 1.35], [3.08, 3.12], [-0.6, 0.6], P.chassis, { r: 0.01, parent: cab });
  const beacon = new THREE.Group();
  beacon.position.set(1.25, 3.12, 0);
  cylinder(0.075, 0.035, P.chassis, { pos: [0, 0.018, 0], parent: beacon, seg: 20 });
  cylinder(0.065, 0.13, P.lamp, { pos: [0, 0.1, 0], parent: beacon, seg: 20 });
  cab.add(beacon);
  // tylna ściana kabiny: osłona przewodów i błotnik między kabiną a żurawiem
  boxFromTo([0.62, 0.78], [1.15, 2.4], [-0.5, 0.5], P.chassis, { r: 0.01, parent: g });
  return beacon;
}

// ======================= SKRZYNIA =======================
function buildBed(g) {
  boxFromTo(BED.x, [1.12, 1.22], [-BED.z, BED.z], P.chassis, { r: 0.01, parent: g });
  const n = 15;
  for (let i = 0; i < n; i++) {
    const z0 = -BED.z + (i * 2 * BED.z) / n;
    boxFromTo(BED.x, [1.22, BED.y], [z0 + 0.004, z0 + (2 * BED.z) / n - 0.004], P.timber, { r: 0.006, parent: g });
  }
  // burty aluminiowe (niskie, opuszczane) i ściana przednia
  for (const s of [1, -1]) {
    boxFromTo(BED.x, [BED.y, BED.y + 0.4], lr(s * (BED.z - 0.03), s * BED.z), M.steelMachined, { r: 0.006, parent: g });
    for (const x of [-5.4, -3.8, -2.2]) boxFromTo([x - 0.02, x + 0.02], [BED.y, BED.y + 0.4], lr(s * BED.z, s * (BED.z + 0.015)), P.chassis, { r: 0.004, parent: g });
  }
  boxFromTo([BED.x[0], BED.x[0] + 0.03], [BED.y, BED.y + 0.4], [-BED.z, BED.z], M.steelMachined, { r: 0.006, parent: g });
  boxFromTo([BED.x[1] - 0.04, BED.x[1]], [BED.y, BED.y + 0.85], [-BED.z, BED.z], P.chassis, { r: 0.01, parent: g });
  // podkładki drewniane pod zestawy kołowe (dwa stanowiska)
  for (const x of [-6.0, -4.9, -4.05, -2.95]) boxFromTo([x - 0.08, x + 0.08], [BED.y, BED.y + 0.1], [-1.1, 1.1], P.timber, { r: 0.01, parent: g });
}

// ======================= PODPORY =======================
function buildOutriggers(g) {
  return OUTRIGGERS.map(({ x, max }) => {
    const o = { x, max, beams: [], legs: [] };
    boxFromTo([x - 0.2, x + 0.2], [1.02, 1.3], [-1.2, 1.2], P.crane, { r: 0.02, parent: g }); // obudowa belek wysuwnych
    for (const s of [1, -1]) {
      const beam = new THREE.Group();
      beam.position.set(x, 1.16, 0);
      boxFromTo([-0.14, 0.14], [-0.11, 0.11], lr(s * 0.2, s * 1.3), P.crane, { r: 0.015, parent: beam });
      // pasy ostrzegawcze na końcu belki
      for (let i = 0; i < 3; i++) boxFromTo([-0.145, 0.145], [-0.115, 0.115], lr(s * (1.0 + i * 0.1), s * (1.05 + i * 0.1)), P.red, { r: 0.004, parent: beam });
      // siłownik nogi
      cylinder(0.08, 0.8, P.crane, { pos: [0, -0.18, s * 1.36], parent: beam, seg: 20 });
      cylinder(0.09, 0.05, P.crane, { pos: [0, 0.2, s * 1.36], parent: beam, seg: 20 });
      mesh(rodGeom([0, 0.18, s * 1.36], [0, 0.32, s * 1.45], 0.012), P.rubber, { parent: beam }); // przewód hydrauliczny
      const leg = new THREE.Group();
      leg.position.set(0, -0.55, s * 1.36);
      cylinder(0.055, 1.0, P.chrome, { pos: [0, 0.5, 0], parent: leg, seg: 16 });
      cylinder(0.18, 0.045, P.crane, { pos: [0, 0.023, 0], parent: leg, seg: 24 }); // stopa
      beam.add(leg);
      g.add(beam);
      o.beams.push({ obj: beam, s });
      o.legs.push(leg);
      const pad = box(0.55, PAD_H, 0.55, P.timber, { r: 0.01 });
      g.add(pad);
      leg.userData.pad = pad;
    }
    return o;
  });
}

// ======================= ŻURAW PRZEGUBOWY =======================
function buildCrane(g) {
  const c = {};
  // --- podstawa z mechanizmem obrotu (stała, na ramie samochodu) ---
  boxFromTo([-0.42, 0.42], [1.3, 1.56], [-0.78, 0.78], P.crane, { r: 0.03, parent: g });
  for (const sx of [1, -1]) {
    // dwa siłowniki obrotu z listwą zębatą (wzdłuż z) – widoczne tłoczyska na końcach
    cylinder(0.09, 1.5, P.crane, { axis: 'z', pos: [sx * 0.3, 1.43, 0], parent: g, seg: 20 });
    for (const sz of [1, -1]) {
      cylinder(0.1, 0.06, P.crane, { axis: 'z', pos: [sx * 0.3, 1.43, sz * 0.78], parent: g, seg: 20 });
      cylinder(0.04, 0.12, P.chrome, { axis: 'z', pos: [sx * 0.3, 1.43, sz * 0.86], parent: g, seg: 14 });
    }
  }
  cylinder(0.36, 0.08, M.steelMachined, { pos: [0, 1.6, 0], parent: g, seg: 40 }); // łożysko obrotu

  // --- stanowisko sterowania przy podstawie (strona -z, od toru) ---
  const desk = new THREE.Group();
  desk.position.set(-0.05, 0, -1.2);
  g.add(desk);
  boxFromTo([-0.35, 0.35], [1.42, 1.62], [-0.16, 0.0], P.chassis, { r: 0.015, parent: desk }); // blok zaworów
  for (let i = 0; i < 6; i++) {
    const x = -0.27 + i * 0.108;
    mesh(rodGeom([x, 1.6, -0.1], [x, 1.86, -0.18], 0.009), M.steelMachined, { parent: desk });
    mesh(new THREE.SphereGeometry(0.022, 14, 10), P.red, { pos: [x, 1.87, -0.185], parent: desk });
  }
  // osłona dźwigni (pałąk), manometr i podest operatora
  mesh(rodGeom([-0.42, 1.55, -0.18], [-0.42, 2.0, -0.26], 0.014), M.steelMachined, { parent: desk });
  mesh(rodGeom([0.42, 1.55, -0.18], [0.42, 2.0, -0.26], 0.014), M.steelMachined, { parent: desk });
  mesh(rodGeom([-0.42, 2.0, -0.26], [0.42, 2.0, -0.26], 0.014), M.steelMachined, { parent: desk });
  cylinder(0.045, 0.03, M.steelMachined, { axis: 'z', pos: [0.28, 1.52, -0.17], parent: desk, seg: 20 });
  boxFromTo([-0.4, 0.4], [0.5, 0.54], [-0.5, -0.04], M.steelMachined, { r: 0.006, parent: desk });
  mesh(rodGeom([0, 0.54, -0.04], [0, 1.42, -0.04], 0.02), P.chassis, { parent: desk });

  // --- obrotnica: kolumna ---
  const slew = new THREE.Group();
  g.add(slew);
  c.slew = slew;
  cylinder(0.33, 0.12, P.crane, { pos: [0, 1.7, 0], parent: slew, seg: 36 });
  // kolumna (skrzynkowa, zwężana ku górze) z głowicą przegubu
  merged([boxGeom(0.46, 0.3, 0.42, [0, 1.91, 0], 0.04)], P.crane, { parent: slew });
  mesh(plateGeom([[-0.22, 0], [0.22, 0], [0.16, 0.42], [-0.16, 0.42]], -0.18, 0.18, (u, v, w) => [u, 2.03 + v, w]), P.crane, { parent: slew });
  for (const sz of [1, -1]) {
    // ucha przegubu ramienia głównego (płyty boczne)
    mesh(plateGeom([[-0.2, 0], [0.2, 0], [0.16, 0.36], [P1.x, 0.42], [-0.12, 0.36]], sz * 0.15, sz * 0.19, (u, v, w) => [u, 2.0 + v, w]), P.crane, { parent: slew });
    // ucha siłownika podnoszenia z przodu kolumny
    boxFromTo([0.22, 0.38], [1.78, 1.94], lr(sz * 0.06, sz * 0.1), P.crane, { r: 0.008, parent: slew });
  }
  cylinder(0.05, 0.42, M.steelMachined, { axis: 'z', pos: [P1.x, P1.y, 0], parent: slew, seg: 18 });
  cylinder(0.035, 0.24, M.steelMachined, { axis: 'z', pos: [0.3, 1.86, 0], parent: slew, seg: 14 });
  // przewody hydrauliczne wzdłuż kolumny
  for (const z of [0.05, -0.05]) mesh(rodGeom([-0.24, 1.62, z], [-0.2, 2.3, z * 1.5], 0.012), P.rubber, { parent: slew });

  // --- ramię główne (lokalnie wzdłuż +x od przegubu kolumny) ---
  const boom1 = new THREE.Group();
  boom1.position.set(P1.x, P1.y, 0);
  slew.add(boom1);
  c.boom1 = boom1;
  // skrzynka o przekroju zwężanym do przegubu ramienia składanego
  mesh(plateGeom([[-0.18, -0.17], [L1 + 0.05, -0.12], [L1 + 0.16, KNUCKLE_OFF + 0.12], [L1 - 0.15, KNUCKLE_OFF + 0.12], [0.4, 0.17], [-0.18, 0.17]], -0.13, 0.13, (u, v, w) => [u, v, w]), P.crane, { parent: boom1 });
  cylinder(0.055, 0.34, M.steelMachined, { axis: 'z', pos: [L1, KNUCKLE_OFF, 0], parent: boom1, seg: 18 });
  for (const sz of [1, -1]) boxFromTo([0.34, 0.5], [0.17, 0.25], lr(sz * 0.05, sz * 0.09), P.crane, { r: 0.006, parent: boom1 }); // ucha siłownika składania
  for (const sz of [1, -1]) boxFromTo([0.7, 0.86], [-0.25, -0.17], lr(sz * 0.05, sz * 0.09), P.crane, { r: 0.006, parent: boom1 }); // ucha siłownika podnoszenia
  for (const z of [0.1, 0.14]) mesh(rodGeom([0.1, 0.18, z], [L1 - 0.1, KNUCKLE_OFF + 0.13, z], 0.011), P.rubber, { parent: boom1 }); // przewody

  // --- ramię składane (lokalnie wzdłuż +x od przegubu) z dźwignią za przegubem ---
  const boom2 = new THREE.Group();
  boom2.position.set(L1, KNUCKLE_OFF, 0);
  boom1.add(boom2);
  c.boom2 = boom2;
  mesh(plateGeom([[-0.36, 0.26], [-0.12, 0.14], [L2, 0.13], [L2, -0.13], [0.1, -0.15], [-0.18, -0.06]], -0.11, 0.11, (u, v, w) => [u, v, w]), P.crane, { parent: boom2 });
  cylinder(0.04, 0.3, M.steelMachined, { axis: 'z', pos: [-0.3, 0.2, 0], parent: boom2, seg: 14 });
  for (const z of [0.12, -0.12]) mesh(rodGeom([0.0, 0.14, z], [L2 - 0.2, 0.135, z], 0.01), P.rubber, { parent: boom2 });
  // teleskopy (wysuwane z końca ramienia składanego)
  const tele1 = new THREE.Group(), tele2 = new THREE.Group();
  boom2.add(tele1); tele1.add(tele2);
  c.tele1 = tele1; c.tele2 = tele2;
  boxFromTo([0.5, L2 + 0.08], [-0.105, 0.105], [-0.088, 0.088], P.crane, { r: 0.015, parent: tele1 });
  boxFromTo([0.8, L2 + 0.16], [-0.085, 0.085], [-0.07, 0.07], P.crane, { r: 0.012, parent: tele2 });
  // ślizgi teleskopów (nakładki na końcach) i głowica końcowa z krętlikiem haka
  boxFromTo([L2 + 0.04, L2 + 0.08], [-0.11, 0.11], [-0.093, 0.093], P.chassis, { r: 0.006, parent: tele1 });
  boxFromTo([L2 + 0.1, L2 + 0.2], [-0.11, 0.09], [-0.08, 0.08], P.crane, { r: 0.012, parent: tele2 });
  const tip = new THREE.Group();
  tip.position.set(L2 + TIP, -0.12, 0);
  tele2.add(tip);
  c.tip = tip;
  cylinder(0.025, 0.18, M.steelMachined, { axis: 'z', pos: [0, 0.03, 0], parent: tip, seg: 12 });

  // --- siłowniki ---
  c.ramLift = new Ram(0.1, 0.06, 0.62, { parent: slew });
  c.ramFold = new Ram(0.085, 0.05, 0.75, { parent: slew });
  c.ramTele = new Ram(0.05, 0.03, 0.9, { parent: slew });

  // --- krętlik z ogniwem, hak, zawiesie łańcuchowe ---
  c.link = new Stretch(0.016, M.steelRaw, { parent: g, seg: 10 });
  const hook = new THREE.Group();
  g.add(hook);
  c.hook = hook;
  cylinder(0.04, 0.08, P.orange, { pos: [0, 0.03, 0], parent: hook, seg: 18 });        // krętlik
  boxFromTo([-0.05, 0.05], [-0.1, -0.01], [-0.035, 0.035], P.orange, { r: 0.012, parent: hook });
  const hookGeo = new THREE.TorusGeometry(0.065, 0.019, 10, 28, Math.PI * 1.45);
  hookGeo.rotateZ(Math.PI * 0.78);
  mesh(hookGeo, P.orange, { pos: [0, -0.17, 0], parent: hook });
  mesh(rodGeom([0.062, -0.16, 0], [0.03, -0.1, 0], 0.008), M.steelMachined, { parent: hook }); // zapadka
  c.ring = mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 20), M.steelRaw, { parent: g });  // ogniwo główne zawiesia
  c.slings = [new Stretch(0.011, M.steelRaw, { parent: g, seg: 8 }), new Stretch(0.011, M.steelRaw, { parent: g, seg: 8 })];
  return c;
}
