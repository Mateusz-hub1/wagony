// Tryb „Oznakowanie” (przycisk w pasku narzędzi, klawisz O):
// wyróżnia wszystkie znaki na wagonie i pokazuje ich listę; kliknięcie w liście przenosi kamerę do znaku.
// Znaki to części z grupy "oznakowanie" (wspólny moduł src/components/oznakowanie).
import { displayName, walk } from '../engine/dataLoader.js';
import { MARKING_TYPES } from '../components/oznakowanie/index.js';

export class MarkingsPanel {
  // onPick(node) – wybór znaku z listy; onClose() – zamknięcie panelu (krzyżyk, Esc)
  constructor({ panel, list, count, closeBtn, onPick, onClose }) {
    this.panel = panel;
    this.list = list;
    this.count = count;
    this.onPick = onPick;
    this.onClose = onClose;
    this.group = null;   // węzeł grupy "oznakowanie" otwartego wagonu
    this.items = [];     // znaki
    closeBtn.addEventListener('click', () => this.onClose());
  }

  // Nowy wagon: grupa oznakowania i lista znaków
  setRoot(root) {
    this.group = null;
    this.items = [];
    for (const n of walk(root)) {
      if (n.typ === 'oznakowanie' && !this.group) this.group = n;
      if (MARKING_TYPES.has(n.typ)) this.items.push(n);
    }
    this.hide();
    this.render(null);
  }

  get available() { return this.items.length > 0; }
  // isOpen – tryb włączony; expanded – lista widoczna (na telefonie po wyborze znaku lista się zwija)
  get isOpen() { return !!this.mode; }
  get expanded() { return !this.panel.hidden; }
  show() { this.mode = true; this.panel.hidden = false; }
  hide() { this.mode = false; this.panel.hidden = true; }
  collapse() { this.panel.hidden = true; }

  // Lista: nazwa znaku + miejsce (dopisek albo id), bieżący znak podświetlony.
  // Tekst z JSON tylko przez textContent.
  render(selected) {
    this.count.textContent = String(this.items.length);
    const frag = document.createDocumentFragment();
    for (const n of this.items) {
      const li = document.createElement('li');
      li.className = n === selected ? 'active' : '';
      const b = document.createElement('button');
      b.type = 'button';
      const name = document.createElement('span');
      name.className = 'm-name';
      name.textContent = displayName(n);
      const id = document.createElement('span');
      id.className = 'm-id mono';
      id.textContent = n.id;
      b.append(name, id);
      b.addEventListener('click', () => this.onPick(n));
      li.appendChild(b);
      frag.appendChild(li);
    }
    this.list.replaceChildren(frag);
    this.list.querySelector('li.active')?.scrollIntoView({ block: 'nearest' });
  }
}
