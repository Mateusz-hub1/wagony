// Numer wagonu EVN (European Vehicle Number) – obliczenia bez przeglądarki (działa też w Node).
// Źródło zasad: decyzja Komisji 2007/756/WE, Dodatek 6 (tekst skonsolidowany 15.11.2018):
//   cz. 0 – budowa numeru (12 cyfr), cz. 3 – cyfra kontrolna, cz. 4 – kody krajów,
//   cz. 6 – cyfry 1–2 wagonów, cz. 9 – cyfry 5–8 (tabele ERA), cz. 12 – oznaczenia literowe.
// Tabele kodów są w data/components/evn_kody.json (dane, nie kod).

// Same cyfry z tekstu (spacje, myślniki i kropki są pomijane)
export const digitsOf = (s) => String(s ?? '').replace(/\D/g, '');

// Cyfra kontrolna dla 11 cyfr (Dodatek 6, cz. 3): licząc od prawej, cyfry na pozycjach
// nieparzystych mnożymy przez 2, parzyste bierzemy wprost; sumujemy CYFRY wyników;
// cyfra kontrolna = dopełnienie cyfry jedności sumy do 10 (dla 0 – zero).
export function checkDigit(eleven) {
  const d = digitsOf(eleven);
  if (d.length !== 11) return null;
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    const fromRight = 11 - i;                    // pozycja liczona od prawej (1 = ostatnia)
    let v = Number(d[i]) * (fromRight % 2 === 1 ? 2 : 1);
    sum += v > 9 ? v - 9 : v;                    // suma cyfr iloczynu (np. 16 → 1 + 6)
  }
  return (10 - (sum % 10)) % 10;
}

// Zapis numeru jak na wagonie: "31 51 5300 123-4"
export function formatEVN(s) {
  const d = digitsOf(s);
  if (d.length !== 12) return String(s ?? '');
  return `${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, 8)} ${d.slice(8, 11)}-${d[11]}`;
}

// Poprawny numer: 12 cyfr i zgodna cyfra kontrolna
export function isValidEVN(s) {
  const d = digitsOf(s);
  return d.length === 12 && checkDigit(d.slice(0, 11)) === Number(d[11]);
}

// Znaczenie cyfr 1–2 wagonu (Dodatek 6, cz. 6 oraz dokument objaśniający OTIF TECH-24028).
// Zwraca { grupa, osie, rozstaw } – teksty po polsku.
export function interopOf(two, kody) {
  const [a, b] = [Number(two[0]), Number(two[1])];
  const g = kody.interoperacyjnosc;
  const first = g.pierwsza_cyfra[String(a)];
  const second = g.druga_cyfra[String(b)];
  return { pierwsza: first ?? null, druga: second ?? null, wagon: !!first };
}

// Oznaczenie literowe z cyfr 5–8 (tabele ERA, Dodatek 6 cz. 9):
// cyfra 5 = kategoria (arkusz), cyfra 6 = kolumna, cyfry 7–8 = wiersz.
export function lettersOf(four, kody) {
  const cat = kody.kategorie[four[0]];
  if (!cat) return null;
  const col = four[1], row = four.slice(2, 4);
  const letter = cat.kolumny_kategorii?.[col] ?? cat.kategoria;
  const cell = cat.tabela?.[col]?.[row] ?? null;
  const nazwa = kody.nazwy_kategorii?.[letter] ?? null;
  if (!cell) return { kategoria: letter, nazwa, litery: null, przypisy: [] };
  const m = cell.match(/^([a-z°]+)((?:\s*\(\d+\))*)$/);
  const litery = m ? m[1] : cell;
  const przypisy = [...(m?.[2] ?? '').matchAll(/\((\d+)\)/g)].map((x) => cat.przypisy?.[x[1]] ?? `przypis (${x[1]})`);
  return { kategoria: letter, nazwa, litery: litery === '°' ? null : litery, zarezerwowane: litery === '°', przypisy };
}

// Rozbicie liter indeksowych na pojedyncze oznaczenia, np. "aos" → ["a","o","s"], "ggrss" → ["gg","r","ss"]
export function splitIndexLetters(s) {
  return (String(s ?? '').match(/(.)\1*/g) ?? []);
}

// Pełne rozpisanie numeru. Zwraca { cyfry, poprawny, kontrolna, oczekiwana, pola: [...] }.
// pola: [{ zakres: "1–2", wartosc: "31", tytul, opis: [teksty] }]
export function decodeEVN(input, kody) {
  const d = digitsOf(input);
  const out = { cyfry: d, kompletny: d.length === 12, poprawny: false, oczekiwana: null, pola: [], seria: null };
  if (d.length < 11) return out;
  out.oczekiwana = checkDigit(d.slice(0, 11));
  out.poprawny = d.length === 12 && out.oczekiwana === Number(d[11]);

  const io = interopOf(d.slice(0, 2), kody);
  out.pola.push({
    zakres: '1–2', wartosc: d.slice(0, 2), tytul: 'Zdolność do interoperacyjności i rodzaj pojazdu',
    opis: io.wagon ? [io.pierwsza, io.druga].filter(Boolean)
      : ['To nie jest kod wagonu towarowego (wagony: pierwsza cyfra 0–4 albo 8). Dekoder rozpisuje tylko wagony towarowe.'],
  });

  const kraj = kody.kraje[d.slice(2, 4)];
  out.pola.push({
    zakres: '3–4', wartosc: d.slice(2, 4), tytul: 'Kraj rejestracji',
    opis: [kraj ? `${kraj.nazwa} (skrót na wagonie: ${kraj.skrot})` : 'Kod nieznany w tabeli (Dodatek 6, cz. 4).'],
  });

  if (io.wagon) {
    const l = lettersOf(d.slice(4, 8), kody);
    const opis = [];
    if (l) {
      opis.push(`Cyfra 5 = ${d[4]}: kategoria ${l.kategoria}${l.nazwa ? ` – ${l.nazwa}` : ''}.`);
      if (l.litery) {
        const seria = `${l.kategoria}${l.litery}`;
        out.seria = seria;
        opis.push(`Cyfry 6–8 = ${d.slice(5, 8)}: litery indeksowe „${l.litery}” – oznaczenie serii ${seria}.`);
        for (const x of splitIndexLetters(l.litery)) {
          const t = kody.litery?.[l.kategoria]?.[x] ?? kody.litery?._wspolne?.[x];
          if (t) opis.push(`${x} – ${t}`);
        }
        for (const p of l.przypisy) opis.push(`Uwaga z tabeli ERA: ${p}`);
      } else if (l.zarezerwowane) {
        opis.push('Kod oznaczony w tabeli ERA symbolem „°” (bez przypisanych liter indeksowych).');
      } else {
        opis.push('Brak takiego kodu w tabeli ERA (Dodatek 6, cz. 9) – sprawdź numer.');
      }
    }
    out.pola.push({ zakres: '5–8', wartosc: d.slice(4, 8), tytul: 'Cechy techniczne (kategoria i litery indeksowe)', opis });
  } else {
    out.pola.push({ zakres: '5–8', wartosc: d.slice(4, 8), tytul: 'Cechy techniczne', opis: ['Znaczenie zależy od rodzaju pojazdu – poza zakresem dekodera.'] });
  }

  out.pola.push({ zakres: '9–11', wartosc: d.slice(8, 11), tytul: 'Numer kolejny', opis: ['Numer wagonu w serii (nadaje go rejestrujący).'] });
  if (d.length === 12) {
    out.pola.push({
      zakres: '12', wartosc: d[11], tytul: 'Cyfra kontrolna',
      opis: [out.poprawny ? 'Zgodna z obliczeniem – numer poprawny.'
        : `Niezgodna: dla pierwszych 11 cyfr cyfra kontrolna powinna wynosić ${out.oczekiwana}.`],
    });
  }
  return out;
}
