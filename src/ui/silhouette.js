// Schematyczna sylwetka wagonu z boku (miniatura na karcie wyboru), rysowana w SVG.
// Wszystkie wagony w tej samej skali (pole widoku 27,6 m), więc widać różnice długości.
// Układ: x wzdłuż wagonu w metrach (0 = środek), y w górę od główki szyny (w SVG odwrócone).
// Długość, rozstaw czopów (albo osi – wagony dwuosiowe) i wysokość (jeśli jest) pochodzą z data/wagons.json.
// Pozostałe wymiary sylwetki są SZACUNKOWE – to tylko rysunek poglądowy, nie rysunek techniczny.
const NS = 'http://www.w3.org/2000/svg';

const VIEW_W = 35.2;      // szerokość pola widoku [m] (najdłuższy wagon: Sdggmrs 34,2 m)
const VIEW_TOP = 4.4;     // wysokość pola widoku [m]
const BUFFER = 0.62;      // długość zderzaka – SZACUNKOWE (jak w modelach 3D)
const AXLE_HALF = 0.9;    // pół rozstawu osi wózka Y25 (1 800 mm)
const WHEEL_R = 0.46;     // promień koła (Ø920 mm)

export function silhouette(w) {
  const L = (w.dlugosc_mm ?? 14000) / 1000;
  const hf = L / 2 - BUFFER;                 // lico belki czołowej
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'sil');
  svg.setAttribute('viewBox', `${-VIEW_W / 2} ${-VIEW_TOP} ${VIEW_W} ${VIEW_TOP + 0.15}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
  svg.setAttribute('aria-hidden', 'true');

  const add = (tag, attrs, cls = 'b') => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === 'number' ? +v.toFixed(3) : v);
    e.setAttribute('class', cls);
    e.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(e);
    return e;
  };
  // prostokąt od (x1, y1) do (x2, y2) w metrach, y w górę
  const rect = (x1, y1, x2, y2, cls) => add('rect', { x: Math.min(x1, x2), y: -Math.max(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }, cls);
  const line = (x1, y1, x2, y2, cls = 'l') => add('line', { x1, y1: -y1, x2, y2: -y2 }, cls);
  const poly = (pts, cls) => add('polygon', { points: pts.map(([x, y]) => `${+x.toFixed(3)},${+(-y).toFixed(3)}`).join(' ') }, cls);

  // szyna
  line(-VIEW_W / 2, 0, VIEW_W / 2, 0, 'r');

  // położenie wózków
  const kind = w.sylwetka;
  // czopy_mm – jawna lista położeń czopów (np. dwa człony na czterech wózkach – Hccrrs)
  // wagon dwuosiowy (rozstaw_osi_mm): zamiast czopów wózków – położenia osi (rysunek pudła jak dla wózków)
  const twoAxle = w.osie === 2;
  const ra = (w.rozstaw_osi_mm ?? 8000) / 2000; // bez danych – 8 m (SZACUNKOWE, tylko rysunek)
  const bogies = twoAxle ? [-ra, ra]
    : w.czopy_mm ? w.czopy_mm.map((x) => x / 1000)
    : kind === 'przegubowa' || kind === 'kieszeniowa'
      ? [-(w.czop_przegub_mm ?? 10395) / 1000, 0, (w.czop_przegub_mm ?? 10395) / 1000]
      : [-(w.rozstaw_czopow_mm ?? 9000) / 2000, (w.rozstaw_czopow_mm ?? 9000) / 2000];

  // zderzaki na obu czołach (wysokość osi ok. 1,06 m – SZACUNKOWE)
  for (const s of [-1, 1]) {
    rect(s * hf, 0.98, s * (hf + BUFFER - 0.08), 1.14);
    rect(s * (hf + BUFFER - 0.08), 0.92, s * (hf + BUFFER), 1.2);
  }

  // nadwozie zależnie od rodzaju wagonu (wysokości SZACUNKOWE, chyba że podano wysokosc_mm)
  if (kind === 'weglarka') {
    const floor = 1.2, top = (w.wysokosc_mm ?? 3250) / 1000;
    rect(-hf, floor - 0.35, hf, floor);                       // ostoja
    rect(-hf + 0.05, floor, hf - 0.05, top);                  // pudło
    line(-hf + 0.05, top - 0.13, hf - 0.05, top - 0.13);      // pas górny
    const dx = L * 0.145, dw = 0.9;                           // drzwi dwuskrzydłowe
    for (const s of [-1, 1]) {
      rect(s * dx - dw, floor + 0.05, s * dx + dw, top - 0.15, 'd');
      line(s * dx, floor + 0.05, s * dx, top - 0.15);
    }
    for (let x = -hf + 1; x < hf - 0.5; x += 1.05) {          // słupki
      if (Math.abs(Math.abs(x) - dx) > dw + 0.1) line(x, floor, x, top - 0.13);
    }
  } else if (kind === 'samowyladowczy') {
    const H = (w.wysokosc_mm ?? 3975) / 1000;
    rect(-hf, 0.95, hf, 1.25);                                // ostoja z pomostami
    poly([[-(hf - 1.9), 1.0], [hf - 1.9, 1.0], [hf - 0.45, H - 0.7], [hf - 0.45, H],
      [-(hf - 0.45), H], [-(hf - 0.45), H - 0.7]]);           // pudło z pochyłymi czołami
    line(-(hf - 0.45), H - 0.12, hf - 0.45, H - 0.12);        // pas górny
    const k = 2;                                              // klapy boczne: po 2 na stronę (Fals, Falns)
    const fw = (2 * (hf - 2.4)) / k;
    for (let i = 0; i < k; i++) {
      const x0 = -(hf - 2.4) + i * fw;
      rect(x0 + 0.1, 1.15, x0 + fw - 0.1, 1.9, 'd');
    }
  } else if (kind === 'platforma') {
    const floor = 1.25;
    poly([[-hf, floor], [hf, floor], [hf, floor - 0.3], [bogies[1] + 1.3, floor - 0.3],
      [bogies[1] - 1.6, floor - 0.6], [bogies[0] + 1.6, floor - 0.6], [bogies[0] - 1.3, floor - 0.3], [-hf, floor - 0.3]]);
    rect(-hf + 0.1, floor, hf - 0.1, floor + 0.5, 'd');       // opuszczane burty
    const n = 9, bw = (2 * hf - 0.2) / n;
    for (let i = 1; i < n; i++) line(-hf + 0.1 + i * bw, floor, -hf + 0.1 + i * bw, floor + 0.5);
    for (let i = 0; i < 8; i++) {                             // kłonice
      const x = -hf + 0.6 + i * ((2 * hf - 1.2) / 7);
      line(x, floor + 0.5, x, floor + 1.05, 'k');
    }
  } else if (kind === 'platforma_klonice') {
    // platforma z kłonicami, bez burt bocznych (Rs, Rgns): niskie burty czołowe, 8 kłonic na stronę
    const floor = 1.25;
    poly([[-hf, floor], [hf, floor], [hf, floor - 0.3], [bogies[1] + 1.3, floor - 0.3],
      [bogies[1] - 1.6, floor - 0.6], [bogies[0] + 1.6, floor - 0.6], [bogies[0] - 1.3, floor - 0.3], [-hf, floor - 0.3]]);
    for (const s of [-1, 1]) rect(s * (hf - 0.05), floor, s * (hf - 0.2), floor + 0.45, 'd'); // burty czołowe
    for (let i = 0; i < 8; i++) {                             // kłonice
      const x = -hf + 0.9 + i * ((2 * hf - 1.8) / 7);
      line(x, floor, x, floor + 1.0, 'k');
    }
  } else if (kind === 'kontenerowa') {
    const top = 1.16;
    poly([[-hf, top], [hf, top], [hf, top - 0.3], [bogies[1] + 1.3, top - 0.3],
      [bogies[1] - 1.6, top - 0.75], [bogies[0] + 1.6, top - 0.75], [bogies[0] - 1.3, top - 0.3], [-hf, top - 0.3]]);
    for (const x of [-hf + 0.3, -3.05, 3.05, hf - 0.3]) rect(x - 0.1, top, x + 0.1, top + 0.1); // zaczepy
  } else if (kind === 'przegubowa') {
    const top = 1.16, j = 0.35;                               // przerwa na przegub
    for (const s of [-1, 1]) {
      const a = s * hf, b = s * j, p = bogies[s < 0 ? 0 : 2];
      const mid1 = p + (b - p) * 0.2, mid2 = p + (b - p) * 0.8;
      poly([[a, top], [b, top], [b, top - 0.3], [mid2, top - 0.65], [mid1, top - 0.65], [p - s * 1.3, top - 0.3], [a, top - 0.3]]);
    }
    rect(-j, top - 0.28, j, top - 0.08, 'd');                 // przegub
  } else if (kind === 'kieszeniowa') {
    // wagon kieszeniowy przegubowy: ostojnice wysokie nad wózkami, kieszeń nisko między wózkami,
    // podpory siodłowe nad wózkami skrajnymi
    const top = 1.155, j = 0.35;
    for (const s of [-1, 1]) {
      const a = s * hf, b = s * j, p = bogies[s < 0 ? 0 : 2];
      const k0 = p - s * 1.6, k1 = s * 1.6;                  // zakres kieszeni
      poly([[a, top], [b, top], [b, top - 0.3], [k1 + s * 0.6, top - 0.3], [k1, 0.27], [k0, 0.27], [k0 - s * 0.6, top - 0.3], [a, top - 0.3]]);
      rect(p - 0.25, top, p + 0.25, top + 0.12, 'd');        // podpora siodłowa
    }
    rect(-j, top - 0.28, j, top - 0.08, 'd');                 // przegub
  } else if (kind === 'kryty_dwupoziomowy') {
    // kryty dwupoziomowy do samochodów: dwa człony, pokład dolny obniżony między wózkami, dach łukowy
    const H = (w.wysokosc_mm ?? 4291) / 1000, j = 0.32, hi = 1.16, lo = 0.85, eave = H - 0.5;
    for (const s of [-1, 1]) {
      const a = s * hf, b = s * j, [pi, po] = s < 0 ? [bogies[1], bogies[0]] : [bogies[2], bogies[3]];
      poly([[a, hi], [po - s * 1.4, hi], [po - s * 2.0, lo], [pi + s * 2.0, lo], [pi + s * 1.4, hi], [b, hi], [b, hi - 0.3], [a, hi - 0.3]]);
      poly([[a, hi], [a, eave], [a - s * 0.4, H], [b + s * 0.4, H], [b, eave], [b, hi]], 'd');      // pudło
      line(a, 2.55, b, 2.55);                                 // pokład górny
    }
  } else if (kind === 'lejowy') {
    // wagon lejowy z wyładunkiem sterowanym: pudło z pochyłymi czołami, leje i zsuwnie pod spodem
    const H = (w.wysokosc_mm ?? 3600) / 1000, ft = 1.05;
    rect(-hf, ft - 0.25, hf, ft);                             // ostoja
    poly([[-(hf - 0.35), H], [hf - 0.35, H], [hf - 0.35, H - 0.6], [bogies[1] - 1.1, ft + 0.15],
      [bogies[0] + 1.1, ft + 0.15], [-(hf - 0.35), H - 0.6]]);
    line(-(hf - 0.35), H - 0.1, hf - 0.35, H - 0.1);          // pas górny
    const n = 3, span = bogies[1] - bogies[0] - 2.6;           // zsuwnie między wózkami
    for (let i = 0; i < n; i++) {
      const x = bogies[0] + 1.3 + span * (i + 0.5) / n;
      poly([[x - 0.35, ft - 0.25], [x + 0.35, ft - 0.25], [x + 0.2, ft - 0.6], [x - 0.2, ft - 0.6]], 'd');
    }
  } else if (kind === 'sciany_przesuwne') {
    // wagon kryty ze ścianami przesuwnymi: dwie ściany na stronę (podział w środku), dach łukowy
    const floor = 1.2, H = (w.wysokosc_mm ?? 4265) / 1000, eave = H - 0.45;
    rect(-hf, floor - 0.3, hf, floor);                        // ostoja
    for (const s of [-1, 1]) rect(s * (hf - 0.05), floor, s * (hf - 0.3), eave); // ściany czołowe
    for (const s of [-1, 1]) rect(0, floor + 0.02, s * (hf - 0.3), eave - 0.05, 'd'); // ściany przesuwne
    for (let x = -(hf - 0.3) + 0.6; x < hf - 0.5; x += 0.6) if (Math.abs(x) > 0.2) line(x, floor + 0.1, x, eave - 0.12);
    poly([[-(hf - 0.05), eave], [hf - 0.05, eave], [hf - 0.6, H], [-(hf - 0.6), H]]); // dach
  } else if (kind === 'dach_wahliwy') {
    // wagon kryty lejowy z dachem wahliwym: pudło z pochyłymi czołami, garb dachu, zsuwnie po bokach
    const H = (w.wysokosc_mm ?? 4260) / 1000, ft = 1.05, top = H - 0.3;
    rect(-hf, ft - 0.25, hf, ft);                             // ostoja z pomostami
    poly([[-(hf - 0.9), top], [hf - 0.9, top], [hf - 0.9, top - 0.6], [bogies[1] - 0.9, ft + 0.2],
      [bogies[0] + 0.9, ft + 0.2], [-(hf - 0.9), top - 0.6]]);
    rect(-(hf - 1.0), top, hf - 1.0, H, 'd');                 // dach wahliwy
    const n = 4, span = bogies[1] - bogies[0] - 2.2;           // zsuwnie boczne między wózkami
    for (let i = 0; i < n; i++) {
      const x = bogies[0] + 1.1 + span * (i + 0.5) / n;
      poly([[x - 0.3, ft + 0.15], [x + 0.3, ft + 0.15], [x + 0.2, 0.72], [x - 0.2, 0.72]], 'd');
    }
  } else if (kind === 'kryty') {
    // wagon kryty: pudło ze ścianami z blachy, drzwi przesuwne w środku, dach łukowy, klapy wentylacyjne
    const floor = 1.2, H = (w.wysokosc_mm ?? 4000) / 1000, eave = H - 0.35;
    rect(-hf, floor - 0.3, hf, floor);                        // ostoja
    rect(-(hf - 0.05), floor, hf - 0.05, eave);               // pudło
    rect(-1.25, floor + 0.02, 1.25, floor + 2.2, 'd');        // drzwi przesuwne
    line(1.25, floor + 2.35, 3.9, floor + 2.35);              // prowadnica górna
    for (const x of [-(hf - 0.9), hf - 0.9]) rect(x - 0.3, eave - 0.6, x + 0.3, eave - 0.2, 'd'); // klapy wentylacyjne
    poly([[-(hf - 0.05), eave], [hf - 0.05, eave], [hf - 0.5, H], [-(hf - 0.5), H]]); // dach
  } else if (kind === 'plandeka' || kind === 'pokrywy') {
    // platforma z osłoną: plandeka na łukach (pionowe linie łuków) albo pokrywy teleskopowe (stopnie)
    const floor = 1.23, H = (w.wysokosc_mm ?? 4250) / 1000;
    rect(-hf, floor - 0.35, hf, floor);                       // ostoja
    for (const s of [-1, 1]) rect(s * (hf - 0.05), floor, s * (hf - 0.2), H - 0.35); // ściany czołowe
    const x0 = -(hf - 0.2), x1 = hf - 0.2;
    if (kind === 'plandeka') {
      rect(x0, floor + 0.05, x1, H - 0.05);
      for (let x = x0 + 0.95; x < x1 - 0.3; x += 0.95) line(x, floor + 0.05, x, H - 0.05);
    } else {
      const seg = (x1 - x0) / 3;
      for (let i = 0; i < 3; i++) {
        const d = i === 1 ? 0 : 0.08;                         // środkowa mniejsza, skrajne wjeżdżają na nią
        rect(x0 + i * seg, floor + 0.05 - d, x0 + (i + 1) * seg, H - 0.12 + d);
      }
    }
  }

  // wagon dwuosiowy: koła z resorem piórowym nad maźnicą
  if (twoAxle) {
    for (const x of bogies) {
      add('circle', { cx: x, cy: -WHEEL_R, r: WHEEL_R }, 'w');
      rect(x - 0.6, 0.66, x + 0.6, 0.78);
    }
    return svg;
  }
  // wózki Y25: rama + dwa koła
  for (const x of bogies) {
    rect(x - 1.25, 0.5, x + 1.25, 0.82);
    for (const s of [-1, 1]) add('circle', { cx: x + s * AXLE_HALF, cy: -WHEEL_R, r: WHEEL_R }, 'w');
  }
  return svg;
}
