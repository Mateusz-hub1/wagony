// Wyszukiwanie części po numerze z przepisów (kod usterki GCU, punkt GCU Zał. 10, TSI, EN...).
// Czysty JavaScript bez DOM – używa go wyszukiwarka (src/ui/search.js) i sprawdzenie danych
// (tools/check-data.mjs).
//
// Ten sam zapis „4.2” może znaczyć różne rzeczy: kod usterki z GCU Zał. 9, punkt Zał. 10 (wymiary
// graniczne), punkt TSI albo normy EN. Źródło numeru rozpoznajemy po kontekście w tekście:
// skaner idzie od lewej i pamięta ostatni znacznik („GCU”, „Zał. 9”, „usterki”, „Zał. 10”, „TSI”, „EN 13749”...).
// Kontekst kończy się na średniku i na końcu zdania (numer bez znacznika – patrz extractCodes); nawias dziedziczy kontekst sprzed nawiasu,
// a po jego zamknięciu wraca kontekst sprzed nawiasu.

// Pola opisu, w których szukamy numerów (klucz → etykieta na liście wyników)
export const CODE_FIELDS = [
  ['typowe_uszkodzenia', 'Typowe uszkodzenia'],
  ['wymiary_graniczne', 'Wymiary graniczne'],
  ['przepisy', 'Przepisy'],
];

// Etykiety źródeł numeracji
export function sourceLabel(src) {
  if (src === 'gcu9') return 'GCU Zał. 9';
  if (src === 'gcu') return 'GCU';
  const m = /^gcu(\d+)$/.exec(src);
  if (m) return `GCU Zał. ${m[1]}`;
  return { tsi: 'TSI', en: 'EN', uic: 'UIC / IRS', inne: 'inna numeracja' }[src] ?? src;
}

// Bez ogonków i małymi literami (jak w wyszukiwarce)
const fold = (s) => [...String(s ?? '')].map((c) => (c === 'ł' || c === 'Ł' ? 'l' : c.normalize('NFD')[0].toLowerCase())).join('');

// ---------- Zapytanie ----------
// Czy wpisany tekst to numer z przepisów? Zwraca { code, src } albo null.
//   „1.8.3”, „1.8”, „GCU 1.8”, „GCU 1”, „Zał. 10 pkt 4.2”, „usterka 6.1.1.5”, „TSI 4.2”
// src – źródło wymuszone w zapytaniu (np. „Zał. 10” → gcu10), inaczej null.
export function parseCodeQuery(q) {
  let s = fold(q).trim().replace(/\s+/g, ' ');
  let src = null, named = false;
  const take = (re) => { const m = re.exec(s); if (m) { s = s.slice(m[0].length); named = true; } return m; };
  take(/^gcu\s*/);
  const zal = take(/^zal\.?\s*(\d+)\s*/);
  if (zal) src = `gcu${zal[1]}`;
  if (!zal && take(/^tsi(\s+(wag|ope))?\s*/)) src = 'tsi';
  if (take(/^(usterk[a-z]*|kod)\s*/) && !src) src = 'gcu9';
  take(/^pkt\.?\s*/);
  const m = /^(\d{1,2}(?:\.\d{1,2})*)\.?$/.exec(s);
  if (!m) return null;
  // samo „4” bez słowa GCU/Zał./pkt to nie kod (ktoś szuka np. części nr 4)
  if (!named && !m[1].includes('.')) return null;
  return { code: m[1], src };
}

// Numer pasuje do zapytania: równy albo zapytanie jest jego prefiksem („1.8” → 1.8.3, ale nie 1.80)
export const matches = (code, q) => code === q || code.startsWith(`${q}.`);

// ---------- Wyciąganie numerów z tekstu ----------
// Elementy rozpoznawane przez skaner (po kolei w tekście):
const TOKEN = new RegExp([
  String.raw`(?<num>(?<![\d.,])\d{1,3}(?:\.\d{1,4})+(?:\s?[–-]\s?\d{1,3}(?:\.\d{1,4})*)?(?!\d|\.\d|,\d))`, // 6.1.6.1–6.1.6.6
  String.raw`(?<zal>\bZał\.\s*(?<zn>\d+))`,
  String.raw`(?<gcu>\bGCU\b)`,
  String.raw`(?<ust>\b[Uu]sterk[a-ząęóźżćńś]*|\bAneks\b)`,
  String.raw`(?<tsi>\bTSI\b)`,
  String.raw`(?<en>\b(?:PN-)?EN(?:\s?ISO)?\s?\d{3,5})`,
  String.raw`(?<uic>\b(?:UIC|IRS)\s?\d{3,5})`,
  String.raw`(?<pkt>\bpkt\b\.?)`,
  String.raw`(?<other>\b(?:VPI|RID|ECM|DIN|ISO)\b)`,
  String.raw`(?<open>\()`, String.raw`(?<close>\))`, String.raw`(?<semi>;)`,
  String.raw`(?<end>\.\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ]))`,
].join('|'), 'gu');

// Pojedynczy numer: segmenty 1–2 cyfry, bez zera wiodącego (odrzuca daty 1.01.2022, 05.2031 i liczby 1.463)
const isCode = (s) => s.split('.').every((p) => /^[1-9]\d?$|^0$/.test(p)) && !/^0\./.test(s);

// Zakres „6.1.6.1–6.1.6.6” albo „6.1–6.14” (skrócony „4.7.1–3” też) → lista numerów
function expand(a, b) {
  if (!isCode(a)) return [];
  if (!b) return [a];
  const pa = a.split('.');
  let pb = b.split('.');
  if (pb.length < pa.length) pb = [...pa.slice(0, pa.length - pb.length), ...pb];
  if (pb.length !== pa.length || !isCode(pb.join('.'))) return [a];
  if (pa.slice(0, -1).join('.') !== pb.slice(0, -1).join('.')) return [a, pb.join('.')]; // różne gałęzie – tylko końce
  const lo = +pa.at(-1), hi = +pb.at(-1);
  if (hi < lo || hi - lo > 30) return [a, pb.join('.')];
  const base = pa.slice(0, -1);
  const out = [];
  for (let i = lo; i <= hi; i++) out.push([...base, i].join('.'));
  return out;
}

// Tekst → [{ code, src, start, end }] (start/end – położenie zapisu w tekście, do podświetlenia)
// field – pole opisu. Numer bez znacznika w zdaniu:
//   po słowie „pkt” → ostatni załącznik GCU z punktami w tym tekście (zwykle Zał. 10),
//   inaczej w „typowe_uszkodzenia” → kod usterki (Zał. 9), w pozostałych polach → ostatnie źródło GCU w tekście,
//   a gdy w tekście nie było żadnego GCU → „inna numeracja”.
export function extractCodes(text, field) {
  const s = String(text ?? '');
  const out = [];
  let ctx = null;          // źródło w bieżącym zdaniu: null, 'gcu' (samo GCU), 'gcu9', 'gcu10', 'tsi', 'en', 'uic', 'inne'
  const stack = [];        // kontekst sprzed nawiasu
  let lastGcu = null;      // ostatnie źródło GCU w całym tekście (przechodzi przez średniki i zdania)
  let lastPkt = null;      // ostatni załącznik GCU numerowany punktami („Zał. 10 pkt …”)
  let pkt = false;         // poprzedni element to „pkt”
  const foreign = (c) => c === 'tsi' || c === 'en' || c === 'uic' || c === 'inne';
  for (const m of s.matchAll(TOKEN)) {
    const g = m.groups;
    if (g.num) {
      const [a, b] = g.num.split(/\s?[–-]\s?/);
      const codes = expand(a, b);
      let src = ctx === 'gcu' ? (pkt ? lastPkt ?? 'gcu9' : 'gcu9') : ctx; // „GCU 1.8.3” – kod usterki
      if (src === null) {
        if (pkt) src = lastPkt ?? (field === 'typowe_uszkodzenia' ? 'gcu9' : 'inne');
        else if (field === 'typowe_uszkodzenia') src = 'gcu9';
        else src = lastGcu ?? 'inne';
      }
      if (/^gcu\d/.test(src)) { lastGcu = src; if (pkt && src !== 'gcu9') lastPkt = src; }
      for (const code of codes) out.push({ code, src, start: m.index, end: m.index + g.num.length });
      continue; // „pkt 4.2, 4.3” – „pkt” obowiązuje też dla kolejnych numerów po przecinku
    }
    pkt = false;
    if (g.pkt) pkt = true;
    else if (g.zal) { if (!foreign(ctx)) { ctx = `gcu${g.zn}`; lastGcu = ctx; if (g.zn !== '9') lastPkt = ctx; } }
    else if (g.gcu) ctx = 'gcu';
    else if (g.ust) { if (!foreign(ctx)) ctx = 'gcu9'; } // „usterki 4.1.2”, „Aneks 1”
    else if (g.tsi) ctx = 'tsi';
    else if (g.en) ctx = 'en';
    else if (g.uic) ctx = 'uic';
    else if (g.other) ctx = 'inne';
    else if (g.open) stack.push(ctx);
    else if (g.close) ctx = stack.length ? stack.pop() : null;
    else if (g.semi || g.end) ctx = stack.length ? stack.at(-1) : null;
  }
  return out;
}

// ---------- Indeks wszystkich wagonów ----------
// wagons – lista z data/wagons.json; loadWagonData, walk – z src/engine/dataLoader.js
// Wynik: lista wpisów { wagon: {id, seria}, node, path, field, label, text, codes: [...] }
export async function buildIndex(wagons, loadWagonData, walk) {
  const index = [];
  for (const w of wagons) {
    if (!w.aktywny) continue;
    const root = await loadWagonData(w.plik);
    // to samo miejsce opisu powtarza się w wagonie (np. 8 maźnic) – jeden wpis z licznikiem
    const seen = new Map();
    for (const node of walk(root)) {
      for (const [field, label] of CODE_FIELDS) {
        const v = node.opis?.[field];
        const parts = (Array.isArray(v) ? v : [v]).map((x) => String(x ?? '')).filter((x) => x.trim());
        for (const text of parts) {
          const codes = extractCodes(text, field);
          if (!codes.length) continue;
          const key = `${node.source}|${node.typ}|${node.dopisek ? '' : node.id}|${field}|${text}`;
          const prev = seen.get(key);
          if (prev) { prev.count++; continue; }
          const e = {
            wagon: { id: w.id, seria: w.seria },
            node, path: node.path.split('/').slice(1).join('/'),
            field, label, text, codes, count: 1,
          };
          seen.set(key, e);
          index.push(e);
        }
      }
    }
  }
  return index;
}

// Wyszukanie: wpisy z trafieniami (hits – pasujące numery w tekście)
// all = false: tylko kody usterek GCU Zał. 9; all = true: wszystkie numeracje.
// Źródło wpisane w zapytaniu (np. „Zał. 10 pkt 4.2”) ma pierwszeństwo przed przełącznikiem.
export function searchCodes(index, query, { all = false } = {}) {
  const q = typeof query === 'string' ? parseCodeQuery(query) : query;
  if (!q) return [];
  const ok = (src) => (q.src ? src === q.src : all || src === 'gcu9');
  const out = [];
  for (const e of index) {
    const hits = e.codes.filter((c) => matches(c.code, q.code) && ok(c.src));
    if (hits.length) out.push({ ...e, hits });
  }
  return out;
}

// Fragment tekstu wokół pierwszego trafienia: { before, hit, after } (do podświetlenia)
export function snippet(text, hit, radius = 70) {
  let a = Math.max(0, hit.start - radius);
  let b = Math.min(text.length, hit.end + radius);
  if (a > 0) { const sp = text.indexOf(' ', a); if (sp > 0 && sp < hit.start) a = sp + 1; }
  if (b < text.length) { const sp = text.lastIndexOf(' ', b); if (sp > hit.end) b = sp; }
  return {
    before: (a > 0 ? '… ' : '') + text.slice(a, hit.start),
    hit: text.slice(hit.start, hit.end),
    after: text.slice(hit.end, b) + (b < text.length ? ' …' : ''),
  };
}
