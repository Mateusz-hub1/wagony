// Interfejs trybu pokazu: duży podpis kroku na dole, odtwórz / pauza, poprzedni / następny krok,
// prędkość, pasek postępu podzielony na kroki (z nazwami), wyjście (Esc).
// Klawisze: Spacja – odtwórz / pauza, ← → – krok, Esc – wyjście.
// Tekst z JSON wstawiany przez textContent (bez HTML).
import { icon } from '../ui/icons.js';

const SPEEDS = [0.5, 1, 2];
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function btn(cls, iconName, label, tip) {
  const b = el('button', `btn ${cls}`);
  b.type = 'button';
  if (iconName) b.appendChild(icon(iconName));
  if (label) b.appendChild(el('span', 'lbl', label));
  if (tip) { b.dataset.tip = tip; b.setAttribute('aria-label', tip); }
  return b;
}

export class ShowUI {
  // texts – kroki z data/pokazy/<id>.json (po id), title – nazwa pokazu
  constructor(player, { title, endTitle, texts, onExit }) {
    this.player = player;
    this.texts = texts;
    this.onExit = onExit;
    const tl = player.tl;
    const root = el('div', 'show-ui');
    root.id = 'show-ui';
    this.root = root;

    // nagłówek: nazwa pokazu i wyjście
    const head = el('div', 'show-head');
    head.append(el('span', 'show-name', title));
    this.exitBtn = btn('show-exit', 'close', 'Zakończ', 'Zakończ pokaz (Esc)');
    head.append(this.exitBtn);

    // podpis kroku
    const cap = el('div', 'show-caption');
    this.stepNo = el('div', 'show-stepno mono');
    this.title = el('h2', 'show-title');
    this.desc = el('p', 'show-desc');
    cap.append(this.stepNo, this.title, this.desc);
    // niski ekran (telefon poziomo): opis skrócony do 2 linii, dotknięcie podpisu go rozwija
    cap.addEventListener('click', () => cap.classList.toggle('open'));

    // sterowanie
    const bar = el('div', 'show-bar');
    this.prevBtn = btn('show-prev', 'step-back', null, 'Poprzedni krok (←)');
    this.playBtn = btn('show-play', 'play', null, 'Odtwórz / pauza (Spacja)');
    this.nextBtn = btn('show-next', 'step-next', null, 'Następny krok (→)');
    // pasek postępu: odcinek na krok (szerokość ∝ czas kroku), numer i krótka nazwa; gdy nazwa się
    // nie mieści – sam numer (bez ucinania słów). Pełna nazwa w etykiecie nad paskiem (najechanie, przewijanie).
    const prog = el('div', 'show-progress');
    this.prog = prog;
    this.segs = tl.steps.map((s, i) => {
      const seg = el('button', 'show-seg');
      seg.type = 'button';
      seg.style.flexGrow = String(s.duration); // CSSOM – zgodne z CSP
      const full = texts[s.id]?.tytul ?? s.id;
      seg.setAttribute('aria-label', `Krok ${i + 1}: ${full}`);
      const fill = el('span', 'fill');
      const label = el('span', 'label');
      label.append(el('span', 'num mono', `${i + 1}`), el('span', 'name', texts[s.id]?.krotko ?? full));
      seg.append(fill, label);
      prog.appendChild(seg);
      return { seg, fill, label, s, full };
    });
    this.tipLabel = el('div', 'show-seg-label');
    this.tipLabel.hidden = true;
    this.fitNames = () => {
      for (const g of this.segs) {
        g.seg.classList.remove('compact');
        if (g.label.scrollWidth > g.label.clientWidth + 1) g.seg.classList.add('compact');
      }
    };
    this.ro = new ResizeObserver(() => this.fitNames());
    this.ro.observe(prog);
    this.bindScrub(prog);
    this.time = el('span', 'show-time mono');
    const speed = el('div', 'show-speed');
    this.speedBtns = SPEEDS.map((v) => {
      const b = btn('sm', null, `${String(v).replace('.', ',')}×`, `Prędkość ${String(v).replace('.', ',')}×`);
      b.addEventListener('click', () => player.setSpeed(v));
      speed.appendChild(b);
      return { b, v };
    });
    bar.append(this.prevBtn, this.playBtn, this.nextBtn, prog, this.time, speed);

    // plansza końcowa: lista wykonanych etapów, obejrzyj ponownie / zakończ
    this.end = el('div', 'show-end');
    this.end.hidden = true;
    this.end.setAttribute('role', 'dialog');
    const endHead = el('h2', 'show-end-title', endTitle ?? title);
    const list = el('ol', 'show-end-list');
    tl.steps.forEach((s) => {
      const li = el('li');
      li.append(icon('check'), el('span', '', texts[s.id]?.tytul ?? s.id));
      list.appendChild(li);
    });
    const again = btn('show-again', 'reset', 'Obejrzyj ponownie');
    const close = btn('show-close', 'close', 'Zakończ');
    again.addEventListener('click', () => { this.hideEnd(); player.seek(0, { blend: true }); player.play(); });
    close.addEventListener('click', () => this.onExit());
    const actions = el('div', 'show-end-actions');
    actions.append(again, close);
    this.end.append(endHead, list, actions);

    // wskazówki: pauza = rozglądanie się; telefon pionowo = obróć
    this.hint = el('div', 'show-hint', 'Pauza: przeciągnij, żeby się rozejrzeć. Odtwórz – kamera wraca na trasę.');
    this.hint.title = this.hint.textContent;
    const rotate = el('div', 'show-rotate', 'Obróć telefon poziomo');

    root.append(head, cap, this.tipLabel, bar, this.hint, rotate, this.end);
    document.body.appendChild(root);

    this.exitBtn.addEventListener('click', () => this.onExit());
    this.prevBtn.addEventListener('click', () => player.prev());
    this.nextBtn.addEventListener('click', () => player.next());
    this.playBtn.addEventListener('click', () => player.toggle());
    this.onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { e.preventDefault(); this.onExit(); }
      else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); player.toggle(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); player.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); player.prev(); }
      else return;
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', this.onKey, true); // przed skrótami atlasu
    this.onEnd = () => this.showEnd();
    player.addEventListener('end', this.onEnd);
    this.onTime = () => this.updateTime();
    this.onStep = () => this.updateStep();
    this.onState = () => this.updateState();
    player.addEventListener('time', this.onTime);
    player.addEventListener('step', this.onStep);
    player.addEventListener('state', this.onState);
    this.updateStep(); this.updateState(); this.updateTime();
  }

  updateStep() {
    const { tl } = this.player;
    const i = this.player.step < 0 ? 0 : this.player.step;
    const s = tl.steps[i];
    const t = this.texts[s.id] ?? {};
    this.stepNo.textContent = `Krok ${i + 1} / ${tl.steps.length}`;
    this.title.textContent = t.tytul ?? s.id;
    this.desc.textContent = t.opis ?? '';
    this.segs.forEach(({ seg }, k) => {
      seg.classList.toggle('current', k === i);
      seg.classList.toggle('done', k < i);
    });
    if (this.player.T < this.player.tl.duration - 0.05) this.hideEnd();
  }

  updateTime() {
    const { T, tl } = this.player;
    this.time.textContent = `${fmt(T)} / ${fmt(tl.duration)}`;
    for (const { fill, s } of this.segs) {
      const k = Math.min(1, Math.max(0, (T - s.start) / s.duration));
      fill.style.transform = `scaleX(${k})`;
    }
  }

  // Przewijanie po pasku: przeciąganie = przewijanie (kamera od razu na trasie), kliknięcie = początek kroku
  bindScrub(prog) {
    const p = this.player;
    let down = null;
    const at = (x) => {
      for (const g of this.segs) {
        const r = g.seg.getBoundingClientRect();
        if (x <= r.right + 1) return { g, T: g.s.start + Math.min(1, Math.max(0, (x - r.left) / r.width)) * g.s.duration };
      }
      const g = this.segs[this.segs.length - 1];
      return { g, T: g.s.start + g.s.duration };
    };
    const showLabel = (g, x) => {
      const i = this.segs.indexOf(g);
      this.tipLabel.textContent = `${i + 1}. ${g.full}`;
      this.tipLabel.hidden = false;
      const bar = prog.parentElement.getBoundingClientRect(), w = this.tipLabel.offsetWidth;
      const left = Math.min(Math.max(x - w / 2, bar.left), bar.right - w);
      this.tipLabel.style.left = `${left}px`;
      this.tipLabel.style.top = `${bar.top - this.tipLabel.offsetHeight - 6}px`;
    };
    prog.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, drag: false, playing: p.playing };
      prog.setPointerCapture(e.pointerId);
    });
    prog.addEventListener('pointermove', (e) => {
      const { g, T } = at(e.clientX);
      showLabel(g, e.clientX);
      if (!down) return;
      if (!down.drag && Math.abs(e.clientX - down.x) > 4) { down.drag = true; p.pause(); }
      if (down.drag) { this.hideEnd(); p.seek(T, { blend: false, camera: true }); }
    });
    const up = (e) => {
      if (!down) return;
      const { g } = at(e.clientX);
      if (down.drag) { if (down.playing) p.play(); } else { this.hideEnd(); p.goStep(this.segs.indexOf(g)); }
      down = null;
      if (e.pointerType !== 'mouse') this.tipLabel.hidden = true;
    };
    prog.addEventListener('pointerup', up);
    prog.addEventListener('pointercancel', up);
    prog.addEventListener('pointerleave', () => { if (!down) this.tipLabel.hidden = true; });
  }

  showEnd() {
    this.end.hidden = false;
    this.root.classList.add('ended');
  }
  hideEnd() {
    this.end.hidden = true;
    this.root.classList.remove('ended');
  }

  updateState() {
    const p = this.player;
    if (p.playing) this.hideEnd();
    this.playBtn.replaceChildren(icon(p.playing ? 'pause' : 'play'));
    this.root.classList.toggle('paused', !p.playing);
    for (const { b, v } of this.speedBtns) b.classList.toggle('on', v === p.speed);
  }

  destroy() {
    window.removeEventListener('keydown', this.onKey, true);
    this.ro.disconnect();
    this.player.removeEventListener('end', this.onEnd);
    this.player.removeEventListener('time', this.onTime);
    this.player.removeEventListener('step', this.onStep);
    this.player.removeEventListener('state', this.onState);
    this.root.remove();
  }
}
