// Autorstwo: stopka na ekranie wyboru i okno „O projekcie” (przycisk ⓘ w pasku górnym,
// na telefonie także w menu ☰). Dane z data/wersja.json: autor, data powstania.
// Pole "wersja" (data ostatniego commita) dopisuje tylko publikacja w GitHub Actions
// (.github/workflows/publikacja.yml) – lokalnie go nie ma i strona pokazuje „wersja robocza”.
// Tekst z JSON wstawiany przez textContent (bez HTML).
import { loadJSON } from '../engine/dataLoader.js';

const $ = (s) => document.querySelector(s);
const dialog = $('#about-dialog');
let lastFocus = null;

// "2026-12-02" -> "2.12.2026"; inny zapis zostaje bez zmian
function plDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? `${Number(m[3])}.${m[2]}.${m[1]}` : (iso ?? '');
}

function open() {
  lastFocus = document.activeElement;
  dialog.hidden = false;
  document.body.classList.add('dialog-open'); // skróty klawiszowe przeglądarki 3D wyłączone
  $('#about-close').focus();
}

function close() {
  dialog.hidden = true;
  document.body.classList.remove('dialog-open');
  lastFocus?.focus?.();
}

for (const b of [$('#btn-about'), $('#btn-about-menu')]) b?.addEventListener('click', open);
$('#about-close').addEventListener('click', close);
dialog.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
});
// klik w przyciemnione tło zamyka okno
dialog.addEventListener('pointerdown', (e) => { if (e.target === dialog) close(); });

// Autor i wersja (też do stopki karty do druku): { autor, wersja: "wersja z dnia 3.12.2026" | "wersja robocza", lata }
let info = null;
export async function versionInfo() {
  const w = await loadJSON('./data/wersja.json');
  const y0 = (w.powstanie ?? '').slice(0, 4);
  const y1 = (w.wersja ?? '').slice(0, 4);
  return { autor: w.autor, wersja: w.wersja ? `wersja z dnia ${plDate(w.wersja)}` : 'wersja robocza', lata: y1 && y1 !== y0 ? `${y0}–${y1}` : y0 };
}
// ostatnio wczytane dane (bez czekania – np. do druku skrótem Ctrl+P)
export const versionNow = () => info;

async function fill() {
  let w;
  try {
    w = await loadJSON('./data/wersja.json');
    info = await versionInfo();
  } catch (e) {
    console.error(e);
    return; // zostają teksty zapasowe z index.html
  }
  const wersja = w.wersja ? `z dnia ${plDate(w.wersja)}` : 'wersja robocza';
  // lata praw autorskich: od roku powstania do roku wersji (np. 2026 albo 2026–2027)
  const y0 = (w.powstanie ?? '').slice(0, 4);
  const y1 = (w.wersja ?? '').slice(0, 4);
  const lata = y1 && y1 !== y0 ? `${y0}–${y1}` : y0;

  // stopka ekranu wyboru: „Autor: … · © 2026 · wersja z dnia 2.12.2026”
  $('#select-footer').textContent = `Autor: ${w.autor} · © ${lata} · ${w.wersja ? `wersja ${wersja}` : wersja}`;

  // okno „O projekcie”
  $('#about-autor').textContent = w.autor;
  $('#about-powstanie').textContent = plDate(w.powstanie);
  $('#about-wersja').textContent = w.wersja ? plDate(w.wersja) : 'wersja robocza';
  $('#about-copy').textContent = `© ${lata} ${w.autor}. Wszelkie prawa zastrzeżone.`;
}
fill();
