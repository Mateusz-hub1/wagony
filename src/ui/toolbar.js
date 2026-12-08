// Przyciski nad widokiem 3D i skróty klawiszowe.
export class Toolbar {
  // extra.back – dodatkowy przycisk „‹ Wstecz” w pasku górnym (telefon), działa jak „Poziom wyżej”
  constructor(el, nav, actions, extra = {}) {
    this.el = el;
    this.nav = nav;
    this.btn = {};
    this.abort = new AbortController(); // pozwala odpiąć wszystkie zdarzenia przy zmianie wagonu
    const signal = this.abort.signal;
    el.querySelectorAll('[data-act]').forEach((b) => {
      this.btn[b.dataset.act] = b;
      b.addEventListener('click', () => actions[b.dataset.act]?.(), { signal });
    });
    this.back = extra.back ?? null;
    this.back?.addEventListener('click', () => actions.up(), { signal });
    // Skróty klawiszowe (gdy nie piszemy w polu tekstowym): Esc = poziom wyżej,
    // litery jak w dymkach przycisków (data-key w index.html)
    const KEYS = { e: 'explode', c: 'collapse', h: 'hide', i: 'isolate', a: 'showall', x: 'remove', r: 'reset', o: 'markings', n: 'callouts' };
    this.onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.body.classList.contains('dialog-open')) return; // otwarte okno (dekoder) ma własne klawisze
      if (document.body.classList.contains('show-mode')) return;   // pokaz ma własne klawisze (src/show/ui.js)
      if (e.key === 'Escape') { actions.up(); return; }
      const act = KEYS[e.key.toLowerCase()];
      if (act && this.btn[act] && !this.btn[act].disabled) { e.preventDefault(); actions[act](); }
    };
    window.addEventListener('keydown', this.onKey, { signal });
  }

  destroy() { this.abort.abort(); }

  // Włącza / wyłącza przyciski zależnie od stanu
  update() {
    const { focus, selected, root, isolated } = this.nav;
    const sel = selected && selected !== focus ? selected : null;
    this.btn.explode.disabled = !((sel && sel.children.length) || (!focus.exploded && focus.children.length));
    this.btn.collapse.disabled = !focus.exploded;
    this.btn.up.disabled = focus === root && !focus.exploded && !selected;
    if (this.back) this.back.disabled = this.btn.up.disabled;
    this.btn.hide.disabled = !sel;
    this.btn.isolate.disabled = !selected;
    let anyHidden = !!isolated;
    (function scan(n) { if (n.hidden) anyHidden = true; n.children.forEach(scan); })(root);
    this.btn.showall.disabled = !anyHidden;
    this.btn.remove.disabled = !selected?.zdejmowalny;
    // części otwierane obrotem lub przesuwem (klapy, pokrywy) mają przycisk „Otwórz / Zamknij”
    const opens = selected?.object?.userData.opens;
    this.btn.remove.querySelector('.lbl').textContent = opens ? (selected.removed ? 'Zamknij' : 'Otwórz')
      : (selected?.removed ? 'Załóż' : 'Zdejmij');
  }
}
