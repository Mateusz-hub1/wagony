// Przenośny agregat hydrauliczny (zasilanie podnośników) – rekwizyt pokazu, bez marek i napisów.
// Rama rurowa (płozy z uchwytami), zbiornik oleju, silnik z pompą, blok dwóch zaworów z dźwigniami
// (osobno dla każdego podnośnika), manometr, kontrolka pracy, dwa wyjścia węży (szybkozłączki).
// Początek: na ziemi pod środkiem ramy; wyjścia węży z przodu (+x). Wymiary SZACUNKOWE.
import { THREE, M, P, mesh, Hose, noPick } from './common.js';
import { box, boxFromTo, cylinder, rodGeom, bolts } from '../../lib/geom.js';

const L = 0.82, W = 0.52;

export function buildPowerUnit() {
  const g = new THREE.Group();
  g.name = 'agregat_hydrauliczny';
  const body = new THREE.Group();   // część drgająca w czasie pracy
  g.add(body);
  // rama: płozy i pałąki do przenoszenia
  for (const s of [1, -1]) {
    mesh(rodGeom([-L / 2, 0.025, s * W / 2], [L / 2, 0.025, s * W / 2], 0.022), M.steelMachined, { parent: g });
    mesh(rodGeom([-L / 2 + 0.05, 0.03, s * W / 2], [-L / 2 + 0.05, 0.62, s * W / 2], 0.018), M.steelMachined, { parent: g });
    mesh(rodGeom([L / 2 - 0.05, 0.03, s * W / 2], [L / 2 - 0.05, 0.62, s * W / 2], 0.018), M.steelMachined, { parent: g });
    mesh(rodGeom([-L / 2 + 0.05, 0.62, s * W / 2], [L / 2 - 0.05, 0.62, s * W / 2], 0.018), M.steelMachined, { parent: g });
  }
  // zbiornik oleju z wlewem i wskaźnikiem poziomu
  box(0.6, 0.24, 0.42, P.jack, { r: 0.02, pos: [0, 0.17, 0], parent: body });
  cylinder(0.03, 0.04, P.chassis, { pos: [-0.2, 0.31, 0.12], parent: body, seg: 16 });
  boxFromTo([0.12, 0.22], [0.12, 0.22], [0.21, 0.214], P.glass, { r: 0.004, parent: body });
  // silnik z pompą (żebra chłodzące) na zbiorniku
  const motor = new THREE.Group();
  motor.position.set(-0.08, 0.42, -0.02);
  body.add(motor);
  cylinder(0.12, 0.3, P.chassis, { axis: 'x', parent: motor, seg: 28 });
  for (let i = 0; i < 9; i++) cylinder(0.135, 0.008, P.chassis, { axis: 'x', pos: [-0.12 + i * 0.03, 0, 0], parent: motor, seg: 28 });
  cylinder(0.08, 0.08, M.steelMachined, { axis: 'x', pos: [0.19, 0, 0], parent: motor, seg: 20 });   // pompa
  box(0.14, 0.16, 0.2, P.orange, { r: 0.03, pos: [-0.22, 0.02, 0], parent: motor });                 // osłona rozrusznika
  // blok zaworów z dwiema dźwigniami (z przodu) i manometr
  box(0.1, 0.12, 0.3, M.steelMachined, { r: 0.01, pos: [0.27, 0.36, 0.0], parent: body });
  for (const z of [0.08, -0.08]) {
    mesh(rodGeom([0.3, 0.42, z], [0.36, 0.6, z], 0.008), M.steelMachined, { parent: body });
    mesh(new THREE.SphereGeometry(0.02, 12, 8), P.red, { pos: [0.36, 0.61, z], parent: body });
  }
  cylinder(0.045, 0.025, M.steelMachined, { axis: 'x', pos: [0.33, 0.33, 0.17], parent: body, seg: 20 });
  // kontrolka pracy (świeci, gdy agregat pracuje)
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x3a6b3a, emissive: 0x33ff55, emissiveIntensity: 0, roughness: 0.3 });
  const lamp = mesh(new THREE.SphereGeometry(0.018, 14, 10), lampMat, { pos: [0.33, 0.33, -0.15], parent: body });
  bolts([[0.27, 0.42, 0.12], [0.27, 0.42, -0.12]].map((pos) => ({ pos })), 0.01, M.bolt, { parent: body, stick: 0 });
  // wyjścia węży (szybkozłączki)
  const outlets = [new THREE.Vector3(0.36, 0.25, 0.1), new THREE.Vector3(0.36, 0.25, -0.1)];
  for (const o of outlets) cylinder(0.022, 0.07, M.steelMachined, { axis: 'x', pos: [o.x - 0.03, o.y, o.z], parent: body, seg: 16 });

  // węże (koniec ustawiany w scenie: punkty pośrednie podaje scenariusz, w układzie świata)
  const hoses = outlets.map(() => new Hose(0.013, P.rubber, { parent: g, seg: 80 }));
  function routeHose(i, worldPoints) {
    g.updateMatrixWorld(true);
    const start = body.localToWorld(outlets[i].clone());
    const out = body.localToWorld(outlets[i].clone().add(new THREE.Vector3(0.12, -0.05, 0)));
    hoses[i].set([start, out, ...worldPoints].map((p) => g.worldToLocal(p.clone())));
  }

  noPick(g);
  return {
    object: g,
    routeHose,
    // praca: on – 0..1 (kontrolka), T – czas pokazu (drgania silnika, ok. 1 mm)
    set(on, T = 0) {
      lampMat.emissiveIntensity = on * 1.4;
      body.position.set(Math.sin(T * 91) * 0.0012 * on, Math.sin(T * 137) * 0.0008 * on, Math.sin(T * 73) * 0.0010 * on);
    },
  };
}
