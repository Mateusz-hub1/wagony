// Sprawdzenie danych i kodu bez przeglądarki (uruchamiane też w GitHub Actions).
//   node tools/check-data.mjs          – wszystkie kontrole
//   node tools/check-data.mjs --hash   – tylko wypisz skrót sha256 importmapy (do CSP w index.html)
//   node tools/check-data.mjs --zweryfikuj <seria>  – status "zweryfikowane" we wszystkich opisach serii
//                                       (albo --zweryfikuj components/<plik> dla wspólnego podzespołu)
//
// Kontrole:
//   1. każdy plik data/**/*.json jest poprawnym JSON-em
//   2. data/wagons.json: pliki danych i moduły wagonów istnieją (wagony testowe z data/wagony_testowe.json – w kontroli 5)
//   3. "ref" i "opis_wspolny" wskazują istniejący plik i istniejący szablon / opis
//   4. id części: tylko małe litery łacińskie, cyfry i "_" (bez polskich znaków), bez powtórzeń wśród rodzeństwa
//   5. zgodność z builderami: każda część ma builder, gniazda buildera = id dzieci w JSON
//   6. żadna ścieżka nie zaczyna się od "/" (strona działa w podkatalogu GitHub Pages)
//   7. skrót importmapy w Content-Security-Policy zgadza się z jej treścią
//   8. bez atrybutów style="..." w index.html (CSP blokuje style inline)
//   9. ikony: każda ikona użyta w kodzie (#i-nazwa, icon('nazwa'), iconHTML('nazwa')) jest w assets/icons.svg
//  10. data/wagons.json: pole "sylwetka" ma znany rodzaj (src/ui/silhouette.js)
//  12. data/wersja.json: pola autor i powstanie (RRRR-MM-DD); pola "wersja"
//      nie wpisujemy ręcznie – dopisuje je publikacja w GitHub Actions (.github/workflows/publikacja.yml)
//  11. oznakowanie (param.dane w węźle "oznakowanie"): numer EVN – 12 cyfr z poprawną cyfrą kontrolną,
//      wszystkie znaki EVN wagonu z tym samym numerem, VKM tylko fikcyjny (lista niżej), tara i długość zgodne z data/wagons.json, tabela obciążeń
//      z polem zrodlo ("karta" / "obliczeniowa"), nośnik znaku (param.nosnik) istnieje w drzewie,
//      każdy opis w data/components/oznakowanie.json ma status
//      hamulec ręczny obsługiwany z ziemi (typ hamulec_reczny_z_ziemi) ma znak hamulca ręcznego z "z_ziemi": true,
//      a hamulec ręczny na ścianie czołowej (typ hamulec_reczny) – bez "z_ziemi"
//  14. pokazy (data/pokazy/<id>.json, src/show/): każdy pokaz z data/wagons.json ("pokazy") ma plik,
//      pola id, tytul, wagon, modul (istnieje), status, kroki z id / tytul / opis; każdy krok scenariusza
//      (STEP_IDS w module) ma podpis; bez nazw firm i marek w tekstach pokazu
//  13. wyszukiwanie numerów (src/lib/gcu.js): rozpoznawanie źródła (GCU Zał. 9 / Zał. 10 / TSI / EN),
//      „4.2” w trybie domyślnym nie zwraca punktów TSI ani Zał. 10, kody 1.8.3 i 6.1.1.5 są w danych
//  15. lista części poziomu (src/lib/partsList.js – numery w 3D, tabela, karta do druku): powtarzające się
//      części jako jedna pozycja z liczbą sztuk (2 koła w zestawie), numery 1..n bez luk w każdym zespole,
//      w kolumnie kodów tylko kody usterek GCU Zał. 9
//  16. teksty widoczne dla użytkownika (dopisek, nazwy, pola opisu, podpisy pokazów) bez oznaczeń osi
//      układu 3D („+x”, „−x”, „+z”, „−z”) – pisz „strona 1 / strona 2”, „koniec 1 / koniec 2”;
//      także urwane „koniec −” / „strona +” (znak bez numeru)
//  17. kompletność opisów (po rozwinięciu ref, szablonów i opis_wspolny): każda część ma pola funkcja i budowa,
//      rodzeństwo nie ma identycznych nazw (nazwa_pl + dopisek – dodaj „strona 1 / 2”, „koniec 1 / 2”, „nr …”),
//      w tekstach widocznych nie ma słowa SZACUNKOWE (to oznaczenie tylko dla komentarzy w kodzie – w opisie
//      pisz „wymiar orientacyjny”)
import { readFileSync, readdirSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import * as nodeModule from 'node:module';

const ROOT = resolve(import.meta.dirname, '..');
const rel = (p) => relative(ROOT, p);
const errors = [];
const err = (msg) => errors.push(msg);

// ---------- pomocnicze ----------
function filesIn(dir, ext) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...filesIn(p, ext));
    else if (name.endsWith(ext)) out.push(p);
  }
  return out.sort();
}

// Przechodzi po wszystkich obiektach w JSON-ie: fn(obiekt, ścieżka w pliku)
function eachObject(v, fn, where = '') {
  if (Array.isArray(v)) v.forEach((x, i) => eachObject(x, fn, `${where}[${i}]`));
  else if (v && typeof v === 'object') {
    fn(v, where);
    for (const [k, x] of Object.entries(v)) eachObject(x, fn, where ? `${where}.${k}` : k);
  }
}

function importmapOf(html) {
  return html.match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1];
}
const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('base64');

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');

if (process.argv.includes('--hash')) {
  console.log(`'sha256-${sha256(importmapOf(html) ?? '')}'`);
  process.exit(0);
}

// ---------- --zweryfikuj <seria> ----------
// Ustawia status "zweryfikowane" we wszystkich opisach jednej serii (np. eas -> data/eas.json)
// albo wspólnego pliku (np. components/pudlo -> data/components/pudlo.json). Inne kontrole nie są wtedy uruchamiane.
const zIdx = process.argv.indexOf('--zweryfikuj');
if (zIdx >= 0) {
  const arg = process.argv[zIdx + 1];
  const list = JSON.parse(readFileSync(join(ROOT, 'data/wagons.json'), 'utf8')).wagony ?? [];
  const w = list.find((x) => x.id === arg);
  const file = w ? w.plik : arg && /^components\/[a-z0-9_]+$/.test(arg.replace(/\.json$/, '')) ? `${arg.replace(/\.json$/, '')}.json` : null;
  if (!file || !existsSync(join(ROOT, 'data', file))) {
    console.error(`Nieznana seria "${arg ?? ''}". Podaj jedną z: ${list.map((x) => x.id).join(', ')} albo components/<plik>.`);
    process.exit(1);
  }
  // Podmiana tylko wartości "status" w tekście pliku – reszta formatowania zostaje bez zmian
  // (status występuje tylko w opisach: "opisy" i "nadpisz" → "opis")
  const p = join(ROOT, 'data', file);
  const text = readFileSync(p, 'utf8');
  let changed = 0, all = 0;
  const out = text.replace(/("status"\s*:\s*)"([^"]*)"/g, (m, key, val) => {
    all++;
    if (val === 'zweryfikowane') return m;
    changed++;
    return `${key}"zweryfikowane"`;
  });
  JSON.parse(out); // zabezpieczenie: plik nadal musi być poprawnym JSON-em
  if (changed) writeFileSync(p, out);
  console.log(`data/${file}: zmieniono status na "zweryfikowane" w ${changed} z ${all} opisów.`);
  process.exit(0);
}

// ---------- 1. poprawność JSON ----------
const data = new Map(); // ścieżka względem data/ -> treść
for (const f of filesIn(join(ROOT, 'data'), '.json')) {
  try {
    data.set(relative(join(ROOT, 'data'), f).split('\\').join('/'), JSON.parse(readFileSync(f, 'utf8')));
  } catch (e) {
    err(`[json] ${rel(f)}: ${e.message}`);
  }
}

// ---------- 6. ścieżki zaczynające się od "/" ----------
const PATH_KEYS = ['ref', 'opis_wspolny', 'plik', 'modul', 'model'];
for (const [file, json] of data) {
  eachObject(json, (o, where) => {
    for (const k of PATH_KEYS) {
      if (typeof o[k] === 'string' && o[k].startsWith('/')) err(`[ścieżka] data/${file} ${where}.${k}: "${o[k]}" zaczyna się od "/"`);
    }
  });
}
const map = importmapOf(html);
if (!map) err('[importmapa] brak <script type="importmap"> w index.html');
else {
  try {
    for (const [k, v] of Object.entries(JSON.parse(map).imports ?? {})) {
      if (v.startsWith('/') || /^[a-z]+:/i.test(v)) err(`[ścieżka] index.html importmapa "${k}": "${v}" – ma być ścieżka względna (./...)`);
    }
  } catch (e) { err(`[importmapa] niepoprawny JSON: ${e.message}`); }
}
const codeFiles = [join(ROOT, 'index.html'), ...filesIn(join(ROOT, 'src'), '.js'), ...filesIn(join(ROOT, 'css'), '.css')];
const ABS = [
  /\b(?:src|href)\s*=\s*["']\/(?!\/)/g,                       // atrybuty HTML
  /\b(?:from|import)\s*\(?\s*["']\/(?!\/)/g,                 // importy modułów
  /\b(?:fetch|new URL|loadJSON)\s*\(\s*[`"']\/(?!\/)/g,       // adresy w kodzie
  /url\(\s*["']?\/(?!\/)/g,                                  // CSS
];
for (const f of codeFiles) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (ABS.some((re) => { re.lastIndex = 0; return re.test(line); })) {
      err(`[ścieżka] ${rel(f)}:${i + 1}: ścieżka zaczyna się od "/": ${line.trim().slice(0, 100)}`);
    }
  });
}

// ---------- 7. skrót importmapy w CSP ----------
const csp = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i)?.[1];
if (!csp) err('[csp] brak meta Content-Security-Policy w index.html');
else if (map != null) {
  const h = `'sha256-${sha256(map)}'`;
  if (!csp.includes(h)) err(`[csp] skrót importmapy w CSP nie pasuje. Wpisz w script-src: ${h} (node tools/check-data.mjs --hash)`);
}

// ---------- 8. style inline w index.html ----------
html.split('\n').forEach((line, i) => {
  if (/\sstyle\s*=\s*["']/i.test(line)) err(`[csp] index.html:${i + 1}: atrybut style="..." – CSP go zablokuje, przenieś styl do css/style.css`);
});

// ---------- 9. ikony ----------
const iconsFile = join(ROOT, 'assets/icons.svg');
if (!existsSync(iconsFile)) err('[ikony] brak pliku assets/icons.svg');
else {
  const have = new Set([...readFileSync(iconsFile, 'utf8').matchAll(/<symbol id="i-([a-z0-9-]+)"/g)].map((m) => m[1]));
  const USE = [/#i-([a-z0-9-]+)/g, /\bicon(?:HTML)?\(\s*'([a-z0-9-]+)'/g];
  for (const f of [join(ROOT, 'index.html'), ...filesIn(join(ROOT, 'src'), '.js')]) {
    const text = readFileSync(f, 'utf8');
    for (const re of USE) for (const m of text.matchAll(re)) {
      if (!have.has(m[1])) err(`[ikony] ${rel(f)}: brak ikony "${m[1]}" w assets/icons.svg`);
    }
  }
}

// ---------- 2. wagons.json ----------
const wagons = data.get('wagons.json')?.wagony ?? [];
if (!wagons.length) err('[wagony] data/wagons.json: brak listy "wagony"');
for (const w of wagons) {
  if (!data.has(w.plik)) err(`[wagony] ${w.id}: brak pliku data/${w.plik}`);
  if (w.modul && !existsSync(join(ROOT, w.modul))) err(`[wagony] ${w.id}: brak modułu ${w.modul}`);
  // 10. rodzaj sylwetki na karcie wyboru
  const SYLWETKI = ['weglarka', 'samowyladowczy', 'platforma', 'platforma_klonice', 'kontenerowa', 'przegubowa', 'lejowy', 'plandeka', 'pokrywy', 'sciany_przesuwne', 'dach_wahliwy', 'kieszeniowa', 'kryty_dwupoziomowy', 'kryty'];
  if (w.sylwetka !== undefined && !SYLWETKI.includes(w.sylwetka)) err(`[wagony] ${w.id}: nieznana sylwetka "${w.sylwetka}" (dozwolone: ${SYLWETKI.join(', ')})`);
}

// ---------- 12. wersja.json ----------
{
  const v = data.get('wersja.json');
  if (!v) err('[wersja] brak pliku data/wersja.json');
  else {
    if (typeof v.autor !== 'string' || !v.autor) err('[wersja] data/wersja.json: brak pola "autor"');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.powstanie ?? '')) err('[wersja] data/wersja.json: pole "powstanie" w formacie RRRR-MM-DD');
    if ('wersja' in v) err('[wersja] data/wersja.json: pole "wersja" wpisuje tylko publikacja w GitHub Actions – usuń je z repozytorium');
  }
}

// ---------- 3. ref i opis_wspolny (wszystkie wystąpienia, także w nieużywanych szablonach) ----------
for (const [file, json] of data) {
  eachObject(json, (o, where) => {
    if (typeof o.ref === 'string') {
      const [f, anchor] = o.ref.split('#');
      const comp = data.get(f);
      if (!comp) err(`[ref] data/${file} ${where}: "${o.ref}" – brak pliku data/${f}`);
      else if (anchor ? !comp.szablony?.[anchor] : !comp.drzewo) {
        err(`[ref] data/${file} ${where}: "${o.ref}" – brak ${anchor ? `szablonu "${anchor}"` : 'drzewa'} w data/${f}`);
      }
    }
    if (typeof o.opis_wspolny === 'string') {
      const [f, anchor] = o.opis_wspolny.split('#');
      const comp = data.get(f);
      if (!comp) err(`[opis_wspolny] data/${file} ${where}: "${o.opis_wspolny}" – brak pliku data/${f}`);
      else if (!anchor || !comp.opisy?.[anchor]) err(`[opis_wspolny] data/${file} ${where}: "${o.opis_wspolny}" – brak opisu "${anchor}" w data/${f}`);
    }
  });
}

// ---------- 16. oznaczenia osi w tekstach widocznych dla użytkownika ----------
// Strona 1 = +z, koniec 1 = +x (jak resory, cięgła i oznakowanie). Kod serii (np. „Eas-z”, „Falns-x”) nie jest błędem,
// bo przed znakiem stoi litera. Pola ukryte (do_sprawdzenia, zrodla, uwagi) i param nie są sprawdzane.
const VISIBLE = new Set(['dopisek', 'nazwa', 'nazwa_pl', 'nazwa_en', 'funkcja', 'budowa', 'typowe_uszkodzenia',
  'wymiary_graniczne', 'przepisy', 'tytul', 'opis']);
const AXIS_RE = /(^|[^\p{L}\d])[+\-−–][xz](?![\p{L}\d_])/u;
const SIGN_RE = /\b(?:koniec|strona|bok|czoło)\s+[+\-−–]\s*(?:,|$)/u; // dopisek „koniec −” po usunięciu „x”
for (const [file, json] of data) {
  eachObject(json, (o, where) => {
    for (const [k, v] of Object.entries(o)) {
      if (!VISIBLE.has(k)) continue;
      for (const t of (Array.isArray(v) ? v : [v])) {
        if (typeof t !== 'string') continue;
        const m = t.match(AXIS_RE);
        if (m) err(`[osie] data/${file} ${where}.${k}: „${t.slice(Math.max(0, m.index - 20), m.index + 25)}” – zamiast osi „+x/−x/+z/−z” pisz „koniec 1 / 2”, „strona 1 / 2”`);
        if (k === "dopisek" && SIGN_RE.test(t)) err(`[osie] data/${file} ${where}.${k}: „${t}” – znak zamiast numeru, pisz „koniec 1 / 2”, „strona 1 / 2”`);
        // 17. słowo SZACUNKOWE tylko w komentarzach kodu (pola ukryte, np. uwagi, nie są sprawdzane)
        if (/SZACUNKOWE/i.test(t)) err(`[opis] data/${file} ${where}.${k}: słowo „SZACUNKOWE” w tekście widocznym – pisz „wymiar orientacyjny”`);
      }
    }
  });
}

// ---------- 4. id części (w surowych danych: drzewo, szablony, "bez", "nadpisz") ----------
const ID_RE = /^[a-z0-9_]+$/;
const badId = (id) => typeof id !== 'string' || !ID_RE.test(id);
for (const [file, json] of data) {
  if (file === 'wagons.json') {
    for (const w of wagons) if (badId(w.id)) err(`[id] data/wagons.json: niepoprawne id "${w.id}"`);
    continue;
  }
  eachObject({ drzewo: json.drzewo, szablony: json.szablony }, (o, where) => {
    if ('id' in o && badId(o.id)) err(`[id] data/${file} ${where}: niepoprawne id "${o.id}" (dozwolone: a-z, 0-9, _)`);
    for (const id of o.bez ?? []) if (badId(id)) err(`[id] data/${file} ${where}.bez: niepoprawne id "${id}"`);
    for (const id of Object.keys(o.nadpisz ?? {})) if (badId(id)) err(`[id] data/${file} ${where}.nadpisz: niepoprawne id "${id}"`);
    if (Array.isArray(o.children)) {
      const seen = new Set();
      for (const c of o.children) {
        if (c.id && seen.has(c.id)) err(`[id] data/${file} ${where}: powtórzone id "${c.id}" wśród rodzeństwa`);
        seen.add(c.id);
      }
    }
  });
}

// ---------- 5. zgodność drzewa części z builderami ----------
// Wczytujemy dane tym samym kodem co strona (src/engine/dataLoader.js).
// Potrzebne zastępniki: document.baseURI i fetch czytający pliki z dysku.
// mapowanie "three" -> vendor/three (jak importmapa); registerHooks w nowszym Node, register w starszym
const loaderUrl = pathToFileURL(join(ROOT, 'tools/three-loader.mjs')).href;
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (await import(loaderUrl)).resolve });
else nodeModule.register(loaderUrl);
globalThis.document ??= { baseURI: pathToFileURL(ROOT + '/').href };
globalThis.fetch = async (url) => {
  const p = fileURLToPath(url);
  const ok = existsSync(p);
  return { ok, status: ok ? 200 : 404, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};
// ostrzeżenia z dataLoader.js ("[dane] Brak ...") traktujemy jako błędy
const origWarn = console.warn;
let warnPrefix = '';
console.warn = (...a) => {
  const msg = a.map(String).join(' ');
  if (msg.startsWith('[dane]')) err(`${warnPrefix}${msg}`);
  else origWarn(...a);
};

const { loadWagonData, walk, displayName } = await import(pathToFileURL(join(ROOT, "src/engine/dataLoader.js")).href);
const { isValidEVN } = await import(pathToFileURL(join(ROOT, 'src/lib/evn.js')).href);
// Fikcyjne oznaczenia posiadacza (VKM) dozwolone na modelach – sprawdzone, że nie ma ich w rejestrze ERA (200. lista, 09.11.2026)
const VKM_FIKCYJNE = ['XATL'];
{
  const oz = data.get('components/oznakowanie.json');
  for (const [k, o] of Object.entries(oz?.opisy ?? {})) if (!o.status) err(`[oznakowanie] data/components/oznakowanie.json opis "${k}": brak pola status`);
}
let builderChecked = 0;
// wagony testowe wspólnych modułów (tylko ?debug) – też sprawdzane z builderami
const testWagons = data.get('wagony_testowe.json')?.wagony ?? [];
for (const w of [...wagons, ...testWagons]) {
  if (!data.has(w.plik) || !w.modul) continue;
  warnPrefix = `[${w.id}] `;
  let root, builders;
  try {
    root = await loadWagonData(w.plik);
    ({ builders } = await import(pathToFileURL(join(ROOT, w.modul)).href));
  } catch (e) {
    err(`[${w.id}] nie udało się wczytać danych lub modułu: ${e.message ?? e}`);
    continue;
  }
  if (!builders) { err(`[${w.id}] ${w.modul} nie eksportuje "builders"`); continue; }
  for (const node of walk(root)) {
    // ścieżki bez polskich znaków i bez powtórzeń wśród rodzeństwa (po rozwinięciu ref i szablonów)
    if (badId(node.id)) err(`[${w.id}] ${node.path}: niepoprawne id "${node.id}"`);
    const ids = node.children.map((c) => c.id);
    for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) err(`[${w.id}] ${node.path}: powtórzone id dziecka "${id}"`);
    // 17. kompletność opisu i jednoznaczne nazwy rodzeństwa (tylko wagony z listy – testowe pomijamy)
    if (!testWagons.includes(w)) {
      const lack = ['funkcja', 'budowa'].filter((k) => !String(node.opis[k] ?? '').trim());
      if (lack.length) err(`[opis] [${w.id}] ${node.path} (${node.typ}): brak pola ${lack.join(' i ')}`);
      const names = new Map();
      for (const ch of node.children) {
        const nm = displayName(ch);
        names.set(nm, [...(names.get(nm) ?? []), ch.id]);
      }
      for (const [nm, same] of names) {
        if (same.length > 1) err(`[nazwy] [${w.id}] ${node.path}: ${same.length} części o tej samej nazwie „${nm}” (${same.join(', ')}) – dodaj dopisek „strona 1 / 2”, „koniec 1 / 2” albo „nr …”`);
      }
    }

    if (node.model) continue; // część z pliku .glb – gniazda są w pliku, nie w kodzie
    const build = builders[node.typ];
    if (!build) { err(`[${w.id}] ${node.path}: brak buildera dla typu "${node.typ}"`); continue; }
    let obj;
    try { obj = build(node); } catch (e) { err(`[${w.id}] ${node.path}: builder "${node.typ}" rzucił wyjątek: ${e.message}`); continue; }
    const slots = obj?.userData?.slots ?? {};
    for (const id of ids) if (!slots[id]) err(`[${w.id}] ${node.path}: builder "${node.typ}" nie ma gniazda dla "${id}"`);
    for (const id of Object.keys(slots)) if (!ids.includes(id)) err(`[${w.id}] ${node.path}: gniazdo "${id}" w "${node.typ}" nie ma części w JSON`);
    builderChecked++;
  }
  checkMarkings(w, root, walk);
}
console.warn = origWarn;

// ---------- 13. wyszukiwanie numerów z przepisów (src/lib/gcu.js) ----------
let gcuEntries = 0;
{
  const gcu = await import(pathToFileURL(join(ROOT, 'src/lib/gcu.js')).href);
  const codesOf = (text, field = 'przepisy') => gcu.extractCodes(text, field).map((c) => `${c.code}:${c.src}`);
  const expect = (cond, msg) => { if (!cond) err(`[gcu] ${msg}`); };
  // rozpoznawanie numerów i ich źródła
  expect(!codesOf('GCU (wydanie 1.01.2022), ważne do 05.2031, wymiar 1.463').length, 'daty i liczby nie mogą być kodami');
  expect(codesOf('GCU Zał. 9 usterki 6.1.6.1–6.1.6.6').includes('6.1.6.3:gcu9'), 'zakres 6.1.6.1–6.1.6.6 powinien zawierać 6.1.6.3');
  const mix = codesOf('GCU Zał. 9 usterki 4.1.2, 6.7.1; GCU Zał. 10 pkt 4.2–4.3.');
  expect(['4.1.2:gcu9', '6.7.1:gcu9', '4.2:gcu10', '4.3:gcu10'].every((x) => mix.includes(x)), `źródła w „GCU Zał. 9 … ; GCU Zał. 10 …”: ${mix.join(', ')}`);
  expect(codesOf('TSI WAG pkt 4.2.3; EN 13715 pkt 4.2.1').join() === '4.2.3:tsi,4.2.1:en', 'punkty TSI i normy EN rozpoznane po kontekście');
  expect(codesOf('gorąca maźnica (1.8.3)', 'typowe_uszkodzenia').join() === '1.8.3:gcu9', 'kod w nawiasie w typowych uszkodzeniach to kod usterki GCU');
  // zapytania
  expect(gcu.parseCodeQuery('GCU 1.8')?.code === '1.8' && gcu.parseCodeQuery('6.1.1.5')?.code === '6.1.1.5', 'zapytania „GCU 1.8” i „6.1.1.5”');
  expect(!gcu.parseCodeQuery('maznica') && !gcu.parseCodeQuery('4'), 'zwykły tekst i sama liczba to nie kod');
  expect(gcu.matches('1.8.3', '1.8') && !gcu.matches('1.80', '1.8'), 'prefiks 1.8 łapie 1.8.3, ale nie 1.80');
  // indeks z prawdziwych danych
  const index = await gcu.buildIndex(wagons, loadWagonData, walk);
  gcuEntries = index.length;
  const tsiTest = [{ codes: gcu.extractCodes('Wymagania TSI WAG pkt 4.2.3.5, 4.2.1', 'przepisy') }];
  for (const [name, idx] of [['dane', index], ['zdanie testowe TSI', tsiTest]]) {
    const bad = gcu.searchCodes(idx, '4.2').filter((e) => e.hits.some((h) => h.src !== 'gcu9'));
    expect(!bad.length, `„4.2” w trybie domyślnym zwraca punkty spoza GCU Zał. 9 (${name})`);
  }
  expect(gcu.searchCodes(tsiTest, '4.2', { all: true }).length === 1, '„4.2” z „Wszystkie numeracje” powinno znaleźć punkt TSI');
  for (const q of ['1.8.3', '6.1.1.5']) expect(gcu.searchCodes(index, q).length > 0, `brak części z kodem usterki ${q} w danych`);
}

// ---------- 11. oznakowanie ----------
function checkMarkings(w, root, walkFn) {
  const all = [...walkFn(root)];
  // wszystkie znaki z numerem (znak_evn) pokazują ten sam numer – z najbliższego param.dane.evn w górę drzewa
  const evns = new Map();
  for (const n of all.filter((x) => x.typ === 'znak_evn')) {
    let evn = null;
    for (let a = n; a; a = a.parent) if (a.param?.dane?.evn != null) { evn = String(a.param.dane.evn); break; }
    if (evn == null) err(`[${w.id}] ${n.path}: znak EVN bez numeru (param.dane.evn w grupie oznakowanie)`);
    else evns.set(evn, [...(evns.get(evn) ?? []), n.id]);
  }
  if (evns.size > 1) err(`[${w.id}] znaki EVN z różnymi numerami: ${[...evns].map(([e, ids]) => `${e} (${ids.join(', ')})`).join('; ')}`);
  for (const n of all) {
    // nośnik znaku: ścieżka części względem wagonu
    const nos = n.param?.nosnik;
    if (nos && !all.some((x) => x.path === `${root.path}/${nos}`)) err(`[${w.id}] ${n.path}: nośnik "${nos}" nie istnieje w drzewie`);
    const d = n.typ === 'oznakowanie' ? n.param?.dane : null;
    if (!d) continue;
    const where = `[${w.id}] ${n.path}.param.dane`;
    if (!isValidEVN(d.evn)) err(`${where}: numer EVN "${d.evn}" – wymagane 12 cyfr z poprawną cyfrą kontrolną`);
    if (!VKM_FIKCYJNE.includes(d.vkm)) err(`${where}: VKM "${d.vkm}" – na modelach tylko fikcyjne oznaczenie posiadacza (${VKM_FIKCYJNE.join(', ')})`);
    if (w.tara_kg != null && d.tara_kg != null && w.tara_kg !== d.tara_kg) err(`${where}: tara ${d.tara_kg} kg ≠ wagons.json ${w.tara_kg} kg`);
    if (w.dlugosc_mm != null && d.dlugosc_m != null && Math.round(d.dlugosc_m * 1000) !== w.dlugosc_mm) err(`${where}: długość ${d.dlugosc_m} m ≠ wagons.json ${w.dlugosc_mm} mm`);
    if (d.tabela && !['karta', 'obliczeniowa'].includes(d.tabela.zrodlo)) err(`${where}.tabela: pole zrodlo musi być "karta" albo "obliczeniowa"`);
  }
  // znak hamulca ręcznego zgodny z wariantem hamulca (z ziemi – czerwona ramka)
  const hb = all.find((n) => n.typ === 'hamulec_reczny' || n.typ === 'hamulec_reczny_z_ziemi');
  const signs = all.filter((n) => n.typ === 'znak_hamulec_reczny');
  if (hb?.typ === 'hamulec_reczny_z_ziemi') {
    if (!signs.length) err(`[${w.id}] hamulec ręczny obsługiwany z ziemi bez znaku hamulca ręcznego w oznakowaniu`);
    for (const n of signs) if (!n.param?.z_ziemi) err(`[${w.id}] ${n.path}: hamulec obsługiwany z ziemi – znak musi mieć "z_ziemi": true`);
  } else if (hb) {
    for (const n of signs) if (n.param?.z_ziemi) err(`[${w.id}] ${n.path}: "z_ziemi": true, a hamulec ręczny jest na ścianie czołowej (typ hamulec_reczny)`);
  }
}

// ---------- 15. lista części poziomu (src/lib/partsList.js) ----------
{
  const pl = await import(pathToFileURL(join(ROOT, 'src/lib/partsList.js')).href);
  const expect = (cond, msg) => { if (!cond) err(`[lista części] ${msg}`); };
  const w = wagons.find((x) => x.id === 'eaos');
  if (w) {
    const root = await loadWagonData(w.plik);
    const byPath = new Map([...walk(root)].map((n) => [n.path, n]));
    const zestaw = byPath.get('eaos/wozek_1/zestaw_1');
    const lz = zestaw ? pl.partsList(zestaw) : [];
    const kola = lz.find((g) => g.typ === 'kolo');
    expect(kola?.szt === 2 && kola.ids.join() === 'kolo_1,kolo_2', 'zestaw kołowy: 2 koła powinny być jedną pozycją z liczbą sztuk 2');
    expect(lz.length === 3, `zestaw kołowy: oczekiwane 3 pozycje (oś, koło, maźnica), jest ${lz.length}`);
    const lw = pl.partsList(byPath.get('eaos/wozek_1'));
    expect(lw.find((g) => g.typ === 'usprezynowanie')?.szt === 4, 'wózek Y25: 4 usprężynowania jako jedna pozycja');
    // numery 1..n bez luk i każde dziecko dokładnie raz – we wszystkich zespołach wagonu
    for (const n of walk(root)) {
      if (!n.children.length) continue;
      const l = pl.partsList(n);
      expect(l.every((g, i) => g.nr === i + 1), `${n.path}: numery pozycji z lukami`);
      expect(l.reduce((s, g) => s + g.szt, 0) === n.children.length, `${n.path}: suma sztuk różna od liczby części`);
    }
    // kody: tylko Zał. 9 (zdanie z Zał. 10 i TSI nie może dać kodu)
    const fake = { opis: { przepisy: 'GCU Zał. 10 pkt 4.2; TSI WAG pkt 4.2.3', typowe_uszkodzenia: ['gorąca maźnica (1.8.3)', 'pęknięcie (1.10.1)', 'luz (1.8.10)'] } };
    expect(pl.gcuCodes(fake).join() === '1.8.3,1.8.10,1.10.1', `kody GCU: oczekiwane 1.8.3,1.8.10,1.10.1, jest ${pl.gcuCodes(fake).join()}`);
    const maz = byPath.get('eaos/wozek_1/zestaw_1/maznica_1');
    expect(maz && pl.gcuCodes(maz).length > 0, 'maźnica: brak kodów usterek GCU Zał. 9 w kolumnie kodów');
  }
}

// ---------- wynik ----------
// ---------- 14. pokazy ----------
{
  const MARKI = /knorr|faiveley|wabtec|hiab|palfinger|fassi|\bhmf\b|scania|volvo|mercedes|\bdaf\b|iveco|\bman\b/i;
  const STATUS = ['do weryfikacji', 'zweryfikowane'];
  for (const w of wagons) {
    for (const id of w.pokazy ?? []) {
      const key = `pokazy/${id}.json`;
      const p = data.get(key);
      if (!p) { err(`[pokaz] ${w.id}: brak pliku data/${key}`); continue; }
      if (p.id !== id) err(`[pokaz] data/${key}: pole id "${p.id}" inne niż nazwa pliku`);
      if (p.wagon !== w.id) err(`[pokaz] data/${key}: pole wagon "${p.wagon}" inne niż wagon "${w.id}"`);
      if (!p.tytul) err(`[pokaz] data/${key}: brak tytułu`);
      if (!STATUS.includes(p.status)) err(`[pokaz] data/${key}: status musi być jednym z: ${STATUS.join(', ')}`);
      const modPath = join(ROOT, p.modul ?? '');
      if (!p.modul || !existsSync(modPath)) { err(`[pokaz] data/${key}: brak modułu scenariusza ${p.modul}`); continue; }
      const ids = new Set();
      for (const k of p.kroki ?? []) {
        if (!k.id || !k.tytul || !k.opis) err(`[pokaz] data/${key}: krok ${k.id ?? '?'} bez id, tytułu lub opisu`);
        if (ids.has(k.id)) err(`[pokaz] data/${key}: powtórzony krok ${k.id}`);
        ids.add(k.id);
      }
      const txt = JSON.stringify(p.kroki ?? []) + p.tytul;
      const m = txt.match(MARKI);
      if (m) err(`[pokaz] data/${key}: nazwa firmy lub marki w tekście („${m[0]}”) – pokaz ma być bez marek`);
      // kroki scenariusza (lista STEP_IDS w module) muszą mieć podpisy
      const src = readFileSync(modPath, 'utf8');
      const list = src.match(/export const STEP_IDS = \[([^\]]*)\]/)?.[1];
      if (!list) { err(`[pokaz] ${p.modul}: brak listy STEP_IDS`); continue; }
      for (const sid of list.match(/'([^']+)'/g)?.map((s) => s.slice(1, -1)) ?? []) {
        if (!ids.has(sid)) err(`[pokaz] ${p.modul}: krok "${sid}" nie ma podpisu w data/${key}`);
      }
    }
  }
}

if (errors.length) {
  console.error(`Znaleziono błędy (${errors.length}):`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(`OK: ${data.size} plików JSON, ${wagons.length} wagonów, ${builderChecked} części sprawdzonych z builderami, ${gcuEntries} opisów z numerami przepisów.`);
