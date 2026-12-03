// Drobne rekwizyty stanowiska pracy: klin pod koło (na szynie) i tablica oznakowania miejsca pracy.
// Wymiary SZACUNKOWE. Bez marek i napisów firm.
import { THREE, M, P, mesh, canvasTexture, noPick } from './common.js';
import { boxFromTo, rodGeom, plateGeom } from '../../lib/geom.js';

// Klin pod koło: stalowa płoza na główce szyny, klin dosunięty do koła.
// Początek: środek styku płozy z główką szyny pod kołem (koło od strony +x), x – wzdłuż szyny.
export function buildChock() {
  const g = new THREE.Group();
  g.name = 'klin';
  // płoza (cienka blacha na główce, z bocznymi prowadnicami obejmującymi główkę)
  boxFromTo([-0.32, 0.04], [0, 0.012], [-0.045, 0.045], M.steelRaw, { r: 0.003, parent: g });
  for (const s of [1, -1]) boxFromTo([-0.3, 0.0], [-0.04, 0.006], [s * 0.04, s * 0.048].sort((a, b) => a - b), M.steelRaw, { r: 0.002, parent: g });
  // klin: lico od strony koła (+x) pochylone pod obwód koła
  const outline = [[-0.3, 0.012], [0.03, 0.012], [0.0, 0.08], [-0.06, 0.13], [-0.14, 0.13]];
  mesh(plateGeom(outline, -0.04, 0.04, (u, v, w) => [u, v, w]), P.red, { parent: g });
  // uchwyt
  mesh(rodGeom([-0.24, 0.02, 0], [-0.3, 0.16, 0], 0.01), M.steelRaw, { parent: g });
  mesh(rodGeom([-0.3, 0.16, -0.04], [-0.3, 0.16, 0.04], 0.012), P.rubber, { parent: g });
  noPick(g);
  return { object: g };
}

// Tablica oznakowania miejsca pracy na stojaku. Początek: podstawa stojaka na ziemi; tablica w płaszczyźnie x–y (lico +z).
export function buildSign({ text = ['WAGON', 'W NAPRAWIE'] } = {}) {
  const g = new THREE.Group();
  g.name = 'tablica';
  const W = 0.6, H = 0.4, Y = 1.25;
  // stojak: dwie nogi rozkładane (trójkąt) i słupek
  mesh(rodGeom([0, 0, -0.3], [0, Y, 0], 0.016), P.chassis, { parent: g });
  mesh(rodGeom([0, 0, 0.3], [0, Y, 0], 0.016), P.chassis, { parent: g });
  mesh(rodGeom([0, 0.35, -0.21], [0, 0.35, 0.21], 0.008), P.chassis, { parent: g });
  // płyta tablicy z obrzeżem
  boxFromTo([-W / 2, W / 2], [Y - 0.02, Y + H], [0.012, 0.02], P.chassis, { r: 0.004, parent: g });
  const tex = canvasTexture(600, 400, (ctx, w, h) => {
    ctx.fillStyle = '#f2f0ea'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b3261e'; ctx.lineWidth = 34; ctx.strokeRect(17, 17, w - 34, h - 34);
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 74px Arial, Helvetica, sans-serif';
    text.forEach((t, i) => ctx.fillText(t, w / 2, h / 2 + (i - (text.length - 1) / 2) * 92));
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.01, H + 0.01), new THREE.MeshStandardMaterial({ map: tex, color: tex ? 0xffffff : 0xdddddd, roughness: 0.55 }));
  face.position.set(0, Y - 0.02 + (H + 0.02) / 2, 0.021);
  face.castShadow = true;
  g.add(face);
  noPick(g);
  return { object: g };
}
