// Kostka orientacji widoku (prawy górny róg widoku 3D).
// Rysowana tym samym rendererem co scena (mały wycinek canvasu, bez drugiego kontekstu WebGL),
// obraca się razem z kamerą. Kliknięcie ściany ustawia kamerę na wprost tej ściany.
// Układ wagonu: x wzdłuż (przód = +x), y w górę, z w poprzek (prawy bok = +z, patrząc w stronę +x).
import * as THREE from 'three';

// Ściany w kolejności materiałów BoxGeometry: +x, -x, +y, -y, +z, -z
const FACES = [
  { label: 'PRZÓD', dir: [1, 0, 0] },
  { label: 'TYŁ', dir: [-1, 0, 0] },
  { label: 'GÓRA', dir: [0, 1, 0.0001] },
  { label: 'DÓŁ', dir: null },           // pod podłogę kamera nie schodzi
  { label: 'BOK P', dir: [0, 0, 1] },
  { label: 'BOK L', dir: [0, 0, -1] },
];

export class ViewCube {
  constructor(viewer, el, { onPick }) {
    this.viewer = viewer;
    this.el = el;           // element HTML nad canvasem (łapie mysz, wyznacza położenie)
    this.onPick = onPick;   // onPick(kierunek widoku)
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 10);
    this.hover = -1;
    this.colors = null;

    this.materials = FACES.map(() => new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.cube = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.75, 1.75), this.materials);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(this.cube.geometry),
      new THREE.LineBasicMaterial({ toneMapped: false })
    );
    this.edges = edges;
    this.scene.add(this.cube, edges);

    this.ray = new THREE.Raycaster();
    const ndc = (e) => {
      const r = el.getBoundingClientRect();
      return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    el.addEventListener('pointermove', (e) => this.setHover(this.faceAt(ndc(e))));
    el.addEventListener('pointerleave', () => this.setHover(-1));
    el.addEventListener('click', (e) => {
      const f = this.faceAt(ndc(e));
      const dir = FACES[f]?.dir;
      if (dir) this.onPick(new THREE.Vector3(...dir));
    });
  }

  // Indeks ściany pod kursorem (-1 = brak)
  faceAt(v) {
    this.syncCamera();
    this.ray.setFromCamera(v, this.camera);
    const hit = this.ray.intersectObject(this.cube, false)[0];
    return hit ? hit.face.materialIndex : -1;
  }

  setHover(i) {
    if (FACES[i] && !FACES[i].dir) i = -1;
    if (i === this.hover) return;
    this.hover = i;
    this.el.style.cursor = i >= 0 ? 'pointer' : 'default';
    this.paint();
    this.viewer.invalidate();
  }

  // Kolory z motywu strony: { face, faceHover, text, textHover, line }
  setColors(colors) {
    this.colors = colors;
    this.edges.material.color.set(colors.line);
    this.paint();
  }

  // Tekstury ścian (napis na tle)
  paint() {
    if (!this.colors) return;
    const c = this.colors;
    FACES.forEach((f, i) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const g = canvas.getContext('2d');
      const hot = i === this.hover;
      g.fillStyle = hot ? c.faceHover : c.face;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = hot ? c.textHover : c.text;
      g.font = '700 30px system-ui, -apple-system, "Segoe UI", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(f.label, 64, 66);
      const old = this.materials[i].map;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.materials[i].map = tex;
      this.materials[i].needsUpdate = true;
      old?.dispose();
    });
  }

  // Kamera kostki patrzy z tego samego kierunku co kamera główna
  syncCamera() {
    const main = this.viewer.camera;
    this.camera.quaternion.copy(main.quaternion);
    this.camera.position.set(0, 0, 5).applyQuaternion(main.quaternion);
    this.camera.updateMatrixWorld();
  }

  // Rysowanie w prawym górnym rogu canvasu (po narysowaniu sceny)
  render() {
    const el = this.el;
    if (!el.offsetWidth) return; // kostka ukryta (telefon)
    const r = this.viewer.renderer;
    const canvas = this.viewer.canvas.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const x = box.left - canvas.left;
    const y = canvas.bottom - box.bottom; // WebGL liczy od dołu
    const s = box.width;
    this.syncCamera();
    const full = r.getViewport(new THREE.Vector4());
    const autoClear = r.autoClear;
    r.autoClear = false;
    r.setScissorTest(true);
    r.setScissor(x, y, s, s);
    r.setViewport(x, y, s, s);
    r.clearDepth();
    r.render(this.scene, this.camera);
    r.setScissorTest(false);
    r.setViewport(full);
    r.autoClear = autoClear;
  }
}
