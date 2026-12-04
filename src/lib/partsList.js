// Lista części jednego poziomu (zespołu) – jak w katalogu części:
// numer pozycji, nazwa, ID, liczba sztuk, kody usterek GCU.
// Czysty JavaScript bez DOM – używają go numery w widoku 3D (src/ui/callouts.js),
// tabela w karcie zespołu (src/ui/infoPanel.js), karta do druku i sprawdzenie danych (tools/check-data.mjs).
//
// Powtarzające się części (np. 2 koła, 4 usprężynowania) to jedna pozycja z liczbą sztuk.
// Klucz grupy: typ części + polska nazwa (bez dopisku „– strona 1”).
// Kolejność pozycji = kolejność dzieci w JSON, więc numer nie zmienia się przy obracaniu widoku
// i jest taki sam w 3D, w tabeli i na wydruku.
import { CODE_FIELDS, extractCodes } from './gcu.js';

// node – zespół (np. zestaw kołowy); visible(child) – czy część liczyć (np. bez ukrytych), domyślnie wszystkie
// Wynik: [{ nr, nodes, typ, nazwa, ids, szt, kody }]
export function partsList(node, { visible = () => true } = {}) {
  const groups = new Map();
  for (const c of node.children) {
    if (!visible(c)) continue;
    const key = `${c.typ}|${c.opis?.nazwa_pl ?? c.id}`;
    let g = groups.get(key);
    if (!g) {
      g = { nr: groups.size + 1, nodes: [], typ: c.typ, nazwa: c.opis?.nazwa_pl ?? c.id, ids: [], szt: 0, kody: gcuCodes(c) };
      groups.set(key, g);
    }
    g.nodes.push(c);
    g.ids.push(c.id);
    g.szt++;
  }
  return [...groups.values()];
}

// Numer pozycji części na liście jej rodzica (albo null, gdy część nie jest na liście)
export function positionOf(list, node) {
  for (const g of list) if (g.nodes.includes(node)) return g.nr;
  return null;
}

// Kody usterek GCU Zał. 9 z opisu części (typowe uszkodzenia, wymiary graniczne, przepisy):
// bez powtórzeń, posortowane jak numery (1.8.3 przed 1.10.1). Inne numeracje (Zał. 10, TSI, EN) pomijamy –
// tak jak domyślny tryb wyszukiwarki.
export function gcuCodes(node) {
  const set = new Set();
  for (const [field] of CODE_FIELDS) {
    const v = node.opis?.[field];
    for (const text of Array.isArray(v) ? v : [v]) {
      if (!String(text ?? '').trim()) continue;
      for (const c of extractCodes(String(text), field)) if (c.src === 'gcu9') set.add(c.code);
    }
  }
  return [...set].sort(compareCodes);
}

// Porównanie numerów „1.8.3” segment po segmencie
export function compareCodes(a, b) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? -1) - (pb[i] ?? -1);
    if (d) return d;
  }
  return 0;
}

// Kody do komórki tabeli: najwyżej max kodów, reszta jako „+n” (pełna lista w podpowiedzi)
export function shortCodes(kody, max = 4) {
  if (kody.length <= max) return { text: kody.join(', '), more: 0 };
  return { text: kody.slice(0, max).join(', '), more: kody.length - max };
}
