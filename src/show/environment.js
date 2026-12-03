// Otoczenie trybu pokazu: światło dzienne. Atlas poza pokazem się nie zmienia –
// enterDaylight() zapamiętuje ustawienia sceny, a zwrócona funkcja exit() je przywraca.
//  - niebo: kopuła z gradientem (zenit → horyzont), bez tekstur,
//  - odbicia (environment) liczone z tego nieba – szyby i metal odbijają niebo, nie pokój,
//  - słońce cieplejsze i niżej (dłuższe cienie), światło rozproszone z nieba (HemisphereLight),
//  - mgła w kolorze horyzontu (teren i drzewa znikają w oddali),
//  - na komputerze cieniowanie otoczenia SSAO (GTAO) z wygładzaniem krawędzi; na telefonie bez.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const SKY = { zenith: 0x3f7fc8, horizon: 0xd9e6ef, ground: 0xd9e6ef }; // pogodny dzień: błękit, jasny pas przy horyzoncie
// do oświetlenia i odbić: niebo mniej nasycone (inaczej cienie są niebieskie)
const ENV = { zenith: 0x9db3c8, horizon: 0xdfe2e2, ground: 0x9b9483 };
const SUN = { color: 0xffe0b5, intensity: 2.4, dir: new THREE.Vector3(-5, 7.5, 9) }; // ok. 30° nad horyzontem

function skyMaterial(c = SKY) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uZenith: { value: new THREE.Color(c.zenith) }, uHorizon: { value: new THREE.Color(c.horizon) }, uGround: { value: new THREE.Color(c.ground) } },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww; // zawsze na dalekiej płaszczyźnie
      }`,
    fragmentShader: `
      uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGround;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        // zamglenie przy horyzoncie przechodzi łagodnie w błękit (szerokie przejście, bez szarej ściany)
        vec3 c = h > 0.0 ? mix(uHorizon, uZenith, pow(smoothstep(-0.02, 0.55, h), 0.65)) : mix(uHorizon, uGround, smoothstep(0.0, -0.08, h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function buildSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 16), skyMaterial());
  sky.name = 'niebo';
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  sky.raycast = () => {};
  return sky;
}

// Mapa odbić z nieba (raz na wejście w pokaz): niebo + jasny „grunt” od dołu
function skyEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMaterial(ENV)));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.02);
  pmrem.dispose();
  envScene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt;
}

// SSAO (GTAO) przez EffectComposer: render sceny do bufora z MSAA, AO, wyjście z tone mappingiem
function buildComposer(viewer) {
  const r = viewer.renderer;
  const size = r.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  target.depthTexture = new THREE.DepthTexture(size.x, size.y);
  const composer = new EffectComposer(r, target);
  composer.setPixelRatio(r.getPixelRatio());
  composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(viewer.scene, viewer.camera));
  const ao = new GTAOPass(viewer.scene, viewer.camera, size.x, size.y);
  // AO z głębi głównego renderu (normalne odtwarzane z głębi) – bez drugiego rysowania całej sceny.
  // RenderPass rysuje zawsze do composer.readBuffer (dwie zamiany buforów na klatkę wracają do stanu wyjściowego).
  // setGBuffer wołany po konstruktorze, bo w three r170 ścieżka „tylko głębia” w konstruktorze odwołuje się
  // do nieutworzonego bufora normalnych.
  ao.setGBuffer(composer.readBuffer.depthTexture);
  // delikatnie: małe zagłębienia i styki (koło–szyna, rama–ziemia), bez ciemnych obwódek
  ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 12 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  ao.blendIntensity = 0.75;
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  return composer;
}

export function enterDaylight(viewer, { ssao = false } = {}) {
  const s = viewer.scene;
  const saved = {
    background: s.background, fog: s.fog, env: s.environment, envInt: s.environmentIntensity,
    sunColor: viewer.sun.color.clone(), sunInt: viewer.sun.intensity, sunOffset: viewer.sunOffset.clone(),
    exposure: viewer.renderer.toneMappingExposure, far: viewer.camera.far,
    bias: viewer.sun.shadow.bias, normalBias: viewer.sun.shadow.normalBias,
    visible: [viewer.track.visible, viewer.grid.visible, viewer.ground.visible],
  };
  const sky = buildSky();
  const hemi = new THREE.HemisphereLight(ENV.zenith, ENV.ground, 0.35);
  s.add(sky, hemi);
  const envRT = skyEnvironment(viewer.renderer);
  s.environment = envRT.texture;
  s.environmentIntensity = 0.7;
  s.background = new THREE.Color(SKY.horizon);
  s.fog = new THREE.Fog(SKY.horizon, 110, 430); // lekka mgła: daleki grunt i drzewa przechodzą w kolor horyzontu
  viewer.fogLock = true;
  viewer.sun.color.set(SUN.color);
  viewer.sun.intensity = SUN.intensity;
  viewer.sunOffset.copy(SUN.dir);
  // niskie słońce: bez przesunięcia wzdłuż normalnej (cienkie blachy mają normalne do środka –
  // przesunięcie dawało plamy cienia na ścianach), za to trochę większy zwykły bias
  viewer.sun.shadow.normalBias = 0;
  viewer.sun.shadow.bias = -0.0006;
  viewer.renderer.toneMappingExposure = 1.0;
  viewer.camera.far = 600;
  viewer.camera.updateProjectionMatrix();
  viewer.track.visible = viewer.grid.visible = viewer.ground.visible = false;
  if (ssao) viewer.composer = buildComposer(viewer);
  viewer.invalidate();
  return function exit() {
    if (viewer.composer) {
      viewer.composer.passes.forEach((p) => p.dispose?.());
      viewer.composer.dispose();
      viewer.composer = null;
    }
    s.remove(sky, hemi);
    sky.geometry.dispose(); sky.material.dispose();
    envRT.dispose();
    s.environment = saved.env; s.environmentIntensity = saved.envInt;
    s.background = saved.background; s.fog = saved.fog;
    viewer.fogLock = false;
    viewer.sun.color.copy(saved.sunColor); viewer.sun.intensity = saved.sunInt; viewer.sunOffset.copy(saved.sunOffset);
    viewer.sun.shadow.bias = saved.bias; viewer.sun.shadow.normalBias = saved.normalBias;
    viewer.renderer.toneMappingExposure = saved.exposure;
    viewer.camera.far = saved.far; viewer.camera.updateProjectionMatrix();
    [viewer.track.visible, viewer.grid.visible, viewer.ground.visible] = saved.visible;
    viewer.setTheme(viewer.dark ? 'dark' : 'light'); // tło i mgła motywu
    viewer.invalidate();
  };
}
