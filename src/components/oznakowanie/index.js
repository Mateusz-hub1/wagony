// Oznakowanie wagonu (napisy i znaki) – wspólny moduł dla wszystkich wagonów.
// Każdy znak to osobna, klikalna część: cienka „kalkomania” (płaszczyzna) odsunięta o kilka mm
// od powierzchni wagonu, z teksturą rysowaną w przeglądarce na canvas (bez plików z zewnątrz, zgodnie z CSP).
//
// Wagon (data/<seria>.json) wstawia grupę:
//   { "id": "oznakowanie", "ref": "components/oznakowanie.json",
//     "param": { "dane": { evn, kraj, vkm, seria, tara_kg, dlugosc_m, tabela, hamulec, ... } },
//     "children": [ { "id": "evn_1", "ref": "components/oznakowanie.json#evn",
//                     "param": { "pos": [x, y, z], "kierunek": "+z", "wym": [szer, wys] } }, ... ] }
//   pos – środek znaku w układzie wagonu [m] (x wzdłuż, y w górę od główki szyny, z w poprzek),
//   kierunek – w którą stronę „patrzy” znak: "+z" / "-z" (boki), "+x" / "-x" (czoła),
//   wym – szerokość i wysokość znaku [m] (domyślne wymiary dla rodzaju znaku poniżej – SZACUNKOWE),
//   nosnik – ścieżka części, na której znak jest namalowany (znak jedzie / znika razem z nią),
//   uklad: "poziomy" – numer EVN w 2 wierszach (platformy: napis na ostojnicy), kolor: "czarny" – na jasnym tle.
// Dane wagonu (dane) są dziedziczone przez wszystkie znaki (inheritedParam).
// Wszystkie numery, kody zakładów i daty na modelach są FIKCYJNE (patrz data/components/oznakowanie.json).
import { THREE, part, slot, inheritedParam } from '../../lib/geom.js';
import { formatEVN, digitsOf } from '../../lib/evn.js';

const hasDOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

// Rozdzielczość tekstury: dłuższy bok znaku = MAX_PX pikseli (komputer 1024, telefon 512 – mniej pamięci).
// Bez importu src/engine/device.js, bo moduł jest też wczytywany w Node (tools/check-data.mjs).
const PHONE = hasDOM && (/[?&]mobile\b/.test(globalThis.location?.search ?? '')
  || (!/[?&]desktop\b/.test(globalThis.location?.search ?? '') && globalThis.matchMedia?.('(pointer: coarse)').matches));
const MAX_PX = PHONE ? 512 : 1024;
const LIFT = 0.003;     // odsunięcie od powierzchni [m] (żeby znak nie migotał na farbie)
const FONT = 'Arial, Helvetica, "Helvetica Neue", sans-serif'; // bezszeryfowa (EN 15877-1 pkt 4.1.7)

// Kolory: biały na ciemnym tle albo czarny na jasnym (EN 15877-1 pkt 4.2.4)
const WHITE = '#efede6';
const BLACK = '#161616';

// Obrót znaku, żeby jego przód patrzył w podanym kierunku
const ROT = { '+z': [0, 0, 0], '-z': [0, Math.PI, 0], '+x': [0, Math.PI / 2, 0], '-x': [0, -Math.PI / 2, 0] };
const NORMAL = { '+z': [0, 0, 1], '-z': [0, 0, -1], '+x': [1, 0, 0], '-x': [-1, 0, 0] };

// ======================= GRUPA =======================
// Gniazda tworzone z listy dzieci w JSON (każdy wagon rozmieszcza znaki po swojemu)
export function buildMarkings(node) {
  const g = part('oznakowanie');
  for (const c of node?.children ?? []) {
    const p = c.param ?? {};
    const k = ROT[p.kierunek] ? p.kierunek : '+z';
    const n = NORMAL[k];
    const pos = p.pos ?? [0, 0, 0];
    slot(g, c.id, {
      pos: [pos[0] + n[0] * LIFT, pos[1], pos[2] + n[2] * LIFT],
      rot: ROT[k],
      explode: n.map((v) => v * 0.35),
    });
  }
  return g;
}

// ======================= RYSOWANIE =======================

// Płaszczyzna znaku z teksturą. draw(ctx, w, h, k) rysuje w pikselach; k = pikseli na metr.
function decal(name, node, [wm, hm], draw) {
  const g = part(name);
  const geo = new THREE.PlaneGeometry(wm, hm);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.75, metalness: 0, transparent: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  mat.userData.decal = true; // tekstura własna – zwalniana przy zamknięciu wagonu
  if (hasDOM) {
    const k = MAX_PX / Math.max(wm, hm); // pikseli na metr znaku
    const c = document.createElement('canvas');
    c.width = Math.max(8, Math.round(wm * k));
    c.height = Math.max(8, Math.round(hm * k));
    const ctx = c.getContext('2d');
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    draw(ctx, c.width, c.height, k, inheritedParam(node));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8; // ostrzejszy napis oglądany pod kątem
    mat.map = tex;
  }
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = false;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

const wym = (node, def) => node?.param?.wym ?? def;
const fg = (p) => (p.kolor === 'czarny' ? BLACK : WHITE);
const font = (px, w = 700) => `${w} ${Math.round(px)}px ${FONT}`;
// liczba z przecinkiem dziesiętnym i odstępami tysięcy, np. 22000 → "22 000"
const num = (v, dec = 0) => Number(v).toFixed(dec).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// Tekst dopasowany do szerokości (zmniejsza czcionkę, jeśli się nie mieści)
function fitText(ctx, text, x, y, maxW, px, weight = 700) {
  let s = px;
  ctx.font = font(s, weight);
  while (s > 6 && ctx.measureText(text).width > maxW) { s *= 0.92; ctx.font = font(s, weight); }
  ctx.fillText(text, x, y);
}

function frame(ctx, x, y, w, h, lw, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
}

// ======================= ZNAKI =======================

// Numer wagonu EVN: 4 wiersze jak na pudle (wzór układu: OTIF UTP Marking / TSI OPE Dodatek P)
//   31 TEN / 51 PL-XATL / 5300 123-7 / Eaos  + mały napis „WZÓR” (numer fikcyjny)
export function buildEVN(node) {
  return decal('znak_evn', node, wym(node, [0.62, 0.6]), (ctx, w, h, k, p) => {
    const d = p.dane ?? {};
    const e = digitsOf(d.evn);
    const evn = formatEVN(e).split(' '); // ["31","51","5300","123-7"]
    ctx.fillStyle = fg(p);
    const line = h / 4.6, px = Math.min(0.1 * k, line * 0.82); // ok. 80–100 mm wysokości znaków (min. 80 mm)
    const rows = [
      `${evn[0] ?? ''}${d.ten ? ' TEN' : ''}`,
      `${evn[1] ?? ''} ${d.kraj ?? ''}-${d.vkm ?? ''}`,
      `${evn[2] ?? ''} ${evn[3] ?? ''}`,
      d.seria ?? '',
    ];
    ctx.textAlign = 'left';
    if (p.uklad === 'poziomy') {
      // platformy (napis na niskiej ostojnicy): układ wydłużony – 2 wiersze, „WZÓR” z prawej
      const lh = h / 2.2, ph = lh * 0.8;
      fitText(ctx, `${evn[0] ?? ''} ${evn[1] ?? ''} ${evn[2] ?? ''} ${evn[3] ?? ''}`, w * 0.02, lh * 0.65, w * 0.76, ph);
      fitText(ctx, `${d.ten ? 'TEN  ' : ''}${d.kraj ?? ''}-${d.vkm ?? ''}   ${d.seria ?? ''}`, w * 0.02, lh * 1.65, w * 0.76, ph);
      if (d.wzor !== false) {
        ctx.textAlign = 'center';
        const bw = w * 0.17, bh = lh * 0.6, bx = w - bw - w * 0.01, by = h / 2 - bh / 2;
        frame(ctx, bx, by, bw, bh, Math.max(2, 0.006 * k), fg(p));
        fitText(ctx, 'WZÓR', bx + bw / 2, by + bh / 2 + 1, bw * 0.85, bh * 0.7);
      }
      return;
    }
    rows.forEach((t, i) => fitText(ctx, t, w * 0.04, line * (i + 0.75), w * 0.92, px));
    // „WZÓR” – numer przykładowy (nie należy do żadnego wagonu)
    if (d.wzor !== false) {
      ctx.textAlign = 'center';
      const bw = w * 0.3, bh = line * 0.55, bx = w - bw - w * 0.03, by = h - bh - line * 0.15;
      frame(ctx, bx, by, bw, bh, Math.max(2, 0.006 * k), fg(p));
      fitText(ctx, 'WZÓR', bx + bw / 2, by + bh / 2 + 1, bw * 0.85, bh * 0.7);
    }
  });
}

// Tabela granic obciążenia (raster): nagłówek z kategoriami linii, wiersze prędkości (S, SS, 120)
export function buildLoadTable(node) {
  return decal('znak_tabela_obciazen', node, wym(node, [0.7, 0.34]), (ctx, w, h, k, p) => {
    const t = p.dane?.tabela ?? {};
    const cols = t.kolumny ?? ['A', 'B', 'C', 'D'];
    const rows = t.wiersze ?? [];
    const calc = t.zrodlo === 'obliczeniowa';
    const note = calc ? 1 : 0;
    const n = 1 + Math.max(1, rows.length);
    const rh = h / (n + note * 0.8);
    // kolumna oznaczeń wierszy (S, SS, 120) węższa, pola z masami szersze; miejsce na gwiazdki z prawej
    const star = t.gwiazdki ? 0.5 : 0;
    const cw = w / (cols.length + 0.75 + star), c0 = cw * 0.75;
    const xOf = (j) => c0 + cw * j;      // lewa krawędź kolumny kategorii j
    const lw = Math.max(2, 0.006 * k);
    ctx.strokeStyle = fg(p); ctx.fillStyle = fg(p); ctx.lineWidth = lw;
    const gw = xOf(cols.length);          // szerokość rastra
    for (let i = 1; i < n; i++) { ctx.beginPath(); ctx.moveTo(0, rh * i); ctx.lineTo(gw, rh * i); ctx.stroke(); }
    for (let j = 0; j < cols.length; j++) { ctx.beginPath(); ctx.moveTo(xOf(j), 0); ctx.lineTo(xOf(j), rh * n); ctx.stroke(); }
    frame(ctx, 0, 0, gw, rh * n, lw, fg(p));
    const px = rh * 0.62, pad = 0.76; // tekst zajmuje najwyżej 76 % szerokości pola – liczby nie stykają się z liniami
    cols.forEach((c, j) => fitText(ctx, c, xOf(j) + cw / 2, rh * 0.55, cw * pad, px));
    rows.forEach((r, i) => r.forEach((v, j) => {
      if (j === 0) fitText(ctx, String(v), c0 / 2, rh * (i + 1.55), c0 * 0.8, px);
      else fitText(ctx, String(v), xOf(j - 1) + cw / 2, rh * (i + 1.55), cw * pad, px);
    }));
    if (t.gwiazdki) fitText(ctx, t.gwiazdki, gw + (w - gw) / 2, rh * 1.55, (w - gw) * 0.9, px * 0.8);
    if (calc) fitText(ctx, 'wartości przykładowe, obliczeniowe', w / 2, rh * (n + 0.4), w * 0.95, rh * 0.42, 400);
  });
}

// Masa własna (tara) – „22 000 kg”; pod spodem opcjonalnie masa hamująca hamulca ręcznego
export function buildTare(node) {
  return decal('znak_tara', node, wym(node, [0.46, 0.13]), (ctx, w, h, k, p) => {
    const d = p.dane ?? {};
    ctx.fillStyle = fg(p);
    const hb = d.masa_hamulca_recznego_t;
    const lines = [d.tara_kg ? `${num(d.tara_kg)} kg` : '', hb ? `${num(hb, 1)} t` : ''].filter(Boolean);
    lines.forEach((t, i) => fitText(ctx, t, w / 2, (h / lines.length) * (i + 0.55), w * 0.95, Math.min(h / lines.length * 0.8, 0.09 * k)));
  });
}

// Długość ze zderzakami: ├ 14,04 m ┤
export function buildLength(node) {
  return decal('znak_dlugosc', node, wym(node, [0.5, 0.12]), (ctx, w, h, k, p) => {
    const d = p.dane ?? {};
    const c = fg(p), lw = Math.max(2, 0.01 * k);
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = lw;
    const y = h / 2;
    // kreski końcowe i linia ze strzałkami
    for (const x of [lw, w - lw]) { ctx.beginPath(); ctx.moveTo(x, h * 0.1); ctx.lineTo(x, h * 0.9); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(lw, y); ctx.lineTo(w * 0.18, y); ctx.moveTo(w * 0.82, y); ctx.lineTo(w - lw, y); ctx.stroke();
    for (const [x, s] of [[lw, 1], [w - lw, -1]]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s * h * 0.25, y - h * 0.18); ctx.lineTo(x + s * h * 0.25, y + h * 0.18); ctx.closePath(); ctx.fill();
    }
    const txt = d.dlugosc_m != null ? `${num(d.dlugosc_m, 2)} m` : '';
    fitText(ctx, txt, w / 2, y + 1, w * 0.6, h * 0.75);
  });
}

// Pole utrzymania (raster rewizji): okres ważności | kod zakładu | data | dopisek właściciela
export function buildMaintenance(node) {
  return decal('znak_utrzymanie', node, wym(node, [0.72, 0.2]), (ctx, w, h, k, p) => {
    const u = p.dane?.utrzymanie ?? {};
    const c = fg(p), lw = Math.max(2, 0.008 * k);
    ctx.fillStyle = c;
    const parts = [0.13, 0.29, 0.38, 0.2]; // szerokości pól (SZACUNKOWE)
    let x = 0;
    const vals = [u.okres ?? '', u.zaklad ?? '', u.data ?? '', u.dopisek ?? ''];
    parts.forEach((f, i) => {
      const cw = w * f;
      frame(ctx, x, 0, cw + (i < 3 ? lw : 0), h, lw, c);
      fitText(ctx, String(vals[i]), x + cw / 2, h * 0.55, cw * 0.8, h * 0.62);
      x += cw;
    });
  });
}

// Znak kontrolny: termin następnej naprawy (na ścianie czołowej / końcu wagonu)
export function buildNextDue(node) {
  return decal('znak_kontrolny', node, wym(node, [0.34, 0.2]), (ctx, w, h, k, p) => {
    const u = p.dane?.utrzymanie ?? {};
    ctx.fillStyle = fg(p);
    frame(ctx, 0, 0, w, h, Math.max(2, 0.008 * k), fg(p));
    fitText(ctx, u.nastepna_etykieta ?? 'NASTĘPNA', w / 2, h * 0.28, w * 0.84, h * 0.24);
    fitText(ctx, u.nastepna ?? '', w / 2, h * 0.68, w * 0.84, h * 0.44);
  });
}

// Rodzaj hamulca, np. „KE-GP” (środek ostojnicy)
export function buildBrakeType(node) {
  return decal('znak_hamulec', node, wym(node, [0.36, 0.12]), (ctx, w, h, k, p) => {
    ctx.fillStyle = fg(p);
    fitText(ctx, p.dane?.hamulec?.rodzaj ?? '', w / 2, h * 0.55, w * 0.95, h * 0.85);
  });
}

// Wstawki hamulcowe z tworzywa (kompozytowe): litery w kółku, np. „LL” albo „K”
export function buildBlocks(node) {
  return decal('znak_wstawki', node, wym(node, [0.15, 0.15]), (ctx, w, h, k, p) => {
    const c = fg(p), r = Math.min(w, h) / 2 - Math.max(2, 0.008 * k);
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = Math.max(2, 0.01 * k);
    ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2); ctx.stroke();
    fitText(ctx, p.dane?.hamulec?.wstawki ?? '', w / 2, h / 2 + 1, r * 1.5, r * 1.1);
  });
}

// Tabliczka przestawiacza próżny / ładowny (czarny napis na białej tabliczce)
export function buildChangeover(node) {
  return decal('znak_przestawiacz', node, wym(node, [0.24, 0.06]), (ctx, w, h, k, p) => {
    const z = p.dane?.hamulec ?? {};
    ctx.fillStyle = BLACK;
    const l = z.prozny_t ? `${num(z.prozny_t, 0)} t` : 'próżny';
    const r = z.ladowny_t ? `${num(z.ladowny_t, 0)} t` : 'ładowny';
    fitText(ctx, l, w * 0.25, h * 0.55, w * 0.42, h * 0.6);
    fitText(ctx, r, w * 0.75, h * 0.55, w * 0.42, h * 0.6);
    ctx.fillRect(w / 2 - 1, h * 0.15, 2, h * 0.7);
  });
}

// Hamulec ręczny: symbol koła ręcznego (obsługa z ziemi – w czerwonej ramce)
export function buildHandbrakeSign(node) {
  return decal('znak_hamulec_reczny', node, wym(node, [0.2, 0.2]), (ctx, w, h, k, p) => {
    const c = fg(p), lw = Math.max(2, 0.012 * k);
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.32;
    if (p.z_ziemi) frame(ctx, 0, 0, w, h, lw, '#c0281e');
    ctx.strokeStyle = c; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
  });
}

// Miejsce podnoszenia wagonu (znak przy punkcie podnoszenia na ostojnicy)
export function buildLiftSign(node) {
  return decal('znak_podnoszenie', node, wym(node, [0.18, 0.16]), (ctx, w, h, k, p) => {
    const c = fg(p);
    ctx.fillStyle = c;
    // trójkąt (grot w dół) nad poziomą belką – schemat miejsca przyłożenia podnośnika
    const lw = Math.max(3, 0.02 * k);
    ctx.fillRect(w * 0.1, h * 0.72, w * 0.8, lw);
    ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.66); ctx.lineTo(w * 0.22, h * 0.1); ctx.lineTo(w * 0.78, h * 0.1); ctx.closePath(); ctx.fill();
  });
}

// Ostrzeżenie przed siecią trakcyjną (żółty trójkąt z czarną strzałką-błyskawicą)
export function buildOverheadWarning(node) {
  return decal('znak_siec', node, wym(node, [0.2, 0.18]), (ctx, w, h, k) => {
    const lw = Math.max(3, 0.012 * k);
    ctx.beginPath(); ctx.moveTo(w / 2, lw); ctx.lineTo(w - lw, h - lw); ctx.lineTo(lw, h - lw); ctx.closePath();
    ctx.fillStyle = '#f2c200'; ctx.fill();
    ctx.strokeStyle = BLACK; ctx.lineWidth = lw; ctx.stroke();
    // strzałka zygzakiem w dół
    ctx.fillStyle = BLACK;
    ctx.beginPath();
    ctx.moveTo(w * 0.55, h * 0.3); ctx.lineTo(w * 0.42, h * 0.6); ctx.lineTo(w * 0.52, h * 0.6);
    ctx.lineTo(w * 0.45, h * 0.86); ctx.lineTo(w * 0.62, h * 0.52); ctx.lineTo(w * 0.52, h * 0.52); ctx.lineTo(w * 0.6, h * 0.3);
    ctx.closePath(); ctx.fill();
  });
}

// Numer zestawu kołowego (nad maźnicą, na ostojnicy)
export function buildWheelsetNo(node) {
  return decal('znak_numer_zestawu', node, wym(node, [0.11, 0.11]), (ctx, w, h, k, p) => {
    ctx.fillStyle = fg(p);
    frame(ctx, 0, 0, w, h, Math.max(2, 0.007 * k), fg(p));
    fitText(ctx, String(p.nr ?? ''), w / 2, h * 0.55, w * 0.8, h * 0.75);
  });
}

// Znak kontroli obwodziny („obwodzina skontrolowana” + data i kod zakładu) – praktyka serwisu
export function buildRimCheck(node) {
  return decal('znak_obwodzina', node, wym(node, [0.36, 0.2]), (ctx, w, h, k, p) => {
    const o = p.dane?.obwodzina ?? {};
    ctx.fillStyle = fg(p);
    fitText(ctx, 'OBWODZINA', w / 2, h * 0.18, w * 0.95, h * 0.26);
    fitText(ctx, 'SKONTROLOWANA', w / 2, h * 0.47, w * 0.95, h * 0.26);
    fitText(ctx, [o.data, o.zaklad].filter(Boolean).join('  '), w / 2, h * 0.8, w * 0.9, h * 0.26);
  });
}

// Etykieta GCU w uchwycie (np. K – niebieska, M – biała, I – żółta, R1 – biało-czerwona)
const LABEL = { K: '#2d5fb3', M: '#f1f0ea', I: '#e9c529', R1: '#f1f0ea', U: '#f1f0ea' };
export function buildServiceLabel(node) {
  return decal('naklejka_serwisowa', node, wym(node, [0.16, 0.22]), (ctx, w, h, k, p) => {
    const e = p.etykieta ?? 'K';
    // uchwyt (ramka) i karta
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(0, 0, w, h);
    const m = w * 0.04;
    ctx.fillStyle = LABEL[e] ?? '#f1f0ea'; ctx.fillRect(m, m, w - 2 * m, h - 2 * m);
    if (e === 'R1') { ctx.fillStyle = '#c0281e'; ctx.fillRect(m, h * 0.55, w - 2 * m, h * 0.08); }
    const ink = e === 'K' ? WHITE : BLACK;
    ctx.fillStyle = ink;
    fitText(ctx, e, w / 2, h * 0.24, w * 0.6, h * 0.26);
    // linie formularza (do wpisania kodu usterki i daty) – bez treści
    ctx.fillRect(w * 0.15, h * 0.48, w * 0.7, Math.max(1, h * 0.008));
    ctx.fillRect(w * 0.15, h * 0.7, w * 0.7, Math.max(1, h * 0.008));
    ctx.fillRect(w * 0.15, h * 0.85, w * 0.45, Math.max(1, h * 0.008));
  });
}

export const markingBuilders = {
  oznakowanie: buildMarkings,
  znak_evn: buildEVN,
  znak_tabela_obciazen: buildLoadTable,
  znak_tara: buildTare,
  znak_dlugosc: buildLength,
  znak_utrzymanie: buildMaintenance,
  znak_kontrolny: buildNextDue,
  znak_hamulec: buildBrakeType,
  znak_wstawki: buildBlocks,
  znak_przestawiacz: buildChangeover,
  znak_hamulec_reczny: buildHandbrakeSign,
  znak_podnoszenie: buildLiftSign,
  znak_siec: buildOverheadWarning,
  znak_numer_zestawu: buildWheelsetNo,
  znak_obwodzina: buildRimCheck,
  naklejka_serwisowa: buildServiceLabel,
};

// Typy znaków (do trybu „Oznakowanie” – rozpoznawanie części-znaków)
export const MARKING_TYPES = new Set(Object.keys(markingBuilders).filter((t) => t !== 'oznakowanie'));
