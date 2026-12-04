// Karta części do druku (A4) – przycisk „Drukuj kartę” w panelu opisu albo Ctrl+P w przeglądarce 3D.
// Treść trafia do ukrytego kontenera #print-card (index.html); wygląd wydruku: css/print.css
// (czarno na białym, bez pasków i przycisków). PDF – „Zapisz jako PDF” w oknie drukowania.
//
// Karta jest tabelą: nagłówek z nazwą części w <thead> i stopka w <tfoot> – przeglądarka powtarza je
// na każdej stronie, gdy treść nie mieści się na jednej (wtedy druga strona, czcionka się nie zmniejsza).
// Tekst z JSON tylko przez esc() / tech() (patrz infoPanel.js).
import { displayName } from '../engine/dataLoader.js';
import { esc } from './tree.js';
import { printSections, pathNames, partsTable } from './infoPanel.js';
import { versionInfo, versionNow } from './about.js';

const box = () => document.getElementById('print-card');
let savedTitle = null;

// Wypełnia kartę (bez czekania – nadaje się też do zdarzenia beforeprint)
// seria – nazwa serii wagonu, link – adres części, image – zrzut 3D (data URL) albo null
// parts – lista części zespołu (src/lib/partsList.js): karta zespołu jak strona katalogu części –
// rysunek z numerami pozycji, pod nim tabela „Lista części”, dalej opis
export function fillPrintCard(node, { seria, link, image, parts = null }) {
  const o = node.opis;
  const v = versionNow();
  const list = parts?.length
    ? `<tr><td><section class="pc-sec pc-parts"><h2>Lista części</h2>${partsTable(parts, { print: true })}</section></td></tr>`
    : '';
  const rows = list + printSections(node).map((s) => `<tr><td><section class="pc-sec pc-${s.key}"><h2>${esc(s.label)}</h2>${s.html}</section></td></tr>`).join('');
  box().innerHTML = `<table class="pc">
    <thead><tr><td><div class="pc-head">
      <div class="pc-kicker">Atlas budowy wagonów towarowych · ${parts?.length ? 'karta zespołu' : 'karta części'} · ${esc(seria)}</div>
      <h1>${esc(displayName(node))}</h1>
      ${o.nazwa_en ? `<div class="pc-en">${esc(o.nazwa_en)}</div>` : ''}
    </div></td></tr></thead>
    <tfoot><tr><td><div class="pc-foot">
      <span>${v ? `Autor: ${esc(v.autor)} · © ${esc(v.lata)} · ${esc(v.wersja)}` : 'Atlas budowy wagonów towarowych'}</span>
      <span class="pc-link">${esc(link)}</span>
    </div></td></tr></tfoot>
    <tbody>
      <tr><td><div class="pc-meta">
        <div><span class="pc-k">ID części</span><span class="pc-id">${esc(node.id)}</span>${o.status === 'zweryfikowane' ? '<span class="pc-status">zweryfikowane</span>' : ''}</div>
        <div><span class="pc-k">Ścieżka</span>${esc(pathNames(node))}</div>
      </div>
      ${image ? `<figure class="pc-img${parts?.length ? ' pc-img-asm' : ''}"><img src="${esc(image)}" alt="Widok 3D: ${esc(displayName(node))}"></figure>` : ''}</td></tr>
      ${rows}
    </tbody>
  </table>`;
  document.body.classList.add('print-card'); // css/print.css drukuje tylko kartę
  if (savedTitle === null) savedTitle = document.title;
  // tytuł strony = proponowana nazwa pliku PDF
  document.title = `Karta – ${displayName(node)} – ${seria}`;
}

// Przycisk „Drukuj kartę”: dane autora, wypełnienie, czekanie na obraz, okno drukowania
export async function printCard(node, opts) {
  try { await versionInfo(); } catch { /* stopka bez autora */ }
  fillPrintCard(node, opts);
  const img = box().querySelector('img');
  if (img) { try { await img.decode(); } catch { /* drukujemy bez czekania */ } }
  window.print();
}

// Po zamknięciu okna drukowania: zwykły wygląd strony i tytuł
window.addEventListener('afterprint', () => {
  document.body.classList.remove('print-card');
  box().innerHTML = '';
  if (savedTitle !== null) { document.title = savedTitle; savedTitle = null; }
});
