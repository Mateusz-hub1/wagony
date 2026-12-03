// Wyszukiwarka części w pasku górnym: podpowiedzi po nazwie polskiej, angielskiej i ID części.
// Porównanie bez polskich znaków i wielkości liter („maznica” znajdzie „maźnica”).
// Skrót F otwiera pole (komputer), na telefonie lupa w pasku górnym.
// Numer z przepisów (np. 1.8.3, „GCU 1.8”, „Zał. 10 pkt 4.2”) szuka we WSZYSTKICH wagonach
// po kodach w opisach (src/lib/gcu.js); indeks budowany przy pierwszym takim wyszukiwaniu.
// Na ekranie wyboru wagonu działa tylko wyszukiwanie numerów.
import { displayName, walk, loadWagonList, loadWagonData } from '../engine/dataLoader.js';
import { parseCodeQuery, buildIndex, searchCodes, snippet, sourceLabel } from '../lib/gcu.js';
import { esc } from './tree.js';
import { isNarrow } from '../engine/device.js';

const MAX = 12;       // tyle podpowiedzi pokazujemy (nazwy)
const MAX_CODES = 80; // tyle trafień numerów pokazujemy
const ALL_KEY = 'atlas.allNumbering'; // przełącznik „Wszystkie numeracje” zapamiętany w przeglądarce

// Znak po znaku: bez ogonków i małymi literami (długość tekstu się nie zmienia – ważne dla podświetlenia)
const fold = (s) => [...String(s ?? '')].map((c) => (c === 'ł' || c === 'Ł' ? 'l' : c.normalize('NFD')[0].toLowerCase())).join('');

export class Search {
  // onPick(node) – wybór części z listy; onPickCode(wagonId, path) – wybór trafienia numeru
  constructor({ box, input, results, openBtn, closeBtn, onPick, onPickCode }) {
    this.box = box;
    this.input = input;
    this.results = results;
    this.onPick = onPick;
    this.onPickCode = onPickCode;
    this.items = [];     // indeks części otwartego wagonu (pusty na ekranie wyboru)
    this.hasWagon = false;
    this.shown = [];     // pozycje na liście podpowiedzi
    this.active = 0;     // podświetlona pozycja (strzałki)
    this.codeIndex = null; // indeks numerów wszystkich wagonów (Promise), wczytywany przy pierwszej potrzebie
    try { this.all = localStorage.getItem(ALL_KEY) === '1'; } catch { this.all = false; }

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
      if (e.target.closest?.('input, textarea, select') || box.hidden || document.body.classList.contains('show-mode')) return;
      e.preventDefault();
      this.open();
    });
  }

  // Nowy wagon: budujemy indeks wszystkich części (root = null – ekran wyboru, tylko numery)
  setRoot(root) {
    this.hasWagon = !!root;
    this.input.placeholder = root ? 'Szukaj części lub kodu GCU (np. 1.8.3)' : 'Szukaj kodu usterki GCU (np. 1.8.3)';
    this.input.setAttribute('aria-label', this.input.placeholder);
    this.items = !root ? [] : [...walk(root)].map((node) => {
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
    const raw = this.input.value.trim();
    const code = parseCodeQuery(raw);
    if (code) { this.updateCodes(raw, code); return; }
    this.results.classList.remove('codes');
    const q = fold(raw);
    if (!q) { this.closeList(); return; }
    if (!this.hasWagon) {
      this.shown = [];
      this.results.innerHTML = '<li class="empty">Wpisz kod usterki GCU, np. 1.8.3 albo GCU 6.1. Części po nazwie szukasz po otwarciu wagonu.</li>';
      this.results.hidden = false;
      return;
    }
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
      this.bindItems();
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
    if (it.wagon) this.onPickCode(it.wagon.id, it.path);
    else this.onPick(it.node);
  }

  // ---------- Numery z przepisów (wszystkie wagony) ----------
  async updateCodes(raw, code) {
    const r = this.results;
    r.classList.add('codes');
    if (!this.codeIndex) {
      r.innerHTML = '<li class="empty">Wczytywanie indeksu kodów ze wszystkich wagonów…</li>';
      r.hidden = false;
      this.codeIndex = loadWagonList()
        .then((list) => buildIndex(list.wagony, loadWagonData, walk))
        .catch((e) => { this.codeIndex = null; throw e; });
    }
    let index;
    try { index = await this.codeIndex; } catch (e) {
      console.error(e);
      r.innerHTML = '<li class="empty">Nie udało się wczytać indeksu kodów.</li>';
      return;
    }
    if (this.input.value.trim() !== raw) return; // w międzyczasie wpisano coś innego
    const hits = searchCodes(index, code, { all: this.all });
    // ile trafień w innych numeracjach (podpowiedź, gdy domyślnie nic nie ma)
    const other = !this.all && !code.src ? searchCodes(index, code, { all: true }).length - hits.length : 0;
    this.shown = hits.slice(0, MAX_CODES);
    this.active = 0;
    this.renderCodes(code, hits.length, other);
  }

  renderCodes(code, total, other) {
    const r = this.results;
    const scope = code.src ? sourceLabel(code.src) : this.all ? 'wszystkie numeracje' : 'kody usterek GCU Zał. 9';
    let html = `<li class="r-opts">
      <span class="r-scope">${esc(scope)}</span>
      <label class="r-toggle"${code.src ? ' hidden' : ''}><input type="checkbox" id="search-all"${this.all ? ' checked' : ''}> Wszystkie numeracje</label>
    </li>`;
    if (!this.shown.length) {
      html += `<li class="empty">Brak części z kodem ${esc(code.code)}${other ? ` w kodach usterek – włącz „Wszystkie numeracje” (${other} trafień w innych numeracjach)` : ''}</li>`;
    }
    let lastWagon = null;
    this.shown.forEach((it, i) => {
      if (it.wagon.id !== lastWagon) {
        lastWagon = it.wagon.id;
        const n = this.shown.filter((x) => x.wagon.id === lastWagon).length;
        html += `<li class="r-group"><span>${esc(it.wagon.seria)}</span><span class="count">${n}</span></li>`;
      }
      const h = it.hits[0];
      const sn = snippet(it.text, h);
      const srcs = [...new Set(it.hits.map((x) => x.src))];
      html += `<li role="option" data-i="${i}"${i === this.active ? ' class="active"' : ''}>
        <div class="r-name"><span class="r-pl">${esc(displayName(it.node))}</span>${it.count > 1 ? `<span class="r-count">×${it.count}</span>` : ''}<span class="r-field">${esc(it.label)}</span></div>
        <div class="r-snip">${this.all || code.src ? srcs.map((x) => `<span class="r-src">${esc(sourceLabel(x))}</span>`).join('') : ''}${esc(sn.before)}<mark>${esc(sn.hit)}</mark>${esc(sn.after)}</div>
        <div class="r-path">${esc(it.path)}</div>
      </li>`;
    });
    if (total > this.shown.length) html += `<li class="empty">… i ${total - this.shown.length} więcej – wpisz dokładniejszy kod</li>`;
    r.innerHTML = html;
    const cb = r.querySelector('#search-all');
    cb?.closest('label').addEventListener('pointerdown', (e) => e.preventDefault()); // pole wyszukiwania nie traci fokusu
    cb?.addEventListener('change', () => {
      this.all = cb.checked;
      try { localStorage.setItem(ALL_KEY, this.all ? '1' : '0'); } catch { /* bez zapamiętania */ }
      this.input.focus();
      this.update();
    });
    this.bindItems();
    r.hidden = false;
  }

  bindItems() {
    this.results.querySelectorAll('li[data-i]').forEach((li) => {
      li.addEventListener('pointerdown', (e) => e.preventDefault()); // pole nie traci fokusu
      li.addEventListener('click', () => this.pick(+li.dataset.i));
      li.addEventListener('pointermove', () => this.setActive(+li.dataset.i));
    });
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
