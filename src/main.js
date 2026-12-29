// Punkt startowy strony: ekran wyboru wagonu i przeglądarka 3D.
import * as THREE from 'three';
import { Viewer } from './engine/scene.js';
import { loadWagonList, loadWagonData, loadJSON, walk } from './engine/dataLoader.js';
import { buildModel, materialize } from './engine/partRegistry.js';
import { perf, onNarrowChange } from './engine/device.js';
import { Navigator } from './engine/navigator.js';
import { Animator, setOpenRotation, applyCarrier, carrierOf, applyOpenAnim, rememberBase, neededLift } from './engine/explode.js';
import { applyVisibility, applyHighlight } from './engine/visibility.js';
import { Picker } from './engine/picking.js';
import { TreeView } from './ui/tree.js';
import { renderInfo, markPartRows } from './ui/infoPanel.js';
import { renderBreadcrumb, clearBreadcrumb } from './ui/breadcrumb.js';
import { Toolbar } from './ui/toolbar.js';
import { StatusBar } from './ui/statusbar.js';
import { ViewCube } from './engine/viewcube.js';
import { silhouette } from './ui/silhouette.js';
import { icon } from './ui/icons.js';
import { onTheme, toggleTheme } from './ui/themeSwitch.js';
import { Search } from './ui/search.js';
import { isNarrow } from './engine/device.js';
import { MarkingsPanel } from './ui/markings.js';
import { EvnDecoder } from './ui/evnDecoder.js';
import { MARKING_TYPES } from './components/oznakowanie/index.js';
import { printCard, fillPrintCard } from './ui/printCard.js';
import { Callouts, drawCallouts } from './ui/callouts.js';
import { partsList } from './lib/partsList.js';

const $ = (s) => document.querySelector(s);
let viewer = null;   // scena 3D (tworzona raz)
let picker = null;   // obsługa myszki (tworzona raz)
let viewcube = null; // kostka orientacji widoku (tworzona raz)
let callouts = null; // numery pozycji przy częściach (tworzone raz, src/ui/callouts.js)
let current = null;  // otwarty wagon: { root, nav, animator, tree, toolbar, status, model }
let activeShow = null; // trwający pokaz (src/show/mode.js): { exit }

// ---------- Routing: #eaos otwiera wagon, pusty adres = wybór wagonu ----------
window.addEventListener('hashchange', route);
$('#btn-home').addEventListener('click', () => { location.hash = ''; });
$('#btn-theme').addEventListener('click', toggleTheme);
// kolory sceny 3D i kostki orientacji idą za motywem strony
onTheme((theme) => applyTheme(theme));
// wyszukiwarka części (pasek górny)
const search = new Search({
  box: $('#search'), input: $('#search-input'), results: $('#search-results'),
  openBtn: $('#btn-search'), closeBtn: $('#search-close'),
  onPick: (node) => goToPart(node),
  // trafienie numeru GCU (dowolny wagon): link do części – route() otwiera wagon i część
  onPickCode: (wagonId, path) => {
    const h = `#${wagonId}${path ? `/${path}` : ''}`;
    if (location.hash === h) route(); else location.hash = h;
  },
});
// dekoder numeru wagonu (ekran wyboru i pasek górny) – liczy tylko w przeglądarce
const decoder = new EvnDecoder({
  dialog: $('#evn-dialog'), input: $('#evn-input'), result: $('#evn-result'), closeBtn: $('#evn-close'),
  openBtns: [$('#btn-evn'), $('#btn-evn-select')],
});
// tryb „Oznakowanie”: lista znaków nad widokiem 3D
const markings = new MarkingsPanel({
  panel: $('#markings-panel'), list: $('#markings-list'), count: $('#markings-count'), closeBtn: $('#markings-close'),
  onPick: (node) => pickMarking(node),
  onClose: () => setMarkings(false),
});
// po obróceniu telefonu (zmiana układu) ścieżka przełącza się między pełną a skróconą
onNarrowChange(() => { if (current) renderBreadcrumb($('#breadcrumb'), current.nav); });
route();

async function route() {
  // zmiana adresu w trakcie pokazu (np. przycisk Wstecz przeglądarki) kończy pokaz
  if (activeShow && !location.hash.startsWith('#pokaz/')) {
    const s = activeShow;
    activeShow = null;
    s.exit();
  }
  let list;
  // komunikat na ekranie wyboru, dopóki lista wagonów się wczytuje
  $('#select-loading').hidden = false;
  try {
    list = await loadWagonList();
  } catch (e) {
    showError(e);
    return;
  }
  // Adres: #<wagon> albo #<wagon>/<ścieżka części>, np. #eaos/wozek_1/zestaw_1/maznica_1
  let id, partPath;
  try {
    [id, ...partPath] = decodeURIComponent(location.hash.slice(1)).split('/');
  } catch { id = ''; partPath = []; } // uszkodzony adres – ekran wyboru
  partPath = partPath.filter(Boolean).join('/');
  // #pokaz/<id> – pokaz (animacja) na wagonie, np. #pokaz/wymiana_zestawu
  if (id === 'pokaz') { await routeShow(list, partPath); return; }
  // w trybie ?debug można otworzyć też wagon jeszcze nieaktywny (do sprawdzania w trakcie budowy)
  const debug = new URLSearchParams(location.search).has('debug');
  let w = list.wagony.find((x) => x.id === id && (x.aktywny || (debug && x.modul)));
  // wagony testowe wspólnych modułów (data/wagony_testowe.json) – tylko w ?debug, nie ma ich na liście wyboru
  if (!w && debug) w = (await loadJSON('./data/wagony_testowe.json').catch(() => ({ wagony: [] }))).wagony.find((x) => x.id === id);
  if (!w) { showSelect(list); return; }
  // ten sam wagon już otwarty: tylko przejście do części, bez ponownego budowania modelu
  if (current?.wagon.id !== w.id) await openWagon(w);
  if (!current || current.wagon.id !== w.id) return; // błąd wczytywania albo w międzyczasie inny adres
  if (partPath) {
    const node = findPart(current.root, partPath);
    if (node) goToPart(node);
    else { toast('Nie znaleziono części z linku – pokazuję cały wagon.'); syncHash(); }
  }
}

// ---------- Pokazy (src/show/) ----------
// Przycisk na ekranie wyboru i w pasku narzędzi; pełny ekran prosimy od razu w obsłudze kliknięcia
$('#btn-show-select').addEventListener('click', (e) => {
  requestFullscreen();
  location.hash = `pokaz/${e.currentTarget.dataset.show}`;
});
$('#btn-show').addEventListener('click', () => { if (current?.wagon.pokazy?.length) launchShow(current.wagon.pokazy[0]); });
function requestFullscreen() {
  const d = document.documentElement;
  if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
function launchShow(id) {
  if (activeShow || !current) return;
  requestFullscreen();
  // po pokazie wracamy do tej samej części
  showReturn = hashFor(current.nav.selected ?? current.nav.focus);
  location.hash = `pokaz/${id}`;
}
let showReturn = null;
async function routeShow(list, id) {
  const { loadShowDef, startShow } = await import('./show/mode.js');
  const def = await loadShowDef(id).catch(() => null);
  const w = def && list.wagony.find((x) => x.id === def.wagon && x.aktywny && x.pokazy?.includes(id));
  if (!w) { showSelect(list); return; }
  if (activeShow) return; // już trwa
  if (current?.wagon.id !== w.id) await openWagon(w);
  if (!current || current.wagon.id !== w.id) return;
  const back = showReturn ?? `#${w.id}`;
  showReturn = null;
  closeTransientUI();
  try {
    activeShow = await startShow(id, {
      viewer, cur: current, picker,
      onExit: () => {
        const wasActive = activeShow;
        activeShow = null;
        closeWagon(); // wagon budowany od nowa – atlas wraca do stanu sprzed pokazu
        if (!wasActive) return; // wyjście przez zmianę adresu – route() otworzy właściwy widok
        if (location.hash === back) route(); else location.hash = back;
      },
    });
  } catch (e) {
    console.error(e);
    toast(`Nie udało się uruchomić pokazu: ${e.message}`, 6000);
  }
}
// przed pokazem: zamknięte menu, wyszukiwarka, lista znaków, zaznaczenie
function closeTransientUI() {
  document.body.classList.remove('tree-open');
  markings.hide();
  search.close?.();
  // pokaz startuje zawsze ze złożonego wagonu: bez rozłożonych, otwartych, zdjętych i ukrytych części
  // (scenariusz bierze położenia części z chwili startu, a animacja rozkładania jest w pokazie wstrzymana)
  current.nav.reset();
  current.animator.finish();
  applyVisibility(current.nav);
}

// Część o ścieżce (bez nazwy wagonu na początku), np. "wozek_1/zestaw_1/maznica_1"
function findPart(root, partPath) {
  const full = `${root.path}/${partPath}`;
  for (const n of walk(root)) if (n.path === full) return n;
  return null;
}

// Adres części do linku: #eaos/wozek_1/zestaw_1/maznica_1 (cały wagon: #eaos)
function hashFor(node) {
  const rest = node.path.split('/').slice(1).join('/');
  return `#${current.wagon.id}${rest ? `/${rest}` : ''}`;
}

// Pasek adresu pokazuje bieżącą część (bez nowego wpisu w historii i bez zdarzenia hashchange)
function syncHash() {
  const { nav } = current;
  const h = hashFor(nav.selected ?? nav.focus);
  if (location.hash !== h) history.replaceState(null, '', h);
}

// „Kopiuj link” w karcie części: adres strony bez parametrów (?debug, ?theme) + ścieżka części
async function copyLink(node) {
  const url = `${location.origin}${location.pathname}${hashFor(node)}`;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // zapas (np. przeglądarka bez dostępu do schowka): zaznaczony tekst w ukrytym polu
    const t = document.createElement('textarea');
    t.value = url;
    t.setAttribute('readonly', '');
    t.className = 'offscreen';
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* nic */ }
    t.remove();
    if (!ok) { toast(`Skopiuj ręcznie: ${url}`, 8000); return; }
  }
  toast('Skopiowano link do części');
}

function showSelect(list) {
  closeWagon();
  $('#screen-viewer').hidden = true;
  $('#screen-select').hidden = false;
  $('#btn-home').hidden = true;
  $('#btn-tree').hidden = $('#btn-back').hidden = true;
  $('#btn-show').hidden = true;
  // wyszukiwarka zostaje: na ekranie wyboru szuka tylko numerów GCU we wszystkich wagonach
  $('#search').hidden = $('#btn-search').hidden = false;
  search.setRoot(null);
  clearBreadcrumb($('#breadcrumb'));
  $('#select-loading').hidden = true;
  const active = list.wagony.filter((w) => w.aktywny).length;
  $('#select-count').textContent = `${active} ${active === 1 ? 'seria' : active < 5 ? 'serie' : 'serii'}`;
  const box = $('#wagon-list');
  box.innerHTML = '';
  for (const w of list.wagony) box.appendChild(wagonCard(w));
}

// Karta techniczna wagonu na ekranie wyboru
// (tekst z JSON wstawiamy przez textContent – nigdy jako HTML – ochrona przed XSS)
function wagonCard(w) {
  const b = document.createElement('button');
  b.className = 'card';
  b.disabled = !w.aktywny;
  const head = el('div', 'card-head');
  head.append(el('span', 'seria', w.seria), el('div', 'opis', w.opis));
  const open = el('span', 'open', w.aktywny ? 'Otwórz' : 'Wkrótce');
  if (w.aktywny) open.appendChild(icon('chevron'));
  b.append(head, silhouette(w));

  // parametry tylko wtedy, gdy są w danych (data/wagons.json)
  // liczby z odstępem co 3 cyfry (twarda spacja), też dla 4-cyfrowych: 9 000 mm
  const mm = (v) => `${String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} mm`;
  const rows = [];
  if (w.dlugosc_mm) rows.push(['Długość ze zderzakami', mm(w.dlugosc_mm)]);
  if (w.rozstaw_czopow_mm) rows.push(['Rozstaw czopów skrętu', mm(w.rozstaw_czopow_mm)]);
  if (w.rozstaw_osi_mm) rows.push(['Rozstaw osi', mm(w.rozstaw_osi_mm)]);
  if (w.czop_przegub_mm) rows.push(['Czop skrajny – przegub', mm(w.czop_przegub_mm)]);
  if (w.osie) rows.push(['Osie / wózki', `${w.osie}${w.wozki ? ` · ${w.wozki}` : ''}`]);
  if (w.tara_kg) rows.push(['Masa własna (tara)', `${String(Math.round(w.tara_kg)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} kg`]);
  if (w.predkosc_kmh) rows.push(['Prędkość (ładowny)', `${w.predkosc_kmh} km/h`]);
  if (rows.length) {
    const t = el('table', 'spec');
    for (const [k, v] of rows) {
      const tr = document.createElement('tr');
      tr.append(el('th', '', k), el('td', '', v));
      t.appendChild(tr);
    }
    b.appendChild(t);
  }
  b.appendChild(open);
  b.addEventListener('click', () => { location.hash = w.id; });
  return b;
}

// Nowy element z klasą i zwykłym tekstem (bez interpretowania HTML)
function el(tag, className, text) {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text ?? '';
  return e;
}

function showError(e) {
  console.error(e);
  const local = location.protocol === 'file:';
  const msg = local
    ? 'Strony nie da się otworzyć bezpośrednio z pliku. Uruchom w folderze projektu: python3 -m http.server 8000 i wejdź na http://localhost:8000'
    : `Błąd wczytywania: ${e.message}`;
  $('#screen-select').hidden = false;
  $('#select-loading').hidden = true;
  $('#wagon-list').replaceChildren(el('p', 'missing', msg));
  const l = $('#loading');
  l.textContent = msg;
}

// ---------- Karta do druku (src/ui/printCard.js) ----------
// Dane karty: seria, link do części i zrzut widoku 3D części
// (na zrzucie sama część – bez pudła i toru, które by ją zasłaniały; cały wagon – cała scena)
function printOpts(node) {
  let part = node;
  let box = targetBox(part);
  if (box.isEmpty()) { part = current.nav.focus; box = targetBox(part); } // część jeszcze niezbudowana (telefon) – bieżący poziom
  const meshes = [...walk(part)].flatMap((n) => (skip(n) ? [] : n.meshes ?? []));
  const only = part === current.root ? null : new Set(meshes);
  // karta zespołu (część z dziećmi): większy rysunek z numerami pozycji i lista części pod nim
  const parts = part === node && node.children.length ? partsList(node) : null;
  const overlay = parts && callouts.enabled
    ? (ctx, cam, w, h) => drawCallouts(ctx, cam, w, h, { nav: current.nav, list: parts, meshes, px: 10 })
    : null;
  return {
    seria: current.wagon.seria,
    link: `${location.origin}${location.pathname}${hashFor(node)}`,
    parts,
    // proporcje ramki na karcie: 186 × 58 mm, karta zespołu 186 × 115 mm (10 px na mm)
    image: parts
      ? viewer.snapshot(box, { only, width: 1860, height: 1150, margin: 1.3, overlay })
      : viewer.snapshot(box, { only, width: 1860, height: 580 }),
  };
}
// Ctrl+P w przeglądarce 3D drukuje kartę bieżącej części (przycisk wypełnia kartę sam, wcześniej)
window.addEventListener('beforeprint', () => {
  if (!current || document.body.classList.contains('print-card')) return;
  const node = current.nav.selected ?? current.nav.focus;
  fillPrintCard(node, printOpts(node));
});

// ---------- Otwieranie wagonu ----------
async function openWagon(w) {
  $('#select-loading').hidden = true;
  $('#screen-select').hidden = true;
  $('#screen-viewer').hidden = false;
  $('#btn-home').hidden = false;
  $('#btn-tree').hidden = $('#btn-back').hidden = false;
  $('#search').hidden = $('#btn-search').hidden = false;
  const loading = $('#loading');
  loading.hidden = false;
  loading.textContent = 'Wczytywanie…';

  try {
    if (!viewer) {
      viewer = new Viewer($('#c'));
      viewer.frameCallbacks.push(frame);
      viewcube = new ViewCube(viewer, $('#viewcube'), { onPick: (dir) => viewFrom(dir) });
      viewer.afterRender.push(() => viewcube.render());
      callouts = new Callouts(viewer, $('#callouts'), { onDoubleClick: (n) => onDoubleClick(n) });
      applyTheme(document.documentElement.dataset.theme);
    }
    viewer.resize();
    closeWagon();

    const root = await loadWagonData(w.plik);
    const mod = await import(new URL(w.modul, document.baseURI).href);
    // w trybie ?debug pełny model (żeby sprawdzanie kolizji objęło wszystkie części),
    // chyba że w adresie jest też &lazy (do sprawdzania leniwego budowania)
    const q = new URLSearchParams(location.search);
    const lazy = perf.lazyDetails && (!q.has('debug') || q.has('lazy'));
    const model = await buildModel(root, mod.builders, { lazy });
    viewer.scene.add(model);
    rememberBase(root); // najniższe punkty części w złożonym wagonie (rozkładanie nie może wejść w tor)

    const nav = new Navigator(root);
    const animator = new Animator(root);
    const tree = new TreeView($('#tree'), nav);
    const toolbar = new Toolbar($('#toolbar'), nav, makeActions(nav), { back: $('#btn-back') });
    const status = new StatusBar($('#statusbar'), w.seria, root);
    $('#tree-count').textContent = `${status.total} części`;
    // przycisk pokazu tylko przy wagonach, które mają pokaz (data/wagons.json → pokazy)
    $('#btn-show').hidden = !w.pokazy?.length;
    current = { wagon: w, root, nav, animator, tree, toolbar, status, model, builders: mod.builders, flyAfterBuild: null };
    current.callouts = callouts; // numery pozycji (też do sprawdzania w ?debug: atlas.callouts)
    search.setRoot(root);
    markings.setRoot(root);
    nav.highlightSet = null;
    callouts.attach(current);

    picker ??= new Picker(viewer, nav, { onDoubleClick: (n) => onDoubleClick(n) });
    picker.nav = nav;

    nav.addEventListener('change', (e) => onChange(e.detail.kind));
    onChange('init');
    viewer.resetCamera(targetBox(root), 0.001);
    loading.hidden = true;
    // tryb sprawdzania (?debug w adresie) – patrz src/engine/debug.js
    const params = new URLSearchParams(location.search);
    if (params.has('debug')) (await import('./engine/debug.js')).installDebug(current, viewer, params);
  } catch (e) {
    console.error(e);
    loading.textContent = `Błąd: ${e.message}`;
  }
}

function closeWagon() {
  if (!current) return;
  current.toolbar.destroy();
  markings.hide();
  callouts?.attach(null);
  viewer.scene.remove(current.model);
  current.model.traverse((o) => {
    if (!o.isMesh) return;
    // tekstury znaków oznakowania są własne (rysowane na canvas) – zwalniamy je razem z materiałem
    if (o.material.userData?.decal) o.material.map?.dispose();
    o.geometry.dispose();
    o.material.dispose();
  });
  current = null;
}

// ---------- Reakcja na zmiany stanu ----------
function onChange(kind) {
  const { nav, tree, toolbar } = current;
  viewer.invalidate(); // każda zmiana stanu zmienia obraz
  if (kind === 'hover') {
    applyHighlight(nav);
    viewer.canvas.style.cursor = nav.hovered ? 'pointer' : '';
    callouts.updateHot();
    markPartRows($('#info-content'), nav);
    return;
  }
  // wyjście z grupy oznakowania (np. Esc, inny poziom) kończy tryb „Oznakowanie”
  if (markings.isOpen && !Navigator.isInside(nav.focus, markings.group)) endMarkings();
  buildDetails();
  applyVisibility(nav);
  // wejście w zespół z flagą "ukryj_otoczenie" (np. zestaw kołowy): tor prawie niewidoczny
  let deep = false;
  for (let n = nav.focus; n; n = n.parent) if (n.ukryjOtoczenie) deep = true;
  viewer.setTrackDim(deep);
  // części rozłożone w dół nie mogą wejść w tor – cały wagon unosi się o brakującą wysokość
  // (tor ukryty: zostaje bieżące uniesienie)
  if (!deep) current.animator.lift = liftFor(nav);
  tree.update();
  toolbar.update();
  updateMarkingsButton();
  callouts.refresh();
  updateCalloutsButton();
  if (markings.isOpen) markings.render(nav.selected);
  current.status.update(nav);
  renderInfo($('#info-content'), nav.selected ?? nav.focus, nav, { onCopyLink: copyLink, onDecode: (n) => decoder.open(evnOf(n)), onPrint: (n) => printCard(n, printOpts(n)) });
  syncHash();
  renderBreadcrumb($('#breadcrumb'), nav);
  if (kind === 'focus' || kind === 'explode') viewer.flyToBox(targetBox(nav.focus));
  if (kind === 'reset') viewer.resetCamera(targetBox(nav.root));
}

function makeActions(nav) {
  return {
    explode() {
      const s = nav.selected;
      if (s && s !== nav.focus && s.children.length) nav.enter(s);
      else nav.explodeCurrent();
    },
    collapse: () => nav.collapse(),
    up: () => nav.up(),
    hide: () => nav.selected && nav.toggleHidden(nav.selected),
    isolate() {
      if (!nav.selected) return;
      nav.isolate(nav.selected);
      viewer.flyToBox(targetBox(nav.selected));
    },
    showall: () => nav.showAll(),
    remove: () => nav.toggleRemoved(nav.selected),
    reset: () => nav.reset(),
    // telefon: lista zwinięta po wyborze znaku – przycisk najpierw ją rozwija
    callouts: () => { callouts.setEnabled(!callouts.enabled); updateCalloutsButton(); },
    markings: () => (markings.isOpen && !markings.expanded ? markings.show() : setMarkings(!markings.isOpen)),
  };
}

// ---------- Tryb „Oznakowanie” ----------
// Włączenie: poziom grupy "oznakowanie" (bez rozkładania, wagon zostaje pełny – flaga bez_duchow),
// wszystkie znaki wyróżnione, lista znaków. Wyłączenie: powrót do całego wagonu.
function setMarkings(on) {
  if (!current || !markings.available) return;
  const { nav } = current;
  if (on) {
    nav.highlightSet = new Set(markings.items);
    markings.show();
    const sel = nav.selected && MARKING_TYPES.has(nav.selected.typ) ? nav.selected : null;
    if (nav.focus !== markings.group) nav.focusTo(markings.group, { explode: false, select: sel });
    else onChange('select');
  } else {
    endMarkings();
    if (Navigator.isInside(nav.focus, markings.group)) nav.focusTo(nav.root, { explode: nav.root.exploded });
    else onChange('select');
  }
}
function endMarkings() {
  markings.hide();
  if (current) current.nav.highlightSet = null;
}
function updateMarkingsButton() {
  const b = $('#toolbar [data-act="markings"]');
  if (!b) return;
  b.disabled = !markings.available;
  b.classList.toggle('on', markings.isOpen);
  b.setAttribute('aria-pressed', String(markings.isOpen));
}

// Przycisk „Numery” (N): stan włączony / wyłączony
function updateCalloutsButton() {
  const b = $('#toolbar [data-act="callouts"]');
  if (!b) return;
  b.classList.toggle('on', callouts.enabled);
  b.setAttribute('aria-pressed', String(callouts.enabled));
}

// Wybór znaku (lista, wyszukiwarka, link): tryb oznakowania, zaznaczenie, kamera na wprost znaku
function pickMarking(node) {
  const { nav } = current;
  if (!markings.isOpen) { nav.highlightSet = new Set(markings.items); markings.show(); }
  if (nav.focus !== markings.group) nav.focusTo(markings.group, { explode: false, select: node });
  else nav.select(node);
  // kierunek kamery: prostopadle do znaku (oś z znaku w świecie), lekko z góry
  const dir = node.object.getWorldDirection(new THREE.Vector3());
  dir.y += 0.25;
  const box = targetBox(node);
  if (!box.isEmpty()) box.expandByScalar(isNarrow() ? 0.2 : 0.6); // trochę otoczenia wokół (telefon: ciaśniej – mały ekran)
  viewer.flyToBox(box, { dir });
  // telefon: lista zwija się, karta opisu tylko z nazwą – znak ma być widoczny (dotknięcie karty ją rozwija)
  if (isNarrow()) { markings.collapse(); $('#info-panel').dataset.sheet = 'min'; }
}

// Numer EVN z danych grupy oznakowania (param.dane.evn) – do przycisku „Rozpisz ten numer”
function evnOf(node) {
  for (let n = node; n; n = n.parent) if (n.param?.dane?.evn) return n.param.dane.evn;
  return null;
}

// Kolory sceny i kostki orientacji według motywu strony (zmienne CSS z css/style.css)
function applyTheme(theme) {
  if (!viewer) return;
  viewer.setTheme(theme);
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  viewcube.setColors({ face: v('--panel-2'), faceHover: v('--accent'), text: v('--muted'), textHover: v('--on-accent'), line: v('--line-strong') });
}

// Widok z kostki orientacji: kamera na wprost wybranej ściany, kadr na bieżący poziom
function viewFrom(dir) {
  if (!current) return;
  viewer.flyToBox(targetBox(current.nav.isolated ?? current.nav.focus), { dir });
}

// Przejście do części (wyszukiwarka, link): poziom rodzica, zaznaczenie, kamera, panel opisu
function goToPart(node) {
  if (!current) return;
  const { nav } = current;
  if (MARKING_TYPES.has(node.typ)) { pickMarking(node); return; }
  if (node === nav.root) nav.reset();
  else nav.select(node);
  current.flyAfterBuild = node.lazy ? node : null;
  if (node !== nav.root) viewer.flyToBox(padded(targetBox(node)));
  // telefon: karta opisu do połowy ekranu, żeby od razu było widać opis
  if (isNarrow()) $('#info-panel').dataset.sheet = 'half';
}

// Pudełko powiększone o 40 % (żeby wokół części było trochę otoczenia)
function padded(box) {
  if (box.isEmpty()) return box;
  return box.clone().expandByVector(box.getSize(new THREE.Vector3()).multiplyScalar(0.2));
}

function onDoubleClick(node) {
  const { nav } = current;
  if (node === nav.focus) return;
  if (!nav.enter(node)) toast('To pojedyncza część – nie da się jej dalej rozłożyć.');
}

// Leniwe szczegóły (telefon): części niezbudowane jeszcze (np. łożysko w maźnicy)
// budujemy, gdy stają się widoczne, czyli gdy ich rodzic jest na ścieżce do bieżącego poziomu.
function buildDetails() {
  const cur = current;
  const todo = [];
  for (const n of Navigator.chain(cur.nav.focus)) for (const c of n.children) if (c.lazy) todo.push(c);
  if (!todo.length) return;
  Promise.all(todo.map((n) => materialize(n, cur.builders))).then(() => {
    if (current !== cur) return; // w międzyczasie otwarto inny wagon
    applyVisibility(cur.nav);
    callouts.refresh(); // części mają już siatki – punkty zaczepienia numerów od nowa
    viewer.invalidate();
    // część wybrana z wyszukiwarki dopiero teraz ma model – kamera leci do niej
    if (cur.flyAfterBuild) { viewer.flyToBox(padded(targetBox(cur.flyAfterBuild))); cur.flyAfterBuild = null; }
  }).catch((e) => console.error(e));
}

// Wykonuje fn, gdy wszystkie części stoją w położeniach KOŃCOWYCH (po animacji),
// a wagon jest uniesiony o lift; potem przywraca bieżący stan animacji.
function atRest(lift, fn) {
  const { root } = current;
  const saved = [];
  const y = root.object.position.y;
  root.object.position.y = lift;
  for (const n of walk(root)) {
    if (!n.parent) continue;
    const o = n.object, u = o.userData;
    saved.push([o, o.position.clone(), o.rotation.clone()]);
    o.position.copy(u.basePos)
      .addScaledVector(u.explode, n.parent.exploded ? 1 : 0)
      .addScaledVector(u.remove, n.removed ? 1 : 0);
    if (u.removeRot) setOpenRotation(o, n.removed ? 1 : 0);
    applyOpenAnim(n, n.removed ? 1 : 0);
    applyCarrier(n, root, o);
  }
  root.object.updateMatrixWorld(true);
  const result = fn();
  for (const [o, p, r] of saved) { o.position.copy(p); o.rotation.copy(r); }
  root.object.position.y = y;
  // ruch wewnątrz części (onOpen) wraca do bieżącego stanu animacji
  for (const n of walk(root)) if (n.parent) applyOpenAnim(n, n.object.userData.curR);
  root.object.updateMatrixWorld(true);
  return result;
}

// Uniesienie wagonu dla bieżącego poziomu (0, gdy wagon jest złożony)
function liftFor(nav) {
  if (nav.focus === nav.root && !nav.root.exploded) return 0;
  return atRest(0, () => neededLift(nav.focus, skip));
}

// Pudełko obejmujące część PO zakończeniu animacji (żeby kamera od razu leciała w dobre miejsce)
function targetBox(node) {
  return atRest(current.animator.lift, () => {
    const box = new THREE.Box3();
    for (const n of walk(node)) {
      if (skip(n)) continue;
      for (const m of n.meshes ?? []) box.expandByObject(m); // część jeszcze niezbudowana (leniwa) nie ma siatek
    }
    return box;
  });
}
function skip(n) {
  for (let p = n; p; p = p.parent) if (p.hidden || (p.removed && !p.object.userData.opens)) return true;
  const c = carrierOf(n, current.root); // znak na ukrytej części (np. ścianie) też pomijamy
  return c ? skip(c) : false;
}

// Animacja rozkładania – co klatkę
function frame(dt) {
  if (!current || current.showActive) return; // w pokazie ruchem części steruje scenariusz
  // dopóki coś się rusza, rysujemy każdą klatkę (rysowanie na żądanie, patrz scene.js)
  if (current.animator.isMoving()) viewer.invalidate();
  if (current.animator.update(dt)) applyVisibility(current.nav);
}

let toastTimer = null;
function toast(msg, ms = 2500) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
