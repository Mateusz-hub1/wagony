// Pasek statusu pod widokiem 3D (komputer): wagon · zaznaczona część · liczba części · tryb.
import { displayName, walk } from '../engine/dataLoader.js';
import { esc } from './tree.js';
import { iconHTML } from './icons.js';

const HELP = 'Mysz: lewy – obrót, prawy – przesuwanie, kółko – przybliżanie, klik – zaznacz, dwuklik – rozłóż. Klawisze: F – szukaj, Esc – poziom wyżej, E – rozłóż, C – złóż, H – ukryj, I – tylko ta, A – pokaż wszystko, X – zdejmij, O – oznakowanie, R – reset.';

export class StatusBar {
  constructor(el, seria, root) {
    this.el = el;
    this.seria = seria;
    this.total = [...walk(root)].length; // wszystkie części wagonu
  }

  update(nav) {
    const { focus, selected, isolated, root } = nav;
    let hidden = 0, removed = 0;
    for (const n of walk(root)) {
      if (n.hidden) hidden++;
      if (n.removed) removed++;
    }
    const modes = [];
    if (nav.highlightSet) modes.push('Oznakowanie');
    if (isolated) modes.push(`Izolacja: ${displayName(isolated)}`);
    else modes.push(focus.exploded ? 'Rozłożony' : 'Złożony');
    if (hidden) modes.push(`Ukryte: ${hidden}`);
    if (removed) modes.push(`Zdjęte / otwarte: ${removed}`);

    const sel = selected
      ? `<span class="sel">${esc(displayName(selected))}</span> <span class="mono">${esc(selected.id)}</span>`
      : '<span class="sel">—</span>';
    this.el.innerHTML = `
      <div class="cell"><b class="mono">${esc(this.seria)}</b></div>
      <div class="cell grow">Zaznaczona: ${sel}</div>
      <div class="cell">Poziom: <span class="mono">${focus.children.length}</span> części · wagon: <span class="mono">${this.total}</span></div>
      <div class="cell"><span class="mode">${esc(modes.join(' · '))}</span></div>
      <div class="cell help" data-tip="${esc(HELP)}">${iconHTML('help')}Sterowanie</div>`;
  }
}
