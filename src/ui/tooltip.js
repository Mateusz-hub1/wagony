// Podpowiedzi (dymki) dla elementów z atrybutem data-tip, ze skrótem klawiszowym z data-key.
// Jeden wspólny dymek #tip, ustawiany przy elemencie i dociskany do krawędzi okna.
// Tylko myszka – na telefonie dymków nie ma (palec nie „najeżdża”).
const tip = document.getElementById('tip');
let timer = null;
let current = null;

function show(el) {
  const text = el.dataset.tip;
  if (!text) return;
  tip.replaceChildren(document.createTextNode(text));
  if (el.dataset.key) {
    for (const k of el.dataset.key.split(' ')) {
      const kbd = document.createElement('kbd');
      kbd.textContent = k;
      tip.append(' ', kbd);
    }
  }
  tip.hidden = false;
  const r = el.getBoundingClientRect();
  const t = tip.getBoundingClientRect();
  const below = r.bottom + 6 + t.height < window.innerHeight;
  const top = below ? r.bottom + 6 : r.top - 6 - t.height;
  const left = Math.max(6, Math.min(window.innerWidth - t.width - 6, r.left + r.width / 2 - t.width / 2));
  tip.style.top = `${Math.round(top)}px`;
  tip.style.left = `${Math.round(left)}px`;
}

function hide() {
  clearTimeout(timer);
  current = null;
  tip.hidden = true;
}

document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const el = e.target.closest?.('[data-tip]');
  if (el === current) return;
  hide();
  if (!el) return;
  current = el;
  timer = setTimeout(() => { if (current === el && el.isConnected) show(el); }, 350);
});
document.addEventListener('pointerdown', hide, true);
document.addEventListener('keydown', hide, true);
window.addEventListener('blur', hide);
