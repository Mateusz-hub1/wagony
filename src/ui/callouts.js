// Numerowane odnośniki w widoku 3D (jak w katalogu części): przy każdej części bieżącego poziomu
// numer pozycji z cienką linią do części. Przycisk „Numery” w pasku narzędzi, klawisz N.
//
// Numery są elementami HTML nad canvasem (warstwa #callouts w index.html), linie – w jednym <svg>.
// Liczone tylko dla bieżącego poziomu i tylko wtedy, gdy scena się rysuje (viewer.afterRender),
// więc gdy nic się nie rusza, nie kosztują nic.
//
// Numer i lista pozycji: src/lib/partsList.js (te same numery w tabeli karty i na wydruku).
// Układ: numery w kolumnach po lewej i prawej stronie obrysu zespołu (nie na modelu), w kolumnie
// rozsunięte w pionie tak, żeby się nie nakładały (layoutLabels – używa go też karta do druku).
// Koniec linii: punkt części widoczny z kamery (promień z kamery – sprawdzany dopiero, gdy widok się
// zatrzyma); część całkiem zasłonięta – linia przerywana i pusta kropka.
import * as THREE from 'three';
import { walk } from '../engine/dataLoader.js';
import { Navigator } from '../engine/navigator.js';
import { pickables } from '../engine/visibility.js';
import { partsList } from '../lib/partsList.js';

const SVG = 'http://www.w3.org/2000/svg';
const KEY = 'atlas.callouts';
const SETTLE_MS = 160;   // po tylu ms bez ruchu szukamy widocznych punktów części
const MAX_SAMPLES = 7;   // punktów próbnych na część (środek + wierzchołki)
const SLICE_MS = 6;      // najdłuższa porcja liczenia promieni naraz
const MAX_TRIES = 4;     // tyle punktów próbnych sprawdzamy, zanim uznamy część za zasłoniętą

// Czy część jest teraz widoczna (nieukryta, niezdjęta, w izolacji)
export function partVisible(node, nav) {
  for (let n = node; n; n = n.parent) {
    if (n.hidden) return false;
    if (n.removed && !n.object?.userData.opens) return false;
  }
  if (nav.isolated && !Navigator.isInside(node, nav.isolated) && !Navigator.isInside(nav.isolated, node)) return false;
  return true;
}

export class Callouts {
  // stage – element nad canvasem (#stage), layer – warstwa na numery (#callouts)
  constructor(viewer, layer, { onDoubleClick } = {}) {
    this.viewer = viewer;
    this.layer = layer;
    this.onDoubleClick = onDoubleClick;
    this.nav = null;
    this.cur = null;       // otwarty wagon (main.js: current) – do sprawdzania trybu pokazu
    this.list = [];        // pozycje bieżącego poziomu (partsList)
    this.inst = [];        // sztuki: { node, g, local: Box3, samples: [Vector3], anchor: Vector3|null, hidden }
    this.labels = new Map(); // klucz "nr|strona" → <button>
    this.focus = null;
    this.enabled = true;
    try { this.enabled = localStorage.getItem(KEY) !== '0'; } catch { /* domyślnie włączone */ }
    this.svg = document.createElementNS(SVG, 'svg');
    this.svg.setAttribute('class', 'co-lines');
    this.svg.setAttribute('aria-hidden', 'true');
    layer.appendChild(this.svg);
    // niewidoczny wzorzec numeru – do zmierzenia jego rozmiaru
    this.probe = document.createElement('span');
    this.probe.className = 'co co-probe';
    this.probe.setAttribute('aria-hidden', 'true');
    layer.appendChild(this.probe);
    this.settleTimer = null;
    this.lastSig = '';     // stan widoku przy ostatnim szukaniu punktów
    this.ray = new THREE.Raycaster();
    viewer.afterRender.push(() => this.update());
    // zmiana wysokości karty opisu (telefon) albo panelu zmienia wolne miejsce na numery – ułożenie od nowa
    const sheet = document.getElementById('info-panel');
    if (sheet && window.ResizeObserver) new ResizeObserver(() => { if (this.active) viewer.invalidate(); }).observe(sheet);
  }

  // Nowy wagon (albo null przy zamknięciu)
  attach(cur) {
    this.cur = cur;
    this.nav = cur?.nav ?? null;
    this.focus = null;
    this.list = [];
    this.inst = [];
    this.clear();
  }

  setEnabled(on) {
    this.enabled = on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* bez zapamiętania */ }
    if (!on) this.clear();
    this.viewer.invalidate();
  }

  get active() {
    return !!(this.enabled && this.nav && !this.cur?.showActive && !document.body.classList.contains('show-mode'));
  }

  // Zmiana stanu (poziom, widoczność, zaznaczenie): lista pozycji i sztuk na nowo
  refresh() {
    const nav = this.nav;
    if (!nav) return;
    if (nav.focus !== this.focus) { this.focus = nav.focus; this.lastSig = ''; }
    this.list = partsList(nav.focus);
    const old = new Map(this.inst.map((i) => [i.node, i]));
    this.inst = [];
    for (const g of this.list) {
      for (const node of g.nodes) {
        if (!partVisible(node, nav)) continue;
        const prev = old.get(node);
        // punkty próbne zostają, dopóki część ma te same siatki (np. leniwa część właśnie zbudowana – od nowa)
        if (prev && prev.meshCount === meshCount(node)) { prev.g = g; this.inst.push(prev); continue; }
        this.inst.push(makeInstance(node, g));
      }
    }
    this.lastSig = '';
    this.updateHot();
    this.viewer.invalidate();
  }

  // Podświetlenie numerów: najechana / zaznaczona część (z widoku 3D, tabeli albo numeru)
  updateHot() {
    const nav = this.nav;
    if (!nav) return;
    const hot = new Set(nav.hoverNodes ?? (nav.hovered ? [nav.hovered] : []));
    for (const [key, b] of this.labels) {
      const g = this.list[+key.split('|')[0] - 1];
      if (!g) continue;
      b.classList.toggle('hot', g.nodes.some((n) => hot.has(n)));
      b.classList.toggle('sel', !!nav.selected && g.nodes.some((n) => Navigator.isInside(nav.selected, n)));
    }
  }

  clear() {
    for (const b of this.labels.values()) b.remove();
    this.labels.clear();
    this.svg.replaceChildren();
    this.layer.classList.remove('on');
  }

  // Po każdym narysowaniu sceny: położenie numerów i linii
  update() {
    if (!this.active || !this.inst.length) { if (this.labels.size || this.svg.firstChild) this.clear(); return; }
    const cam = this.viewer.camera;
    this.layer.classList.add('on');
    const w = this.layer.clientWidth, h = this.layer.clientHeight;
    if (!w || !h) return;
    // rozmiar numeru z CSS (--co-size zależy od szerokości widoku i od telefonu) – mierzony na wzorcu
    const size = this.probe.offsetWidth || 22;

    // punkty zaczepienia na ekranie i obrys zespołu
    const proj = projector(cam, w, h);
    const insets = this.insets(size);
    // widoczny obszar: bez dołu zasłoniętego kartą opisu (telefon) i bez prawego brzegu pod kartą (telefon poziomo)
    const visW = w - (insets.right > 8 ? insets.right : 0), visH = h - (insets.bottom > 8 ? insets.bottom : 0);
    const model = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
    const tmp = new THREE.Vector3();
    let sig = `${cam.matrixWorld.elements.map((x) => x.toFixed(3)).join()}|${w}x${h}`;
    const pts = [];
    for (const it of this.inst) {
      const m = it.node.object.matrixWorld;
      sig += `|${m.elements[12].toFixed(3)},${m.elements[13].toFixed(3)},${m.elements[14].toFixed(3)}`;
      if (it.local.isEmpty()) continue;
      for (let i = 0; i < 8; i++) {
        tmp.set(i & 1 ? it.local.max.x : it.local.min.x, i & 2 ? it.local.max.y : it.local.min.y, i & 4 ? it.local.max.z : it.local.min.z).applyMatrix4(m);
        const p = proj(tmp);
        if (!p) continue;
        model.l = Math.min(model.l, p.x); model.r = Math.max(model.r, p.x);
        model.t = Math.min(model.t, p.y); model.b = Math.max(model.b, p.y);
      }
      const a = proj(tmp.copy(it.anchor ?? it.local.getCenter(tmp)).applyMatrix4(m));
      // część poza kadrem (np. przy zbliżeniu) – bez numeru
      if (a && a.x >= 0 && a.x <= visW && a.y >= 0 && a.y <= visH) pts.push({ it, x: a.x, y: a.y });
    }
    // widok się zmienił – po chwili bez ruchu szukamy widocznych punktów części
    if (sig !== this.lastSig) {
      this.job = null; // widok się rusza – przerwane liczenie zacznie się od nowa po zatrzymaniu
      clearTimeout(this.settleTimer);
      this.settleTimer = setTimeout(() => this.settle(sig), SETTLE_MS);
    }
    if (!pts.length || model.l === Infinity) { this.clear(); this.layer.classList.add('on'); return; }

    const items = groupItems(pts, model);
    const pos = layoutLabels([...items.values()], model, { w, h }, { size, ...insets });

    // etykiety (przyciski) – tworzone raz na klucz, potem tylko przesuwane
    const seen = new Set();
    let lines = '';
    for (const item of items.values()) {
      const at = pos.get(item.key);
      if (!at) continue;
      seen.add(item.key);
      let b = this.labels.get(item.key);
      if (!b) { b = this.makeLabel(item.nr); this.labels.set(item.key, b); }
      b.style.transform = `translate(${(at.x - size / 2).toFixed(1)}px, ${(at.y - size / 2).toFixed(1)}px)`;
      for (const p of item.pts) {
        const dx = p.x - at.x, dy = p.y - at.y, d = Math.hypot(dx, dy);
        const hidden = p.it.hidden ? ' hid' : '';
        if (d > size / 2 + 2) {
          const sx = at.x + (dx / d) * (size / 2), sy = at.y + (dy / d) * (size / 2);
          lines += `<line class="co-l${hidden}" x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}"/>`;
        }
        lines += `<circle class="co-d${hidden}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.2"/>`;
      }
    }
    for (const [key, b] of this.labels) if (!seen.has(key)) { b.remove(); this.labels.delete(key); }
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.svg.innerHTML = lines; // tylko liczby i stałe klasy – bez tekstu z JSON
    this.updateHot();
  }

  // Miejsca zajęte przez inne elementy nad widokiem: kostka orientacji (prawy górny róg),
  // lista znaków oznakowania (lewy górny róg)
  insets(size) {
    const pad = 8;
    const out = { left: pad, right: pad, top: pad, bottom: pad, topRight: pad };
    const stage = this.layer.getBoundingClientRect();
    const cube = document.getElementById('viewcube');
    if (cube && cube.offsetParent) out.topRight = cube.getBoundingClientRect().bottom - stage.top + 6;
    const mk = document.getElementById('markings-panel');
    if (mk && !mk.hidden && mk.offsetParent) out.left = Math.max(out.left, mk.getBoundingClientRect().right - stage.left + 6);
    // telefon: karta opisu od dołu zasłania dół widoku
    const sheet = document.getElementById('info-panel');
    if (sheet && getComputedStyle(sheet).position === 'fixed') {
      const r = sheet.getBoundingClientRect();
      if (r.left <= stage.left + 4) out.bottom = Math.max(out.bottom, stage.bottom - r.top + 6);
      else out.right = Math.max(out.right, stage.right - r.left + 6); // poziomo: karta z prawej
    }
    out.bottom = Math.min(out.bottom, stage.height / 2);
    out.right = Math.min(out.right, stage.width / 2);
    return out;
  }

  makeLabel(nr) {
    const b = document.createElement('button');
    b.className = 'co';
    b.type = 'button';
    b.textContent = String(nr);
    const g = () => this.list[nr - 1];
    b.setAttribute('aria-label', `Pozycja ${nr}: ${g()?.nazwa ?? ''}`);
    // palec nie „najeżdża” – na telefonie tylko dotknięcie (zaznaczenie)
    b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') this.nav?.hoverGroup(g()?.nodes ?? null); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') this.nav?.hoverGroup(null); });
    b.addEventListener('click', () => { const n = g()?.nodes[0]; if (n) this.nav.select(n); });
    b.addEventListener('dblclick', () => { const n = g()?.nodes[0]; if (n) this.onDoubleClick?.(n); });
    this.layer.appendChild(b);
    return b;
  }

  // Widok stoi: dla każdej sztuki pierwszy punkt próbny widoczny z kamery.
  // Promienie są liczone porcjami (najwyżej SLICE_MS na raz, potem przerwa na klatkę), żeby przy dużym
  // poziomie (np. oznakowanie na całym wagonie) obraz się nie zacinał. Ruch kamery przerywa liczenie.
  settle(sig) {
    if (!this.active || sig === this.lastSig) return;
    this.lastSig = sig;
    const job = { sig, i: 0, k: 0, changed: false };
    this.job = job;
    const cam = this.viewer.camera;
    const camPos = cam.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3(), wp = new THREE.Vector3();
    const step = () => {
      if (this.job !== job || !this.active) return;
      const t0 = performance.now();
      // jeden promień na krok pętli: job.i – sztuka, job.k – numer punktu próbnego
      while (job.i < this.inst.length && performance.now() - t0 < SLICE_MS) {
        const it = this.inst[job.i];
        if (job.k === 0 && !it.samples.length) Object.assign(it, makeInstance(it.node, it.g));
        const tries = Math.min(it.samples.length, MAX_TRIES);
        let found = null;
        if (job.k < tries) {
          const m = it.node.object.matrixWorld;
          const s = it.samples[job.k++];
          wp.copy(s).applyMatrix4(m);
          const dist = dir.subVectors(wp, camPos).length();
          this.ray.set(camPos, dir.normalize());
          this.ray.far = dist + 0.05;
          const hit = this.ray.intersectObjects(pickables, false)[0];
          if (hit && isInsideNode(hit.object.userData.owner, it.node)) found = hit.point.clone().applyMatrix4(new THREE.Matrix4().copy(m).invert());
          else if (!hit) found = s.clone(); // nic po drodze (wierzchołek na krawędzi)
          if (!found && job.k < tries) continue; // następny punkt próbny tej sztuki
        }
        // koniec sztuki: znaleziony punkt albo wszystkie próby zasłonięte
        if (it.samples.length) {
          const hidden = !found;
          const anchor = found ?? it.samples[0];
          if (hidden !== it.hidden || !it.anchor || !anchor.equals(it.anchor)) job.changed = true;
          it.hidden = hidden;
          it.anchor = anchor;
        }
        job.i++; job.k = 0;
      }
      if (job.i < this.inst.length) { setTimeout(step, 0); return; }
      this.job = null;
      if (job.changed) this.viewer.invalidate();
    };
    step();
  }
}

// ---------- Pomocnicze ----------

// Jedna etykieta na pozycję i stronę (np. koło 1 z lewej, koło 2 z prawej – dwa numery „2”)
// pts: [{ it, x, y }] – punkty zaczepienia na ekranie; wynik: Map klucz → { key, nr, side, ax, ay, pts }
function groupItems(pts, model) {
  const cx = (model.l + model.r) / 2;
  const items = new Map();
  for (const p of pts) {
    const side = p.x < cx ? 'L' : 'R';
    const key = `${p.it.g.nr}|${side}`;
    let item = items.get(key);
    if (!item) { item = { key, nr: p.it.g.nr, side, ax: 0, ay: 0, pts: [] }; items.set(key, item); }
    item.pts.push(p);
  }
  for (const item of items.values()) {
    item.ax = item.pts.reduce((s, p) => s + p.x, 0) / item.pts.length;
    item.ay = item.pts.reduce((s, p) => s + p.y, 0) / item.pts.length;
  }
  return items;
}

// ---------- Numery na zrzucie do druku (karta zespołu, src/ui/printCard.js) ----------
// Rysuje numery i linie odnośników czarno na białym na kanwie 2D zrzutu (Viewer.snapshot → overlay).
// cam – kamera zrzutu, w × h – rozmiar obrazu w pikselach, list – partsList zespołu,
// meshes – siatki widoczne na zrzucie (do sprawdzania, czy punkt części nie jest zasłonięty),
// px – pikseli na milimetr wydruku (rozmiar numerów i grubość linii w mm).
export function drawCallouts(ctx, cam, w, h, { nav, list, meshes, px = 10 }) {
  const proj = projector(cam, w, h);
  const camPos = cam.getWorldPosition(new THREE.Vector3());
  const ray = new THREE.Raycaster();
  const dir = new THREE.Vector3(), wp = new THREE.Vector3(), tmp = new THREE.Vector3();
  const model = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
  const pts = [];
  for (const g of list) {
    for (const node of g.nodes) {
      if (!partVisible(node, nav)) continue;
      const it = makeInstance(node, g);
      if (it.local.isEmpty()) continue;
      const m = node.object.matrixWorld;
      for (let i = 0; i < 8; i++) {
        tmp.set(i & 1 ? it.local.max.x : it.local.min.x, i & 2 ? it.local.max.y : it.local.min.y, i & 4 ? it.local.max.z : it.local.min.z).applyMatrix4(m);
        const p = proj(tmp);
        if (!p) continue;
        model.l = Math.min(model.l, p.x); model.r = Math.max(model.r, p.x);
        model.t = Math.min(model.t, p.y); model.b = Math.max(model.b, p.y);
      }
      // pierwszy punkt próbny widoczny z kamery zrzutu
      let found = null;
      for (const s of it.samples.slice(0, MAX_TRIES)) {
        wp.copy(s).applyMatrix4(m);
        const dist = dir.subVectors(wp, camPos).length();
        ray.set(camPos, dir.normalize());
        ray.far = dist + 0.05;
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit && isInsideNode(hit.object.userData.owner, node)) { found = hit.point; break; }
        if (!hit) { found = wp.clone(); break; }
      }
      it.hidden = !found;
      const a = proj(found ?? wp.copy(it.samples[0]).applyMatrix4(m));
      if (a && a.x >= 0 && a.x <= w && a.y >= 0 && a.y <= h) pts.push({ it, x: a.x, y: a.y });
    }
  }
  if (!pts.length) return;
  const size = 6 * px; // średnica numeru 6 mm
  const pad = 2 * px;
  const items = groupItems(pts, model);
  const pos = layoutLabels([...items.values()], model, { w, h }, { size, gap: 4 * px, left: pad, right: pad, top: pad, bottom: pad });
  ctx.save();
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#000';
  ctx.lineWidth = Math.max(1, 0.25 * px);
  for (const item of items.values()) {
    const at = pos.get(item.key);
    if (!at) continue;
    for (const p of item.pts) {
      const dx = p.x - at.x, dy = p.y - at.y, d = Math.hypot(dx, dy);
      ctx.setLineDash(p.it.hidden ? [0.8 * px, 0.6 * px] : []);
      if (d > size / 2) {
        ctx.beginPath();
        ctx.moveTo(at.x + (dx / d) * (size / 2), at.y + (dy / d) * (size / 2));
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 0.45 * px, 0, Math.PI * 2);
      if (p.it.hidden) { ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#000'; } else ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(at.x, at.y, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.font = `700 ${Math.round(3.6 * px)}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(item.nr), at.x, at.y + 0.2 * px);
  }
  ctx.restore();
}

function isInsideNode(owner, node) {
  for (let n = owner; n; n = n.parent) if (n === node) return true;
  return false;
}

function meshCount(node) {
  let c = 0;
  for (const n of walk(node)) c += n.meshes?.length ?? 0;
  return c;
}

// Sztuka części: pudełko w układzie części i punkty próbne (środek + wierzchołki rozłożone po siatkach)
function makeInstance(node, g) {
  const obj = node.object;
  obj.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const local = new THREE.Box3();
  const verts = [];
  const mat = new THREE.Matrix4(), v = new THREE.Vector3(), b = new THREE.Box3();
  const meshes = [];
  for (const n of walk(node)) for (const msh of n.meshes ?? []) meshes.push(msh);
  for (const msh of meshes) {
    const geo = msh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    mat.multiplyMatrices(inv, msh.matrixWorld);
    b.copy(geo.boundingBox).applyMatrix4(mat);
    local.union(b);
  }
  // wierzchołki z największych siatek (równo rozłożone po buforze)
  const big = meshes.map((msh) => ({ msh, n: msh.geometry.attributes.position?.count ?? 0 }))
    .sort((a, c) => c.n - a.n).slice(0, 3);
  const per = Math.ceil((MAX_SAMPLES - 1) / Math.max(1, big.length));
  for (const { msh, n } of big) {
    if (!n) continue;
    mat.multiplyMatrices(inv, msh.matrixWorld);
    const pos = msh.geometry.attributes.position;
    for (let k = 0; k < per; k++) {
      const i = Math.floor(((k + 0.5) / per) * n);
      verts.push(v.fromBufferAttribute(pos, i).applyMatrix4(mat).clone());
    }
  }
  const samples = local.isEmpty() ? [] : [local.getCenter(new THREE.Vector3()), ...verts];
  return { node, g, local, samples, anchor: null, hidden: false, meshCount: meshes.length };
}

// Punkt świata → piksele na warstwie (null, gdy za kamerą)
export function projector(cam, w, h) {
  const v = new THREE.Vector3();
  return (p) => {
    v.copy(p).project(cam);
    if (v.z > 1 || v.z < -1) return null;
    return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
  };
}

// ---------- Układ numerów (bez nakładania) ----------
// items: [{ key, side: 'L'|'R', ax, ay }] – punkt zaczepienia etykiety w pikselach
// model: obrys zespołu na ekranie { l, t, r, b }; view: { w, h }
// opt: { size, gap, left, right, top, bottom, topRight } – marginesy (miejsca zajęte przez inne elementy)
// Wynik: Map key → { x, y } (środek etykiety)
export function layoutLabels(items, model, view, opt) {
  const s = opt.size, gap = opt.gap ?? Math.max(14, s * 0.8), step = s + 4;
  const out = new Map();
  const xMinL = opt.left + s / 2, xMaxR = view.w - opt.right - s / 2;
  const xL = Math.max(xMinL, Math.min(model.l - gap - s / 2, xMaxR));
  const xR = Math.min(xMaxR, Math.max(model.r + gap + s / 2, xMinL));
  const yMax = view.h - opt.bottom - s / 2;
  const yMinL = opt.top + s / 2, yMinR = (opt.topRight ?? opt.top) + s / 2;
  const capL = Math.max(0, Math.floor((yMax - yMinL) / step) + 1);
  const capR = Math.max(0, Math.floor((yMax - yMinR) / step) + 1);

  let L = items.filter((i) => i.side === 'L').sort((a, b) => a.ax - b.ax);
  let R = items.filter((i) => i.side === 'R').sort((a, b) => b.ax - a.ax);
  // za dużo po jednej stronie: najbliższe środka przechodzą na drugą
  while (L.length > capL && R.length < capR) R.push(L.pop());
  while (R.length > capR && L.length < capL) L.push(R.pop());
  // dalej za dużo: rząd nad obrysem
  const top = [...L.splice(capL), ...R.splice(capR)];

  column(L, xL, yMinL, yMax, step, out);
  column(R, xR, yMinR, yMax, step, out);
  if (top.length) {
    const y = Math.max(opt.top + s / 2, model.t - gap - s / 2);
    const xs = spread(top.map((i) => i.ax), opt.left + s / 2, view.w - opt.right - s / 2, step);
    top.sort((a, b) => a.ax - b.ax).forEach((i, k) => out.set(i.key, { x: xs[k], y }));
  }
  return out;
}

// Kolumna: kolejność po wysokości punktu zaczepienia, rozsunięte o „step”
function column(list, x, yMin, yMax, step, out) {
  const ys = spread(list.map((i) => i.ay), yMin, yMax, step);
  list.sort((a, b) => a.ay - b.ay).forEach((i, k) => out.set(i.key, { x, y: ys[k] }));
}

// Wartości (posortowane) rozsunięte o min. „step” w przedziale [lo, hi]
function spread(vals, lo, hi, step) {
  const v = [...vals].sort((a, b) => a - b).map((x) => Math.min(hi, Math.max(lo, x)));
  for (let i = 1; i < v.length; i++) v[i] = Math.max(v[i], v[i - 1] + step);
  if (v.length && v[v.length - 1] > hi) {
    v[v.length - 1] = hi;
    for (let i = v.length - 2; i >= 0; i--) v[i] = Math.min(v[i], v[i + 1] - step);
  }
  return v;
}
