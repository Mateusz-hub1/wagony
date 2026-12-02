// Dekoder numeru wagonu (EVN): wpisane 12 cyfr → znaczenie cyfr wg TSI / UIC 438 i sprawdzenie cyfry kontrolnej.
// Wszystko liczone w przeglądarce (src/lib/evn.js) – nic nie jest wysyłane.
// Tabele kodów wczytywane z data/components/evn_kody.json przy pierwszym otwarciu.
import { loadJSON } from '../engine/dataLoader.js';
import { decodeEVN, formatEVN, digitsOf } from '../lib/evn.js';

export class EvnDecoder {
  constructor({ dialog, input, result, closeBtn, openBtns }) {
    this.dialog = dialog;
    this.input = input;
    this.result = result;
    this.kody = null;
    this.lastFocus = null;
    input.addEventListener('input', () => this.update());
    closeBtn.addEventListener('click', () => this.close());
    for (const b of openBtns) b.addEventListener('click', () => this.open());
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); }
    });
    // klik w przyciemnione tło zamyka okno
    dialog.addEventListener('pointerdown', (e) => { if (e.target === dialog) this.close(); });
  }

  get isOpen() { return !this.dialog.hidden; }

  // number – opcjonalnie numer do wpisania (np. z karty znaku EVN)
  async open(number = null) {
    this.lastFocus = document.activeElement;
    this.dialog.hidden = false;
    document.body.classList.add('dialog-open');
    if (number != null) this.input.value = formatEVN(number);
    this.input.focus();
    this.input.select();
    if (!this.kody) {
      try {
        this.kody = await loadJSON('./data/components/evn_kody.json');
      } catch (e) {
        console.error(e);
        this.result.replaceChildren(el('p', 'missing', `Nie udało się wczytać tabel kodów: ${e.message}`));
        return;
      }
    }
    this.update();
  }

  close() {
    this.dialog.hidden = true;
    document.body.classList.remove('dialog-open');
    this.lastFocus?.focus?.();
  }

  update() {
    if (!this.kody) return;
    const d = digitsOf(this.input.value);
    const box = this.result;
    if (!d.length) {
      box.replaceChildren(el('p', 'muted', 'Wpisz 12 cyfr numeru wagonu, np. 31 51 5300 042-9 (spacje i myślniki można pominąć).'));
      return;
    }
    if (d.length > 12) { box.replaceChildren(el('p', 'bad', `Za dużo cyfr: ${d.length} (numer ma 12).`)); return; }
    const r = decodeEVN(d, this.kody);
    const out = [];
    // nagłówek: numer w zapisie jak na wagonie + wynik sprawdzenia
    const head = el('div', 'evn-head');
    head.append(el('span', 'evn-num mono', d.length === 12 ? formatEVN(d) : d));
    if (d.length < 11) head.append(el('span', 'evn-state', `${d.length} z 12 cyfr`));
    else if (d.length === 11) head.append(el('span', 'evn-state', `brakuje cyfry kontrolnej – powinna być ${r.oczekiwana}`));
    else head.append(el('span', `evn-state ${r.poprawny ? 'ok' : 'bad'}`, r.poprawny ? 'cyfra kontrolna poprawna' : `błędna cyfra kontrolna (powinna być ${r.oczekiwana})`));
    out.push(head);
    if (r.seria) out.push(el('p', 'evn-seria', `Oznaczenie literowe serii: ${r.seria}`));

    const t = document.createElement('table');
    t.className = 'tbl evn-tbl';
    t.innerHTML = '<thead><tr><th>Cyfry</th><th>Wartość</th><th>Znaczenie</th></tr></thead>';
    const tb = document.createElement('tbody');
    for (const p of r.pola) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.append(el('div', 'evn-t', p.tytul));
      for (const line of p.opis) td.append(el('div', 'evn-l', line));
      tr.append(el('td', 'mono', p.zakres), el('td', 'mono evn-v', p.wartosc), td);
      tb.appendChild(tr);
    }
    if (d.length < 11) {
      const tr = document.createElement('tr');
      const td = el('td', 'muted', 'Pozostałe cyfry pojawią się po wpisaniu 11 cyfr.');
      td.colSpan = 3;
      tr.appendChild(td);
      tb.appendChild(tr);
    }
    t.appendChild(tb);
    out.push(t);
    box.replaceChildren(...out);
  }
}

function el(tag, className, text) {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text ?? '';
  return e;
}
