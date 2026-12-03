// Tryb pokazu: wejście i wyjście. Pełny ekran, ukryte panele atlasu, światło dzienne, teren
// i rekwizyty scenariusza, odtwarzacz z podpisami. Po wyjściu wagon jest budowany od nowa
// (src/main.js), więc atlas wraca dokładnie do stanu sprzed pokazu.
import { Player } from './player.js';
import { ShowUI } from './ui.js';
import { enterDaylight } from './environment.js';
import { loadJSON, walk } from '../engine/dataLoader.js';
import { perf } from '../engine/device.js';

// Opis pokazu: data/pokazy/<id>.json (wagon, moduł scenariusza, tytuł, podpisy kroków)
export async function loadShowDef(id) {
  if (!/^[a-z0-9_]+$/.test(id)) throw new Error(`Niepoprawny pokaz: ${id}`);
  return loadJSON(`./data/pokazy/${id}.json`);
}

// Uruchomienie pokazu na otwartym wagonie. cur – otwarty wagon (src/main.js), onExit – po wyjściu.
export async function startShow(id, { viewer, cur, picker, onExit }) {
  const data = await loadShowDef(id);
  const mod = await import(new URL(data.modul, document.baseURI).href);
  const texts = Object.fromEntries(data.kroki.map((k) => [k.id, k]));

  cur.showActive = true;                 // wstrzymuje animację rozkładania w main.js
  if (picker) picker.enabled = false;    // części nie da się klikać
  document.body.classList.add('show-mode');
  const exitDaylight = enterDaylight(viewer, { ssao: !perf.staticShadows }); // SSAO tylko na komputerze
  viewer.resize();

  const find = (p) => {
    for (const n of walk(cur.root)) if (n.path === `${cur.root.id}/${p}`) return n;
    throw new Error(`[pokaz] brak części ${p}`);
  };
  const show = await mod.setup({ viewer, root: cur.root, builders: cur.builders, find, perf });
  const player = new Player(viewer, show.tl, { shadowEvery: perf.staticShadows ? 3 : 1 });
  let closed = false;
  const exit = () => {
    if (closed) return;
    closed = true;
    player.destroy();
    undoQuality();
    undoView();
    ui.destroy();
    show.dispose?.();
    exitDaylight();
    document.body.classList.remove('show-mode');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    cur.showActive = false;
    if (picker) picker.enabled = true;
    onExit();
  };
  const ui = new ShowUI(player, { title: data.tytul, endTitle: data.zakonczenie, texts, onExit: exit });
  // tryb sprawdzania (?debug): dostęp z konsoli – window.pokaz.player.seek(t), kolizje (src/show/collide.js)
  if (new URLSearchParams(location.search).has('debug')) {
    window.pokaz = { player, show, tl: show.tl, viewer, quality: () => levels[level] };
    window.pokaz.check = async (o) => (await import('./collide.js')).checkCollisions(window.pokaz, o);
  }

  // Kadr podniesiony nad plansze na dole (podpis + sterowanie): kamera patrzy na środek
  // większej „wirtualnej” klatki, a widać jej dolną część – obiekt nie chowa się pod podpisem.
  const cam = viewer.camera;
  const baseFov = cam.fov;
  const fitView = () => {
    const el = viewer.canvas.parentElement;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    // od górnej krawędzi podpisu (a gdy podpis ukryty – np. plansza końcowa – od paska sterowania)
    let cap = ui.root.querySelector('.show-caption').getBoundingClientRect();
    if (!cap.height) cap = ui.root.querySelector('.show-bar').getBoundingClientRect();
    const d = Math.max(0, Math.round((h - cap.top) * 0.8));
    // wąski ekran (telefon pionowo): szerszy kąt widzenia, żeby kadr nie obcinał wagonu
    cam.fov = w < h ? Math.min(72, baseFov / Math.pow(w / h, 0.6)) : baseFov;
    cam.aspect = w / (h + d);
    cam.setViewOffset(w, h + d, 0, d, w, h);
    viewer.invalidate();
  };
  const ro = new ResizeObserver(() => requestAnimationFrame(fitView));
  ro.observe(viewer.canvas.parentElement);
  ro.observe(ui.root.querySelector('.show-caption'));
  fitView();
  const undoView = () => { ro.disconnect(); cam.clearViewOffset(); cam.fov = baseFov; viewer.resize(); };

  // Jakość dopasowana do komputera: gdy w czasie odtwarzania jest poniżej ok. 55 klatek/s, najpierw
  // mniejsza rozdzielczość rysowania (DPR), na końcu bez SSAO. Po wyjściu – ustawienia atlasu.
  const basePR = viewer.renderer.getPixelRatio();
  const levels = [...new Set([basePR, 1.5, 1.25, 1].filter((p) => p <= basePR))].map((pr) => ({ pr, ao: true }));
  if (viewer.composer) levels.push({ pr: levels[levels.length - 1].pr, ao: false });
  let level = 0, frames = 0, time = 0, cooldown = 1.5;
  const setLevel = (i) => {
    level = i;
    const L = levels[i];
    viewer.renderer.setPixelRatio(L.pr);
    if (viewer.composer) {
      viewer.composer.setPixelRatio(L.pr);
      viewer.composer.passes.forEach((p) => { if (p.constructor.name === 'GTAOPass') p.enabled = L.ao; });
    }
    viewer.resize();
    fitView();
  };
  const quality = (dt) => {
    if (!player.playing || level >= levels.length - 1) return;
    if ((cooldown -= dt) > 0) return;
    frames++; time += dt;
    if (frames < 90) return;
    if (frames / time < 55) { setLevel(level + 1); cooldown = 1.5; }
    frames = 0; time = 0;
  };
  if (levels.length > 1) viewer.frameCallbacks.push(quality);
  const undoQuality = () => {
    const i = viewer.frameCallbacks.indexOf(quality);
    if (i >= 0) viewer.frameCallbacks.splice(i, 1);
    viewer.renderer.setPixelRatio(basePR);
  };
  // krótka chwila na ułożenie się widoku i start
  setTimeout(() => { if (!closed) player.play(); }, 400);
  return { player, exit };
}
