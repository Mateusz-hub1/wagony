// Wyszukiwarka części w pasku górnym: podpowiedzi po nazwie polskiej, angielskiej i ID części.
// Porównanie bez polskich znaków i wielkości liter („maznica” znajdzie „maźnica”).
// Skrót F otwiera pole (komputer), na telefonie lupa w pasku górnym.
import { displayName, walk } from '../engine/dataLoader.js';
import { esc } from './tree.js';
import { isNarrow } from '../engine/device.js';

const MAX = 12; // tyle podpowiedzi pokazujemy

// Znak po znaku: bez ogonków i małymi literami (długość tekstu się nie zmienia – ważne dla podświetlenia)
const fold = (s) => [...String(s ?? '')].map((c) => (c === 'ł' || c === 'Ł' ? 'l' : c.normalize('NFD')[0].toLowerCase())).join('');

export class Search {
  // onPick(node) – wybór części z listy
  constructor({ box, input, results, openBtn, closeBtn, onPick }) {
    this.box = box;
    this.input = input;
    this.results = results;
    this.onPick = onPick;
    this.items = [];     // indeks części otwartego wagonu
    this.shown = [];     // części na liście podpowiedzi
    this.active = 0;     // podświetlona pozycja (strzałki)

    input.addEventListener('input', () => this.update());
    input.addEventListener('focus', () => { if (input.value.trim()) this.update(); });
    input.addEventListener('keydown', (e) => this.onKey(e));
    // klik poza wyszukiwarką zamyka listę
    document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) this.closeList(); });
    // telefon: lupa otwiera pole na cały pasek, krzyżyk zamyka
    openBtn.addEventListener('click', () => this.open());
    closeBtn.addEventListener('click', () => this.close());
    // F = szukaj (gdy nie piszemy w innym polu i wyszukiwarka jest dostępna)
    window.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'f' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('input, textarea, select') || box.hidden) return;
      e.preventDefault();
      this.open();
    });
  }

  // Nowy wagon: budujemy indeks wszystkich części
  setRoot(root) {
    this.items = [...walk(root)].map((node) => {
      const pl = displayName(node);
      return {
        node, pl,
        en: node.opis.nazwa_en ?? '',
        id: node.id,
        ok: node.opis.status === 'zweryfikowane', // plakietka tylko dla zweryfikowanych
        path: node.path.split('/').slice(1).join('/') || node.id, // bez nazwy wagonu na początku
        fpl: fold(pl), fen: fold(node.opis.nazwa_en), fid: fold(node.path),
        depth: node.path.split('/').length,
      };
    });
    this.input.value = '';
    this.closeList();
  }

  open() {
    if (isNarrow()) document.body.classList.add('search-open');
    this.input.focus();
    this.input.select();
  }

  close() {
    document.body.classList.remove('search-open');
    this.closeList();
    this.input.blur();
  }

  closeList() { this.results.hidden = true; }

  // Wyszukanie i lista podpowiedzi
  update() {
    const q = fold(this.input.value.trim());
    if (!q) { this.closeList(); return; }
    const words = q.split(/\s+/);
    const scored = [];
    for (const it of this.items) {
      const hay = `${it.fpl} ${it.fen} ${it.fid}`;
      if (!words.every((w) => hay.includes(w))) continue;
      // ranking: początek nazwy PL > początek słowa w nazwie PL > gdziekolwiek w PL > nazwa EN > ID
      const w = words[0];
      let s = 6;
      if (it.fpl.startsWith(w)) s = 0;
      else if (new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(it.fpl)) s = 1;
      else if (it.fpl.includes(w)) s = 2;
      else if (it.fen.startsWith(w)) s = 3;
      else if (it.fen.includes(w)) s = 4;
      else if (it.fid.includes(w)) s = 5;
      scored.push([s, it.depth, it]);
    }
    scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    this.shown = scored.slice(0, MAX).map((x) => x[2]);
    this.active = 0;
    this.render(words, scored.length);
  }

  render(words, total) {
    const r = this.results;
    if (!this.shown.length) {
      r.innerHTML = '<li class="empty">Brak części o tej nazwie</li>';
    } else {
      r.innerHTML = this.shown.map((it, i) => `
        <li role="option" data-i="${i}"${i === this.active ? ' class="active"' : ''}>
          <div class="r-name"><span class="r-pl">${mark(it.pl, it.fpl, words)}</span>${it.en ? `<span class="r-en">${mark(it.en, it.fen, words)}</span>` : ''}${it.ok ? '<span class="status ok">zweryfikowane</span>' : ''}</div>
          <div class="r-path">${esc(it.path)}</div>
        </li>`).join('')
        + (total > this.shown.length ? `<li class="empty">… i ${total - this.shown.length} więcej – dopisz więcej liter</li>` : '');
      r.querySelectorAll('li[data-i]').forEach((li) => {
        li.addEventListener('pointerdown', (e) => e.preventDefault()); // pole nie traci fokusu
        li.addEventListener('click', () => this.pick(+li.dataset.i));
        li.addEventListener('pointermove', () => this.setActive(+li.dataset.i));
      });
    }
    r.hidden = false;
  }

  setActive(i) {
    this.active = i;
    this.results.querySelectorAll('li[data-i]').forEach((li) => li.classList.toggle('active', +li.dataset.i === i));
    this.results.querySelector('li.active')?.scrollIntoView({ block: 'nearest' });
  }

  onKey(e) {
    const n = this.shown.length;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); this.setActive((this.active + 1) % n); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); this.setActive((this.active - 1 + n) % n); }
    else if (e.key === 'Enter' && n && !this.results.hidden) { e.preventDefault(); this.pick(this.active); }
    else if (e.key === 'Escape') {
      e.preventDefault();
      if (!this.results.hidden) this.closeList(); else this.close();
    }
  }

  pick(i) {
    const it = this.shown[i];
    if (!it) return;
    this.close();
    this.onPick(it.node);
  }
}

// Podświetlenie znalezionych fragmentów (indeksy z tekstu bez ogonków = indeksy oryginału)
function mark(text, folded, words) {
  const chars = [...text];
  const on = new Array(chars.length).fill(false);
  for (const w of words) {
    let i = folded.indexOf(w);
    while (i >= 0) { for (let k = i; k < i + w.length; k++) on[k] = true; i = folded.indexOf(w, i + w.length); }
  }
  let out = '', open = false;
  chars.forEach((c, i) => {
    if (on[i] !== open) { out += on[i] ? '<mark>' : '</mark>'; open = on[i]; }
    out += esc(c);
  });
  return out + (open ? '</mark>' : '');
}
