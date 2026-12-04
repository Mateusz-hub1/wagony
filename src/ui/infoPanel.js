// Panel opisu części (prawa kolumna) w formie karty technicznej:
// nagłówek (nazwa, ID, status), sekcje zwijane, wymiary graniczne i przepisy w tabelkach.
// Puste pola (brak w JSON, pusty tekst, pusta lista) są pomijane razem z nagłówkiem.
// Pole "do_sprawdzenia" (notatki do weryfikacji) celowo nie jest wyświetlane.
//
// Bezpieczeństwo: każdy tekst z JSON przechodzi przez esc() – także w tech(), która dzieli tekst
// na kawałki i escapuje każdy z nich osobno, zanim owinie kody i liczby w znaczniki.
import { displayName } from '../engine/dataLoader.js';
import { esc } from './tree.js';
import { iconHTML } from './icons.js';
import { partsList, positionOf, shortCodes } from '../lib/partsList.js';

// Sekcje karty: klucz pola, nagłówek, sposób wyświetlania
const FIELDS = [
  ['funkcja', 'Funkcja', 'text'],
  ['budowa', 'Budowa', 'text'],
  ['typowe_uszkodzenia', 'Typowe uszkodzenia', 'items'],
  ['wymiary_graniczne', 'Wymiary graniczne i zużycia', 'limits'],
  ['przepisy', 'Przepisy i normy', 'rules'],
];

// Zwinięte sekcje zapamiętane w przeglądarce (np. ktoś nie chce widzieć źródeł)
const KEY = 'atlas.closedSections';
let closed = new Set();
try { closed = new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { /* domyślnie wszystkie otwarte */ }
function saveClosed() {
  try { localStorage.setItem(KEY, JSON.stringify([...closed])); } catch { /* bez zapamiętania */ }
}

// onCopyLink – funkcja przycisku „Kopiuj link” (ustawiana w main.js)
// onDecode – przycisk „Rozpisz ten numer” w karcie znaku z numerem wagonu (otwiera dekoder)
// onPrint – przycisk „Drukuj kartę” (karta A4 do druku / PDF, src/ui/printCard.js)
export function renderInfo(el, node, nav, { onCopyLink, onDecode, onPrint } = {}) {
  if (!node) { el.innerHTML = ''; return; }
  const o = node.opis;
  // Plakietka statusu tylko przy „zweryfikowane”; przy każdym innym statusie nic się nie wyświetla.
  const status = o.status === 'zweryfikowane' ? '<span class="status ok">zweryfikowane</span>' : '';
  // numer pozycji części na liście jej zespołu (ten sam co numer w widoku 3D)
  const pos = node.parent ? positionOf(partsList(node.parent), node) : null;

  let html = `<div class="sheet-head">
    <h2>${esc(displayName(node))}</h2>
    ${o.nazwa_en ? `<div class="en">${esc(o.nazwa_en)}</div>` : ''}
    <div class="sheet-meta">
      ${pos ? `<span class="pos" data-tip="Numer pozycji na rysunku zespołu (przycisk „Numery”)">poz. ${pos}</span>` : ''}<span class="id" title="ID części: ${esc(node.path)}">${esc(node.id)}</span>${status}
      <span class="spacer"></span>
      <button class="btn sm" data-act="copylink" data-tip="Kopiuj link do tej części">${iconHTML('link')}Kopiuj link</button>
      ${onPrint ? `<button class="btn sm" data-act="print" data-tip="Karta części na kartce A4 (druk albo „Zapisz jako PDF”)">${iconHTML('print')}Drukuj kartę</button>` : ''}
    </div>
    ${node.typ === 'znak_evn' && onDecode ? `<div class="sheet-actions"><button class="btn sm" data-act="decode" data-tip="Otwórz dekoder z numerem tego wagonu">${iconHTML('hash')}Rozpisz ten numer</button></div>` : ''}
    ${node.parent ? `<div class="path">${esc(pathNames(node))}</div>` : ''}
  </div>`;

  // lista części zespołu (jak w katalogu): nr · nazwa · ID · szt. · kody GCU – zaraz pod nagłówkiem
  const parts = node.children.length ? partsList(node) : null;
  if (parts) html += section('sklad', 'Lista części', partsTable(parts, { interactive: true }), parts.length);

  for (const [key, label, kind] of FIELDS) {
    if (isEmpty(o[key])) continue;
    const v = o[key];
    let body, count = '';
    if (kind === 'limits') { const rows = splitItems(v); body = limitsTable(rows); count = rows.length; }
    else if (kind === 'rules') { const rows = splitItems(v, true); body = rulesTable(rows); count = rows.length; }
    else if (kind === 'items') { const rows = splitItems(v, true); body = rows.length > 1 ? `<ul>${rows.map((r) => `<li>${tech(r)}</li>`).join('')}</ul>` : text(v); count = rows.length > 1 ? rows.length : ''; }
    else body = text(v);
    html += section(key, label, body, count);
  }


  if (node.zdejmowalny) {
    html += section('uwaga', 'Uwaga', node.object?.userData.opens
      ? '<p>Tę część można otworzyć przyciskiem „Otwórz” (X).</p>'
      : '<p>Tę część można zdjąć przyciskiem „Zdejmij” (X).</p>');
  }
  if (!isEmpty(o.zdjecia)) html += section('zdjecia', 'Zdjęcia', list(o.zdjecia));
  if (!isEmpty(o.zrodla)) html += section('zrodla', 'Źródła', `<div class="src-list">${list(o.zrodla)}</div>`, o.zrodla.length);

  el.innerHTML = html;
  el._parts = parts; // do podświetlania wierszy przy najechaniu w 3D (markPartRows)
  el.querySelectorAll('tr.link').forEach((tr) => {
    const g = parts[+tr.dataset.nr - 1];
    tr.addEventListener('click', () => nav.select(g.nodes[0]));
    tr.addEventListener('dblclick', () => nav.enter(g.nodes[0]));
    tr.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') nav.hoverGroup(g.nodes); });
    tr.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') nav.hoverGroup(null); });
  });
  markPartRows(el, nav);
  el.querySelectorAll('details.sec').forEach((d) => {
    d.addEventListener('toggle', () => {
      if (d.open) closed.delete(d.dataset.k); else closed.add(d.dataset.k);
      saveClosed();
    });
  });
  el.querySelector('[data-act="copylink"]')?.addEventListener('click', () => onCopyLink?.(node));
  el.querySelector('[data-act="decode"]')?.addEventListener('click', () => onDecode?.(node));
  el.querySelector('[data-act="print"]')?.addEventListener('click', () => onPrint?.(node));
}

// Tabela listy części (panel opisu i karta do druku – te same kolumny i numery)
// interactive – wiersze klikalne (panel); na wydruku zwykła tabela z pełną listą ID (print)
export function partsTable(list, { interactive = false, print = false } = {}) {
  const rows = list.map((g) => {
    const name = g.szt === 1 ? displayName(g.nodes[0]) : g.nazwa;
    const ids = print ? esc(g.ids.join(', ')) : g.ids.length > 1 ? `${esc(g.ids[0])}<span class="more" title="${esc(g.ids.join(', '))}">…</span>` : esc(g.ids[0]);
    const k = shortCodes(g.kody, 4);
    const codes = g.kody.length
      ? `${k.text.split(', ').map((c) => `<span class="tag">${esc(c)}</span>`).join(' ')}${k.more ? ` <span class="more" title="${esc(g.kody.join(', '))}">+${k.more}</span>` : ''}`
      : '<span class="none">–</span>';
    return `<tr${interactive ? ' class="link"' : ''} data-nr="${g.nr}">
      <td class="nr"><span class="nrb">${g.nr}</span></td>
      <td class="nm">${esc(name)}</td>
      <td class="idc"${g.ids.length > 1 && !print ? ` title="${esc(g.ids.join(', '))}"` : ''}>${ids}</td>
      <td class="qty">${g.szt}</td>
      <td class="gcu"${g.kody.length ? ` title="${esc(g.kody.join(', '))}"` : ''}>${codes}</td></tr>`;
  }).join('');
  return `<table class="tbl parts"><colgroup><col class="c-nr"><col class="c-nm"><col class="c-id"><col class="c-qty"><col class="c-gcu"></colgroup><thead><tr><th class="nr">Nr</th><th>Nazwa</th><th class="idc">ID</th><th class="qty">Szt.</th><th class="gcu" title="Kody usterek GCU Zał. 9 z opisu części">Kody GCU</th></tr></thead><tbody>${rows}</tbody></table>`;
}

// Podświetlenie wierszy listy części według części pod kursorem / zaznaczonej w 3D (bez przebudowy panelu)
export function markPartRows(el, nav) {
  const list = el._parts;
  if (!list) return;
  const hot = new Set(nav.hoverNodes ?? (nav.hovered ? [nav.hovered] : []));
  el.querySelectorAll('tr[data-nr]').forEach((tr) => {
    const g = list[+tr.dataset.nr - 1];
    if (!g) return;
    tr.classList.toggle('hot', g.nodes.some((n) => hot.has(n)));
  });
}

// Treść karty do druku: te same sekcje co w panelu, ale zawsze rozwinięte (<section> zamiast <details>)
// i źródła bez klikalnych linków. Zwraca listę { key, label, html } – pustych pól nie ma.
export function printSections(node) {
  const o = node.opis;
  const out = [];
  for (const [key, label, kind] of FIELDS) {
    if (isEmpty(o[key])) continue;
    const v = o[key];
    let html;
    if (kind === 'limits') html = limitsTable(splitItems(v));
    else if (kind === 'rules') html = rulesTable(splitItems(v, true));
    else if (kind === 'items') { const rows = splitItems(v, true); html = rows.length > 1 ? `<ul>${rows.map((r) => `<li>${tech(r)}</li>`).join('')}</ul>` : text(v); }
    else html = text(v);
    out.push({ key, label, html });
  }
  if (!isEmpty(o.zrodla)) {
    const items = o.zrodla.filter((x) => String(x ?? '').trim()).map((x) => `<li>${esc(x)}</li>`).join('');
    out.push({ key: 'zrodla', label: 'Źródła', html: `<ul class="src-list">${items}</ul>` });
  }
  return out;
}

export { pathNames };

function section(key, label, body, count = '') {
  return `<details class="sec" data-k="${key}"${closed.has(key) ? '' : ' open'}>
    <summary>${iconHTML('chevron')}${label}${count !== '' ? `<span class="count">${count}</span>` : ''}</summary>
    <div class="sec-body">${body}</div></details>`;
}

// Ścieżka polskimi nazwami: „Eaos › wózek Y25 – nr 1 › zestaw kołowy – nr 1”
function pathNames(node) {
  const names = [];
  for (let n = node; n; n = n.parent) names.unshift(displayName(n));
  return names.join(' › ');
}

// Czy pole jest puste (brak, pusty tekst albo pusta lista)
function isEmpty(v) {
  if (Array.isArray(v)) return v.every((x) => !String(x ?? '').trim());
  return !String(v ?? '').trim();
}

function text(v) {
  if (Array.isArray(v)) return `<ul>${v.filter((x) => String(x ?? '').trim()).map((x) => `<li>${tech(x)}</li>`).join('')}</ul>`;
  return `<p>${tech(String(v).trim())}</p>`;
}

function list(arr) {
  arr = arr.filter((x) => String(x ?? '').trim());
  return '<ul>' + arr.map((x) => `<li>${linkify(x)}</li>`).join('') + '</ul>';
}

// ---------- Dzielenie tekstu na pozycje (do tabelek i list) ----------
// Skróty, po których kropka NIE kończy zdania
const ABBR = /(?:^|[\s(])(?:min|maks|max|ok|np|pkt|Zał|zał|nr|zob|tzn|tj|m\.in|wg|r|poz|ust|str|tab|rys|godz|wym|śr|dł|szer|wys|gr|tys|itd|itp|al|ang|art|kl)\.$/;

// Tekst (albo lista) → lista pozycji. Podział po średnikach (gdy semicolons) i po końcach zdań.
function splitItems(v, semicolons = false) {
  const parts = Array.isArray(v) ? v.map(String) : [String(v)];
  const out = [];
  for (const p of parts) {
    for (const seg of semicolons ? splitOutside(p, ';') : [p]) {
      out.push(...splitSentences(seg));
    }
  }
  return out.map((s) => s.trim().replace(/[;.]$/, '').trim()).filter(Boolean);
}

// Podział po znaku, ale nie wewnątrz nawiasów
function splitOutside(s, ch) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') depth = Math.max(0, depth - 1);
    else if (s[i] === ch && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out;
}

// Podział na zdania: kropka + spacja + wielka litera, poza nawiasami i nie po skrócie
function splitSentences(s) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (c === '.' && depth === 0 && /\s/.test(s[i + 1] ?? '') && /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(s.slice(i + 1).trimStart()[0] ?? '')) {
      if (ABBR.test(s.slice(Math.max(0, i - 8), i + 1))) continue;
      out.push(s.slice(start, i + 1));
      start = i + 1;
    }
  }
  out.push(s.slice(start));
  return out;
}

// Odniesienie do przepisu w nawiasie na końcu pozycji: „… 5 mm (GCU Zał. 10 pkt 1.21)”
const REF_HINT = /GCU|EN\s?\d|UIC|IRS|TSI|VPI|PN|RID|pkt|Zał|kod|\d+\.\d+\.\d+/;
function splitRef(item) {
  const m = item.match(/^(.*\S)\s*\(([^()]*)\)\s*$/s);
  if (m && REF_HINT.test(m[2])) return [m[1], m[2]];
  return [item, ''];
}

// Wymiary graniczne: Wymaganie | Odniesienie
function limitsTable(rows) {
  const split = rows.map(splitRef);
  const anyRef = split.some(([, r]) => r);
  const body = split.map(([req, ref]) => `<tr><td>${tech(req)}</td>${anyRef ? `<td class="ref">${ref ? tech(ref) : ''}</td>` : ''}</tr>`).join('');
  return `<table class="tbl"><thead><tr><th>Wymaganie</th>${anyRef ? '<th>Odniesienie</th>' : ''}</tr></thead><tbody>${body}</tbody></table>`;
}

// Przepisy: jeden wiersz na pozycję; nawias na końcu (zakres / wyjaśnienie) w drugiej linii, przygaszony
function rulesTable(rows) {
  const body = rows.map((r) => {
    const m = r.match(/^(.*\S)\s*\(([^()]*)\)\s*$/s);
    const [doc, note] = m ? [m[1], m[2]] : [r, ''];
    return `<tr><td>${tech(doc)}${note ? `<div class="sub">${tech(note)}</div>` : ''}</td></tr>`;
  }).join('');
  return `<table class="tbl"><tbody>${body}</tbody></table>`;
}

// ---------- Kody, normy i wartości ----------
// Kody przepisów i norm (znacznik .tag) oraz liczby z jednostką (.num).
const TAG_RE = [
  String.raw`\b(?:PN-)?EN(?:\s?ISO)?\s?\d{3,5}(?:-\d+)*(?::\d{4})?`,     // EN 12080, EN 12082-1
  String.raw`\bUIC\s?\d{3}(?:-\d+)*`,                                     // UIC 510-1
  String.raw`\bIRS\s?\d{5}`,                                              // IRS 40436
  String.raw`\bTSI\s?WAG\b`,
  // GCU, GCU Zał. 9, GCU 1.8.1.1, GCU Zał. 10 pkt 1.21 – razem jako jeden znacznik
  String.raw`\bGCU(?:\s+Zał\.\s*\d+)?(?:\s+(?:pkt\s+)?\d+(?:\.\d+)+(?:\s?[–-]\s?\d+(?:\.\d+)*)?)?`,
  String.raw`\bZał\.\s*\d+(?:\s+pkt\s+\d+(?:\.\d+)+(?:\s?[–-]\s?\d+(?:\.\d+)*)?)?`, // Zał. 10 pkt 1.21
  String.raw`\bpkt\s+\d+(?:\.\d+)+(?:\s?[–-]\s?\d+(?:\.\d+)*)?`,          // pkt 2.5.2, pkt 1.20–1.21
  String.raw`\b\d+\.\d+\.\d+(?:\.\d+)*(?:\s?[–-]\s?\d+(?:\.\d+)+)?`,       // 1.8.1.1, 1.8.1–1.8.4
].join('|');
const UNIT = String.raw`(?:mm|cm|m|km\/h|kN|kg|t|bar|kPa|MPa|°C|°|m³|m²|%|‰)`;
const NUM_RE = String.raw`(?<![\d,.])(?:[≤≥<>±]\s?|Ø\s?)?(?:\d{1,3}(?:[  ]\d{3})+|\d+)(?:,\d+)?(?:\s?[–-]\s?(?:\d{1,3}(?:[  ]\d{3})+|\d+)(?:,\d+)?)?\s?${UNIT}(?![\p{L}\d])|Ø\s?\d+(?:,\d+)?`;
const TECH = new RegExp(`(${TAG_RE})|(${NUM_RE})`, 'gu');

// Zwykły tekst → HTML: każdy kawałek escapowany osobno, kody i liczby owinięte w znaczniki
export function tech(raw) {
  const s = String(raw ?? '');
  let out = '', last = 0;
  for (const m of s.matchAll(TECH)) {
    out += esc(s.slice(last, m.index));
    out += m[1] ? `<span class="tag">${esc(m[0])}</span>` : `<span class="num">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  out += esc(s.slice(last));
  // nawias wokół samego znacznika jest zbędny: „(GCU 1.8.1.1)” → znacznik bez nawiasów
  return out.replace(/\((<span class="tag">[^<]*<\/span>)\)/g, '$1');
}

// Adresy w źródłach zamieniamy na klikalne linki – tylko http i https.
// Tekst jest najpierw escapowany, a link powstaje tylko z poprawnego adresu http(s).
function linkify(s) {
  return esc(s).replace(/https?:\/\/[^\s<]+/g, (u) => {
    let url;
    try { url = new URL(u.replace(/&amp;/g, '&')); } catch { return u; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return u;
    return `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${u}</a>`;
  });
}
