// Silnik pokazów (wspólny dla wszystkich scenariuszy).
//
// Oś czasu (Timeline) składa się z kroków. Wszystko, co się rusza, to „kanały” (channel):
// wartość początkowa + lista przejść (to) „od chwili t0 do t1 przejdź do wartości v”.
// Stan sceny jest CZYSTĄ FUNKCJĄ CZASU – evaluate(T) liczy każdy kanał od początku,
// więc pauza, przewijanie, skok do kroku i zmiana prędkości nigdy nie dają skoku ani błędów.
//
// Kamera: klucze { t, pos, target } łączone krzywą Hermite'a w czasie (ciągła prędkość także
// na granicach kroków); klucz z stop: true – kamera w tym miejscu się zatrzymuje (łagodnie).
//
// Odtwarzacz (Player) przesuwa czas, rysuje i obsługuje „rozglądanie się”: po pauzie kamera
// jest wolna (OrbitControls), a po wznowieniu płynnie wraca na ścieżkę.
import * as THREE from 'three';

// ---------- Wygładzanie ----------
export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  in: (t) => t ** 3,
  out: (t) => 1 - (1 - t) ** 3,
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  step: (t) => (t < 1 ? 0 : 1),
};

// Kopia i interpolacja wartości: liczba, Vector3, Quaternion, Color, tablica, zwykły obiekt
function copyV(v) {
  if (v == null || typeof v !== 'object') return v;
  if (v.clone) return v.clone();
  if (Array.isArray(v)) return v.map(copyV);
  const o = {};
  for (const k of Object.keys(v)) o[k] = copyV(v[k]);
  return o;
}
function lerpV(a, b, k) {
  if (typeof b === 'number') return a + (b - a) * k;
  if (typeof b === 'boolean') return k >= 1 ? b : a;
  if (b?.isQuaternion) return a.clone().slerp(b, k);
  if (b?.isVector3 || b?.isColor) return a.clone().lerp(b, k);
  if (Array.isArray(b)) return b.map((x, i) => lerpV(a[i], x, k));
  if (b && typeof b === 'object') {
    const o = {};
    for (const key of Object.keys(b)) o[key] = key in a ? lerpV(a[key], b[key], k) : b[key];
    return o;
  }
  return k >= 1 ? b : a;
}

// ---------- Oś czasu ----------
export class Timeline {
  constructor() {
    this.channels = [];
    this.camKeys = [];
    this.steps = [];      // { id, start, duration }
    this.duration = 0;
    this.hooks = [];      // funkcje wołane przy każdym evaluate(T) (np. migający kogut)
  }

  // Kanał: wartość początkowa i funkcja, która ją stosuje w scenie
  channel(init, apply, name = '') {
    const ch = { init: copyV(init), apply, tweens: [], name };
    this.channels.push(ch);
    return ch;
  }

  // Wartość kanału w chwili T (do liczenia kluczy kamery itp.)
  valueAt(ch, T) {
    let v = copyV(ch.init);
    for (const tw of ch.tweens) {
      if (T >= tw.t1) v = copyV(tw.v);
      else if (T > tw.t0) { v = lerpV(v, tw.v, tw.ease((T - tw.t0) / (tw.t1 - tw.t0))); break; } else break;
    }
    return v;
  }

  // Krok: fn(s) dostaje pomocnika z czasem liczonym od początku kroku
  step(id, duration, fn) {
    const start = this.duration;
    const s = {
      start, duration,
      to: (ch, t0, t1, v, e = 'inOut') => {
        const tw = { t0: start + t0, t1: start + Math.max(t1, t0 + 1e-4), v: copyV(v), ease: typeof e === 'function' ? e : ease[e] };
        ch.tweens.push(tw);
        ch.tweens.sort((a, b) => a.t0 - b.t0);
      },
      // ustawienie wartości w chwili t (bez przejścia)
      set: (ch, t, v) => s.to(ch, t, t + 1e-4, v, 'step'),
      cam: (t, key) => this.camKeys.push({ t: start + t, pos: key.pos.clone(), target: key.target.clone(), stop: !!key.stop }),
      valueAt: (ch, t) => this.valueAt(ch, start + t),
    };
    fn(s);
    this.steps.push({ id, start, duration });
    this.duration += duration;
    return s;
  }

  // Stan sceny w chwili T
  evaluate(T) {
    for (const ch of this.channels) ch.apply(this.valueAt(ch, T));
    for (const h of this.hooks) h(T);
  }

  stepIndexAt(T) {
    let i = 0;
    for (let k = 0; k < this.steps.length; k++) if (T >= this.steps[k].start - 1e-6) i = k;
    return i;
  }

  // Kamera w chwili T: Hermite w czasie, styczne z sąsiednich kluczy (0 przy stop)
  cameraAt(T, outPos, outTarget) {
    const K = this.camKeys;
    if (!K.length) return false;
    if (!K._sorted) { K.sort((a, b) => a.t - b.t); K._sorted = true; }
    if (T <= K[0].t) { outPos.copy(K[0].pos); outTarget.copy(K[0].target); return true; }
    const last = K[K.length - 1];
    if (T >= last.t) { outPos.copy(last.pos); outTarget.copy(last.target); return true; }
    let i = 0;
    while (i < K.length - 2 && T > K[i + 1].t) i++;
    const a = K[i], b = K[i + 1];
    const dt = b.t - a.t, u = (T - a.t) / dt;
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
    for (const [key, out] of [['pos', outPos], ['target', outTarget]]) {
      const ma = tangent(K, i, key), mb = tangent(K, i + 1, key);
      out.copy(a[key]).multiplyScalar(h00)
        .addScaledVector(ma, h10 * dt)
        .addScaledVector(b[key], h01)
        .addScaledVector(mb, h11 * dt);
    }
    return true;
  }
}

const ZERO = new THREE.Vector3();
function tangent(K, i, key) {
  const k = K[i];
  if (k.stop || i === 0 || i === K.length - 1) return ZERO;
  const p = K[i - 1], n = K[i + 1];
  const m = n[key].clone().sub(p[key]).divideScalar(n.t - p.t);
  // ograniczenie stycznej – bez „przestrzelenia” przy nierównych odstępach kluczy
  const lim = Math.min(k[key].distanceTo(p[key]) / (k.t - p.t), k[key].distanceTo(n[key]) / (n.t - k.t)) * 1.5;
  if (m.length() > lim) m.setLength(lim);
  return m;
}

// ---------- Pomocniki kanałów dla scenariuszy ----------

// Położenie i obrót obiektu (wartości w układzie rodzica)
export function objectChannels(tl, obj, name = obj.name) {
  return {
    pos: tl.channel(obj.position.clone(), (v) => obj.position.copy(v), `${name}.pos`),
    quat: tl.channel(obj.quaternion.clone(), (v) => obj.quaternion.copy(v), `${name}.quat`),
    vis: tl.channel(obj.visible, (v) => { obj.visible = v; }, `${name}.vis`),
  };
}

// Podświetlenie części: materiał części zostaje, dochodzi delikatna pulsująca poświata konturu
// w kolorze akcentu (krawędzie bryły widziane pod kątem świecą – efekt Fresnela). 0 = brak, 1 = pełne.
// Ta sama siatka może być w kilku podświetleniach – na materiał liczy się największa wartość.
const ACCENT = new THREE.Color(0xff7a1a);
function rimUniform(mat) {
  if (mat.userData.rim) return mat.userData.rim;
  const u = { value: 0 };
  mat.userData.rim = u;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = u;
    sh.uniforms.uRimColor = { value: ACCENT };
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uRim;\nuniform vec3 uRimColor;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimF = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
        totalEmissiveRadiance += uRimColor * uRim * (0.12 + 1.6 * pow(rimF, 2.2));`);
  };
  mat.customProgramCacheKey = () => 'rim';
  mat.needsUpdate = true;
  return u;
}
export function highlightChannel(tl, nodesOrObjects) {
  const mats = new Set();
  for (const n of nodesOrObjects) {
    const o = n.object ?? n;
    o.traverse((m) => { if (m.isMesh && m.material?.emissive && !m.material.isMeshBasicMaterial) mats.add(m.material); });
  }
  const rec = { k: 0, uniforms: [...mats].map(rimUniform) };
  if (!tl.rim) {
    // raz na oś czasu: wartości wszystkich podświetleń → poświata materiałów (puls ok. 0,9 Hz)
    tl.rim = [];
    tl.hooks.push((T) => {
      const pulse = 0.6 + 0.4 * Math.sin(T * Math.PI * 2 * 0.9);
      for (const r of tl.rim) for (const u of r.uniforms) u.value = 0;
      for (const r of tl.rim) if (r.k > 0) for (const u of r.uniforms) u.value = Math.max(u.value, r.k * pulse);
    });
  }
  tl.rim.push(rec);
  return tl.channel(0, (k) => { rec.k = k; }, 'highlight');
}

// ---------- Odtwarzacz ----------
export class Player extends EventTarget {
  constructor(viewer, tl, { shadowEvery = 1, shadowRadius = 13 } = {}) {
    super();
    this.viewer = viewer;
    this.tl = tl;
    this.T = 0;
    this.playing = false;
    this.speed = 1;
    this.blend = null;           // płynny powrót kamery na ścieżkę { from, fromT, k }
    this.step = -1;
    this.shadowEvery = shadowEvery; // telefon: cienie liczone co kilka klatek
    this.frameNo = 0;
    this.shadowRadius = shadowRadius; // obszar ostrych cieni wokół punktu, na który patrzy kamera
    this.shadowCenter = null;
    this._p = new THREE.Vector3(); this._t = new THREE.Vector3();
    this.onFrame = (dt) => this.frame(dt);
    viewer.frameCallbacks.push(this.onFrame);
    this.render(true);
  }

  destroy() {
    const i = this.viewer.frameCallbacks.indexOf(this.onFrame);
    if (i >= 0) this.viewer.frameCallbacks.splice(i, 1);
    this.setControls(true);
  }

  // Sterowanie myszką tylko w pauzie (rozglądanie się); w czasie odtwarzania kamera prowadzona
  setControls(free) {
    const c = this.viewer.controls;
    c.enabled = free;
    c.enableDamping = free;
  }

  play() {
    if (this.T >= this.tl.duration - 1e-3) this.seek(0, { blend: true });
    this.playing = true;
    this.setControls(false);
    this.startBlend();
    this.emit('state');
  }
  pause() {
    this.playing = false;
    this.setControls(true);
    this.emit('state');
  }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  setSpeed(s) { this.speed = s; this.emit('state'); }

  // blend – płynne przejście kamery na trasę; camera – kamera od razu na trasie (sprawdzanie, zrzuty)
  seek(T, { blend = true, camera = false } = {}) {
    this.T = THREE.MathUtils.clamp(T, 0, this.tl.duration);
    if (blend) this.startBlend();
    this.render(true, camera);
  }
  goStep(i) {
    const s = this.tl.steps[THREE.MathUtils.clamp(i, 0, this.tl.steps.length - 1)];
    this.seek(s.start + 1e-3);
  }
  next() { this.goStep(this.tl.stepIndexAt(this.T) + 1); }
  // „Poprzedni”: na początek bieżącego kroku, a jeśli już tam jesteśmy – krok wcześniej
  prev() {
    const i = this.tl.stepIndexAt(this.T);
    const s = this.tl.steps[i];
    this.goStep(this.T - s.start > 1.2 ? i : i - 1);
  }

  // Płynne przejście kamery z bieżącego położenia (np. po rozglądaniu się) na ścieżkę
  startBlend() {
    const c = this.viewer.camera, ctl = this.viewer.controls;
    this.blend = { pos: c.position.clone(), target: ctl.target.clone(), k: 0 };
  }

  frame(dt) {
    if (this.playing) {
      this.T = Math.min(this.T + dt * this.speed, this.tl.duration);
      if (this.T >= this.tl.duration) { this.playing = false; this.setControls(true); this.emit('state'); this.emit('end'); }
    }
    if (this.blend) this.blend.k = Math.min(1, this.blend.k + dt / 0.9);
    if (this.playing || this.blend) this.render(false);
    if (this.blend && this.blend.k >= 1) this.blend = null;
  }

  render(force, snapCamera = false) {
    const v = this.viewer;
    this.tl.evaluate(this.T);
    // kamera: na ścieżce w czasie odtwarzania i w trakcie powrotu na ścieżkę
    if (this.playing || this.blend || force) {
      if (this.tl.cameraAt(this.T, this._p, this._t)) {
        if (this.blend) {
          const k = ease.inOut(this.blend.k);
          this._p.lerpVectors(this.blend.pos, this._p, k);
          this._t.lerpVectors(this.blend.target, this._t, k);
        }
        if (this.playing || this.blend || snapCamera) {
          v.camera.position.copy(this._p);
          v.controls.target.copy(this._t);
          v.camera.lookAt(this._t);
        }
      }
    }
    // obszar cieni przesuwany za kamerą (tylko po większym ruchu – mniej przeliczeń)
    const c = v.controls.target;
    if (!this.shadowCenter || this.shadowCenter.distanceTo(c) > 1.5) {
      this.shadowCenter = c.clone();
      v.setShadowArea(c, this.shadowRadius);
    }
    // rysowanie: bez cieni w każdej klatce na telefonie
    v.dirty = true;
    if (++this.frameNo % this.shadowEvery === 0 || force) v.renderer.shadowMap.needsUpdate = true;
    const i = this.tl.stepIndexAt(this.T);
    if (i !== this.step) { this.step = i; this.emit('step'); }
    this.emit('time');
  }

  emit(type) { this.dispatchEvent(new Event(type)); }
}
