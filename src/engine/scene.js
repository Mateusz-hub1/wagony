// Scena 3D: renderer, kamera, światło (HDRI), cienie, sterowanie myszką.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildTrack } from '../lib/track.js';
import { perf } from './device.js';

// Domyślny kierunek patrzenia kamery (skos z góry, z boku wagonu)
const DEFAULT_DIR = new THREE.Vector3(0.75, 0.45, 1).normalize();

export class Viewer {
  constructor(canvas) {
    this.canvas = canvas;

    // --- Renderer z tone mappingiem ACES i miękkimi cieniami ---
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(perf.pixelRatio); // na telefonie niższa (patrz device.js)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = perf.shadowType;
    // Na telefonie mapa cieni liczona tylko po zmianie sceny (nie przy każdym obrocie kamery)
    this.renderer.shadowMap.autoUpdate = !perf.staticShadows;

    // --- Scena i oświetlenie HDRI (RoomEnvironment) ---
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdfe3e7);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.9;

    // Światło kierunkowe tylko do rzucania cieni
    this.sun = new THREE.DirectionalLight(0xffffff, 1.6);
    this.sun.position.set(6, 14, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(perf.shadowMapSize, perf.shadowMapSize);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = perf.shadowRadius;
    this.scene.add(this.sun, this.sun.target);
    this.sunOffset = new THREE.Vector3(6, 14, 8); // kierunek do słońca (pokaz zmienia go na niższe słońce)
    this.setShadowArea(new THREE.Vector3(), 9);

    // Podłoże: tylko cienie (ShadowMaterial) – samo ma kolor tła, więc nie ma widocznej krawędzi
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1000, 1000),
      new THREE.ShadowMaterial({ opacity: 0.4 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.45; // pod spodem podsypki toru
    ground.receiveShadow = true;
    this.ground = ground;
    this.scene.add(ground);
    // siatka co 1 m (i co 5 m), zanikająca z odległością – patrz makeGrid()
    this.grid = makeGrid();
    this.grid.position.y = -0.449;
    this.scene.add(this.grid);
    // tor: materiały zapamiętane, żeby przyciemniać je w motywie ciemnym i przy wejściu głęboko
    this.track = buildTrack();
    this.track.traverse((o) => {
      if (o.isMesh) {
        o.material.userData.baseColor = o.material.color.clone();
        o.material.userData.baseEnv = o.material.envMapIntensity ?? 1;
      }
    });
    this.trackDim = false;
    this.scene.add(this.track);

    // --- Kamera i sterowanie myszką ---
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.01, 400);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.15;
    this.controls.maxDistance = 80;
    this.controls.maxPolarAngle = Math.PI * 0.495; // nie schodzimy pod podłogę
    // dotyk: jeden palec obraca, dwa palce przybliżają i przesuwają
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

    this.fly = null;          // trwający przelot kamery
    this.frameCallbacks = [];
    this.afterRender = [];    // rysowanie nakładek po scenie (np. kostka orientacji)
    this.setTheme('dark');
    // Rysowanie na żądanie: klatka jest rysowana tylko wtedy, gdy coś się zmieniło
    // (ruch kamery, animacja, podświetlenie...). Zmiany zgłasza się przez invalidate().
    this.dirty = true;
    this.clock = new THREE.Clock();

    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  // Kolory tła, podłoża i siatki zależnie od motywu strony (ciemny / jasny)
  setTheme(theme) {
    const dark = theme === 'dark';
    this.dark = dark;
    const bg = new THREE.Color(dark ? 0x1e2124 : 0xdde1e4);
    this.scene.background = bg;
    // mgła w kolorze tła – odległości dopasowywane do kamery w updateFog()
    this.scene.fog = new THREE.Fog(bg, 20, 80);
    this.ground.material.opacity = dark ? 0.5 : 0.22;
    const u = this.grid.material.uniforms;
    u.uColor.value.set(dark ? 0x8a949e : 0x5c666f);
    u.uOpacity.value = dark ? 0.38 : 0.26;
    this.applyTrackTone();
    this.updateFog();
    this.invalidate();
  }

  // Tor przyciemniony w motywie ciemnym; przy wejściu głęboko (np. maźnica) ukryty,
  // żeby jego krawędzie nie odcinały się od tła w zbliżeniu i w widoku z góry
  setTrackDim(dim) {
    if (dim === this.trackDim) return;
    this.trackDim = dim;
    this.track.visible = !dim;
    this.invalidate();
  }
  applyTrackTone() {
    const k = this.dark ? 0.5 : 1;
    this.track.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      m.color.copy(m.userData.baseColor).multiplyScalar(k);
      m.envMapIntensity = m.userData.baseEnv * (this.dark ? 0.6 : 1);
    });
  }

  // Mgła i zanikanie siatki zależnie od odległości kamery od punktu, na który patrzy:
  // blisko (maźnica) mgła zaczyna się tuż za częścią, daleko (cały wagon) – za wagonem.
  updateFog() {
    if (this.fogLock) return; // pokaz ustawia mgłę sam (src/show/environment.js)
    const d = this.camera ? this.camera.position.distanceTo(this.controls.target) : 20;
    const fog = this.scene.fog;
    fog.near = d * 1.25 + 1;
    fog.far = Math.min(d * 3 + 12, 300);
    const u = this.grid.material.uniforms;
    if (this.controls) u.uCenter.value.copy(this.controls.target);
    u.uFadeNear.value = d * 0.6 + 2;
    u.uFadeFar.value = d * 1.6 + 6;
  }

  resize() {
    const el = this.canvas.parentElement;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h); // pokaz: rysowanie z efektami (src/show/environment.js)
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  // Zgłoszenie, że obraz trzeba narysować od nowa (razem z cieniami)
  invalidate() {
    this.dirty = true;
    this.renderer.shadowMap.needsUpdate = true;
  }

  // Ustawia obszar, w którym liczone są cienie (mniejszy = ostrzejsze cienie)
  setShadowArea(center, radius) {
    this.shadowArea = { center: center.clone(), radius }; // do przywrócenia po zrzucie (snapshot)
    const r = Math.max(radius, 0.5);
    const cam = this.sun.shadow.camera;
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
    const far = Math.max(60, r * 4);
    cam.near = 0.1; cam.far = far;
    cam.updateProjectionMatrix();
    this.sun.target.position.copy(center);
    this.sun.position.copy(center).add(this.sunOffset.clone().setLength(far / 2));
    this.invalidate();
  }

  // Płynny przelot kamery, tak żeby cały obszar (box) był widoczny
  flyToBox(box, { dir = null, duration = 0.9 } = {}) {
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const fitFov = this.camera.aspect < 1 ? 2 * Math.atan(Math.tan(fov / 2) * this.camera.aspect) : fov;
    const dist = (sphere.radius / Math.sin(fitFov / 2)) * 1.05;
    const viewDir = dir ? dir.clone().normalize()
      : this.camera.position.clone().sub(this.controls.target).normalize();
    this.fly = {
      t: 0, duration,
      fromPos: this.camera.position.clone(), fromTarget: this.controls.target.clone(),
      toPos: sphere.center.clone().addScaledVector(viewDir, dist), toTarget: sphere.center.clone(),
    };
    this.setShadowArea(sphere.center, sphere.radius * 1.3);
    // bez animacji (np. pierwszy widok wagonu): kamera od razu na miejscu, żeby kolejny przelot
    // (np. do części z linku) startował z właściwego kierunku
    if (duration < 0.01) {
      this.camera.position.copy(this.fly.toPos);
      this.controls.target.copy(this.fly.toTarget);
      this.camera.lookAt(this.controls.target);
      this.fly = null;
      this.invalidate();
    }
  }

  // Zrzut widoku do obrazu (karta do druku): część (box) z kierunku bieżącej kamery,
  // na białym tle, w zadanym rozmiarze, bez kostki orientacji. Rysowanie i odczyt w jednym kroku,
  // więc nie trzeba preserveDrawingBuffer; potem wszystko wraca do stanu sprzed zrzutu.
  // only – zbiór siatek do pokazania (sama część, bez zasłaniającego ją pudła, toru i podłoża); null = cała scena
  // margin – zapas wokół części (1.08 = 8 %; karta zespołu – więcej, na numery po bokach)
  // overlay(ctx, cam, width, height) – rysowanie na gotowym obrazie (numery pozycji na karcie zespołu)
  snapshot(box, { width = 1600, height = 1000, only = null, margin = 1.08, overlay = null } = {}) {
    if (box.isEmpty()) return null;
    const r = this.renderer;
    const size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio();
    const theme = this.dark ? 'dark' : 'light';
    const shadow = this.shadowArea;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const cam = this.camera.clone();
    cam.aspect = width / height;
    // kadr dopasowany do pudełka części oglądanego z kierunku bieżącej kamery (ciaśniej niż kula)
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    cam.position.copy(sphere.center).addScaledVector(dir, 10);
    cam.lookAt(sphere.center);
    cam.updateMatrixWorld();
    const inv = cam.matrixWorldInverse;
    const center = sphere.center.clone().applyMatrix4(inv);
    // każdy narożnik musi się zmieścić: odległość ≥ |x| / tan(pół kąta) + przesunięcie narożnika ku kamerze
    const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / margin;
    const tanH = tanV * cam.aspect;
    let dist = 0;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv).sub(center);
      dist = Math.max(dist, Math.abs(p.x) / tanH + p.z, Math.abs(p.y) / tanV + p.z);
    }
    cam.position.copy(sphere.center).addScaledVector(dir, dist);
    cam.lookAt(sphere.center);
    cam.updateProjectionMatrix();
    let url = null;
    const hidden = [];
    try {
      if (only) {
        this.scene.traverse((o) => {
          // sama część na białym tle: bez reszty wagonu, toru, podłoża i siatki
          if ((o.isMesh || o.isLine || o.isPoints) && o.visible && !only.has(o)) { o.visible = false; hidden.push(o); }
        });
      }
      this.setTheme('light');
      const white = new THREE.Color(0xffffff);
      this.scene.background = white;
      this.scene.fog.color = white;
      this.scene.fog.near = dist * 1.25 + 1;
      this.scene.fog.far = Math.min(dist * 3 + 12, 300);
      this.setShadowArea(sphere.center, sphere.radius * 1.3);
      r.shadowMap.needsUpdate = true;
      r.setPixelRatio(1);
      r.setSize(width, height, false);
      r.render(this.scene, cam);
      if (overlay) {
        // obraz sceny na zwykłą kanwę 2D (w tym samym kroku co rysowanie) i nakładka na nim
        const c2 = document.createElement('canvas');
        c2.width = width; c2.height = height;
        const ctx = c2.getContext('2d');
        ctx.drawImage(r.domElement, 0, 0, width, height);
        overlay(ctx, cam, width, height);
        url = c2.toDataURL('image/png');
      } else url = r.domElement.toDataURL('image/png');
    } finally {
      for (const o of hidden) o.visible = true;
      r.setPixelRatio(pr);
      r.setSize(size.x, size.y, false);
      this.setTheme(theme);
      if (shadow) this.setShadowArea(shadow.center, shadow.radius);
      this.invalidate();
    }
    return url;
  }

  resetCamera(box, duration = 0.9) { this.flyToBox(box, { dir: DEFAULT_DIR, duration }); }

  // Pętla animacji: przelot kamery + funkcje dopięte przez resztę programu
  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const flying = !!this.fly;
    if (this.fly) {
      const f = this.fly;
      f.t = Math.min(1, f.t + dt / f.duration);
      const k = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2; // easeInOutCubic
      this.camera.position.lerpVectors(f.fromPos, f.toPos, k);
      this.controls.target.lerpVectors(f.fromTarget, f.toTarget, k);
      if (f.t >= 1) this.fly = null;
    }
    for (const cb of this.frameCallbacks) cb(dt);
    // update() zwraca true, gdy kamera się ruszyła (obrót, przybliżanie, wygaszanie ruchu)
    const moved = this.controls.update();
    if (!(this.dirty || flying || moved)) return; // nic się nie zmieniło – nie rysujemy
    this.dirty = false;
    this.updateFog();
    if (this.composer) this.composer.render(); // pokaz na komputerze: z cieniowaniem otoczenia (SSAO)
    else this.renderer.render(this.scene, this.camera);
    for (const cb of this.afterRender) cb();
  }
}

export { DEFAULT_DIR };

// Siatka podłoża liczona w shaderze: linie co 1 m i co 5 m, wygładzone (bez migotania i gęstych
// pasków przy horyzoncie – linie gęstsze niż piksel znikają) i wygaszane z odległością od środka widoku.
function makeGrid() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(0x8a949e) },
      uOpacity: { value: 0.22 },
      uCenter: { value: new THREE.Vector3() },
      uFadeNear: { value: 10 },
      uFadeFar: { value: 30 },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec3 uCenter;
      uniform float uFadeNear;
      uniform float uFadeFar;
      varying vec3 vWorld;
      // jasność linii siatki o oczku "cell" (1 = na linii), 0 gdy linie zlewają się w piksele
      float gridLine(vec2 p, float cell) {
        vec2 c = p / cell;
        vec2 fw = fwidth(c);
        vec2 g = abs(fract(c - 0.5) - 0.5) / max(fw, vec2(1e-4));
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        return line * (1.0 - smoothstep(0.15, 0.45, max(fw.x, fw.y)));
      }
      void main() {
        vec2 p = vWorld.xz;
        float a = max(gridLine(p, 1.0) * 0.6, gridLine(p, 5.0));
        float d = distance(p, uCenter.xz);
        a *= 1.0 - smoothstep(uFadeNear, uFadeFar, d);
        if (a < 0.003) discard;
        gl_FragColor = vec4(uColor, a * uOpacity);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -1;
  return mesh;
}
