// Otoczenie trybu pokazu: światło dzienne. Atlas poza pokazem się nie zmienia –
// enter() zapamiętuje ustawienia sceny, a exit() je przywraca.
//  - niebo: kopuła z gradientem (zenit → horyzont), bez tekstur,
//  - słońce cieplejsze i niżej (dłuższe cienie), światło rozproszone z nieba (HemisphereLight),
//  - mgła w kolorze horyzontu, daleko (teren zanika w oddali).
import * as THREE from 'three';

const SKY = { zenith: 0x5b8fc9, horizon: 0xcfdbe4, ground: 0x8d8a7c };
const SUN = { color: 0xffe0b5, intensity: 2.4, dir: new THREE.Vector3(-5, 7.5, 9) }; // ok. 30° nad horyzontem

function buildSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uZenith: { value: new THREE.Color(SKY.zenith) }, uHorizon: { value: new THREE.Color(SKY.horizon) }, uGround: { value: new THREE.Color(SKY.ground) } },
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
        vec3 c = h > 0.0 ? mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.6, h), 0.8)) : mix(uHorizon, uGround, smoothstep(0.0, -0.08, h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 16), mat);
  sky.name = 'niebo';
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  sky.raycast = () => {};
  return sky;
}

export function enterDaylight(viewer) {
  const s = viewer.scene;
  const saved = {
    background: s.background, fog: s.fog, envInt: s.environmentIntensity,
    sunColor: viewer.sun.color.clone(), sunInt: viewer.sun.intensity, sunOffset: viewer.sunOffset.clone(),
    exposure: viewer.renderer.toneMappingExposure, far: viewer.camera.far,
    visible: [viewer.track.visible, viewer.grid.visible, viewer.ground.visible],
  };
  const sky = buildSky();
  const hemi = new THREE.HemisphereLight(SKY.zenith, SKY.ground, 0.55);
  s.add(sky, hemi);
  s.background = new THREE.Color(SKY.horizon);
  s.fog = new THREE.Fog(SKY.horizon, 45, 190); // grunt znika w kolorze horyzontu
  s.environmentIntensity = 0.55;
  viewer.fogLock = true;
  viewer.sun.color.set(SUN.color);
  viewer.sun.intensity = SUN.intensity;
  viewer.sunOffset.copy(SUN.dir);
  viewer.renderer.toneMappingExposure = 1.0;
  viewer.camera.far = 600;
  viewer.camera.updateProjectionMatrix();
  viewer.track.visible = viewer.grid.visible = viewer.ground.visible = false;
  viewer.invalidate();
  return function exit() {
    s.remove(sky, hemi);
    sky.geometry.dispose(); sky.material.dispose();
    s.background = saved.background; s.fog = saved.fog; s.environmentIntensity = saved.envInt;
    viewer.fogLock = false;
    viewer.sun.color.copy(saved.sunColor); viewer.sun.intensity = saved.sunInt; viewer.sunOffset.copy(saved.sunOffset);
    viewer.renderer.toneMappingExposure = saved.exposure;
    viewer.camera.far = saved.far; viewer.camera.updateProjectionMatrix();
    [viewer.track.visible, viewer.grid.visible, viewer.ground.visible] = saved.visible;
    viewer.setTheme(viewer.dark ? 'dark' : 'light'); // tło i mgła motywu
    viewer.invalidate();
  };
}
