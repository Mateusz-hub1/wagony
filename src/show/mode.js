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
  const ui = new ShowUI(player, { title: data.tytul, texts, onExit: exit });

  // Kadr podniesiony nad plansze na dole (podpis + sterowanie): kamera patrzy na środek
  // większej „wirtualnej” klatki, a widać jej dolną część – obiekt nie chowa się pod podpisem.
  const cam = viewer.camera;
  const fitView = () => {
    const el = viewer.canvas.parentElement;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    const cap = ui.root.querySelector('.show-caption').getBoundingClientRect();
    const d = Math.max(0, Math.round((h - cap.top) * 0.8));
    cam.aspect = w / (h + d);
    cam.setViewOffset(w, h + d, 0, d, w, h);
    viewer.invalidate();
  };
  const ro = new ResizeObserver(() => requestAnimationFrame(fitView));
  ro.observe(viewer.canvas.parentElement);
  ro.observe(ui.root.querySelector('.show-caption'));
  fitView();
  const undoView = () => { ro.disconnect(); cam.clearViewOffset(); viewer.resize(); };
  // krótka chwila na ułożenie się widoku i start
  setTimeout(() => { if (!closed) player.play(); }, 400);
  return { player, exit };
}
