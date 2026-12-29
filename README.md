# Atlas budowy wagonów towarowych

[![Sprawdzenie danych](https://github.com/Mateusz-hub1/wagony/actions/workflows/sprawdzenie.yml/badge.svg)](https://github.com/Mateusz-hub1/wagony/actions/workflows/sprawdzenie.yml)

Interaktywna strona do nauki i sprawdzania budowy wagonów towarowych (węglarki, wagony samowyładowcze, platformy). Wybierasz typ wagonu, a potem klikasz jego części w widoku 3D i rozkładasz je coraz głębiej, aż do pojedynczych elementów, np. wagon › wózek Y25 › zestaw kołowy › maźnica › łożysko. Przy każdej części jest opis: do czego służy, z czego się składa, typowe uszkodzenia, wymiary graniczne i przepisy.

Strona jest przeznaczona dla pracowników biurowych serwisu naprawy wagonów – na komputer z myszką (Chrome lub Edge), działa też na telefonie (iPhone, Android, pionowo i poziomo).

**Strona:** https://mateusz-hub1.github.io/wagony/

![Ekran wyboru wagonu](docs/img/wybor.jpg)

![Wagon Eaos w widoku 3D z kartą części (zaznaczony wózek Y25)](docs/img/eaos.jpg)

![Rozłożona maźnica ze zdjętą pokrywą – widać łożysko](docs/img/maznica.jpg)

## Wagony

| Seria | Rodzaj |
|---|---|
| Eaos | węglarka czteroosiowa na wózkach Y25 |
| Eanos | węglarka czteroosiowa, długa (15,74 m) |
| Fals | wagon samowyładowczy z dnem siodłowym i klapami bocznymi |
| Falns | wagon samowyładowczy z dwiema komorami i klapami bocznymi, napęd hydrauliczny |
| Res | platforma z opuszczanymi burtami i kłonicami |
| Sgs | platforma do kontenerów (do 60 stóp), zaczepy stałe i składane |
| Sggrss | wagon przegubowy do kontenerów: dwa człony na trzech wózkach Y25 |
| Eas | węglarka czteroosiowa z uchylnymi ścianami czołowymi (wywrót przez czoło) |
| Rs | platforma z kłonicami obrotowymi i opuszczanymi burtami czołowymi, bez burt bocznych |
| Rgns | platforma z kłonicami obrotowymi, burtami czołowymi i zaczepami do kontenerów |
| Sgnss | platforma szkieletowa do kontenerów i nadwozi wymiennych 60 stóp, do 120 km/h |
| Facns | wagon samowyładowczy do kruszyw z wyładunkiem sterowanym (zasuwy obrotowe, zsuwnie) |
| Faccpp | wagon samowyładowczy do tłucznia z dozowanym wysypem na tor (zsuwnie środkowe i boczne) |
| Rils | platforma z przesuwną plandeką na łukach i stałymi ścianami czołowymi |
| Shimmns | wagon do kręgów blachy z korytami i pokrywami teleskopowymi |
| Sggmrss | wagon przegubowy 90 stóp do kontenerów: dwa człony 45 stóp na trzech wózkach Y25 |
| Habbiins | wagon kryty ze ścianami przesuwnymi i przegrodami ładunkowymi |
| Tadns | wagon kryty lejowy z dachem wahliwym i wyładunkiem bocznym przez zsuwnie |
| Sdggmrs | wagon przegubowy kieszeniowy do naczep (T3000): dwa człony na trzech wózkach Y25 |
| Hccrrs | kryta dwupoziomowa jednostka do samochodów: dwa człony na czterech wózkach (wersja typowa na Y25) |
| Es | węglarka dwuosiowa (wersja typowa UIC 571-1) |
| Fcs | wagon samowyładowczy dwuosiowy z wyładunkiem bocznym dozowanym |
| Kbs | platforma dwuosiowa z kłonicami i opuszczanymi burtami |
| Lgs | wagon dwuosiowy do kontenerów (2 × 20 ft albo 1 × 40 ft) |
| Gbs | wagon kryty dwuosiowy z drzwiami przesuwnymi (wersja typowa UIC 571-1) |
| Hbbins | wagon kryty dwuosiowy ze ścianami przesuwnymi, do palet |

Wspólne podzespoły (wózek Y25, urządzenia cięgłowo-zderzakowe, hamulec zespolony, przegub, układ wyładunku z zsuwniami i zamknięciami, uchylna ściana czołowa, osłony przesuwne – plandeka i pokrywy teleskopowe, ściany przesuwne, dach wahliwy, koryta na kręgi, kieszeń na koła naczepy z podporą siodłową, pokłady z najazdami, drzwi czołowe, sprzęg stały członów, oznakowanie) są zbudowane raz i użyte we wszystkich wagonach.

## Funkcje

- obrót, przybliżanie i przesuwanie widoku myszką; kostka orientacji (PRZÓD, TYŁ, BOK L, BOK P, GÓRA) ustawia kamerę na wprost wybranej strony,
- podświetlanie części po najechaniu, kliknięcie otwiera kartę części (nazwa, ID, status, sekcje zwijane, wymiary graniczne i przepisy w tabelkach, kody GCU jako znaczniki),
- rozkładanie (dwuklik albo przycisk „Rozłóż”) z płynną animacją – poziom po poziomie,
- ścieżka nawigacji (np. Eaos › Wózek Y25 › Zestaw kołowy › Maźnica) z cofaniem,
- drzewo części w bocznym panelu, zsynchronizowane z widokiem 3D,
- ukrywanie części i „Tylko ta”, zdejmowanie elementów (np. pokrywy maźnicy, sworznia przegubu) i otwieranie klap,
- **wyszukiwarka części** w pasku górnym (klawisz F): po nazwie polskiej, angielskiej i ID, także bez polskich znaków („maznica”); wybór przechodzi do części,
- **oznakowanie wagonu** (przycisk „Oznakowanie” albo klawisz O): numer EVN z oznaczeniem kraju i posiadacza, tabela granic obciążenia, tara, długość ze zderzakami, raster utrzymania, znaki hamulca, punkty podnoszenia, numery zestawów kołowych, etykiety GCU i inne – każdy znak to osobna część z opisem (co oznacza, gdzie i jak się go nanosi, przepisy); tryb wyróżnia wszystkie znaki i pokazuje ich listę, kliknięcie ustawia kamerę na wprost znaku. Numery, posiadacz (`PL-XATL`), kody zakładów i daty na modelach są fikcyjne (napis WZÓR),
- **dekoder numeru wagonu** (przycisk # w pasku górnym, na ekranie wyboru i „Rozpisz ten numer” w karcie znaku): 12 cyfr EVN rozpisanych wg TSI / UIC 438 (interoperacyjność, kraj, kategoria i litery serii z tabel ERA, numer kolejny) i sprawdzenie cyfry kontrolnej; liczone tylko w przeglądarce, nic nie jest wysyłane,
- **link do części**: adres strony pokazuje bieżącą część, np. `#eaos/wozek_1/zestaw_1/maznica_1`, a przycisk „Kopiuj link” w karcie kopiuje go do schowka; stare linki (`#eaos`) działają,
- motyw ciemny (domyślny) albo jasny – przycisk ◐ w pasku górnym, wybór jest zapamiętany,
- pasek statusu: wagon, zaznaczona część, liczba części, tryb (złożony / rozłożony / izolacja / ukryte),
- na telefonie: widok 3D na cały ekran, drzewo części w menu ☰, opis w karcie wysuwanej od dołu, wyszukiwarka pod lupą, przycisk „Wstecz”; jeden palec obraca, dwa palce przybliżają i przesuwają, dotknięcie zaznacza, podwójne dotknięcie rozkłada.

### Skróty klawiszowe

| Klawisz | Działanie |
|---|---|
| F | szukaj części |
| Esc | poziom wyżej (w polu wyszukiwania: zamknij listę) |
| E / C | rozłóż / złóż |
| H | ukryj zaznaczoną część |
| I | pokaż tylko zaznaczoną część |
| A | pokaż wszystko |
| X | zdejmij / załóż (otwórz / zamknij) |
| O | tryb „Oznakowanie” (lista znaków) |
| R | reset widoku |

## Uruchomienie lokalne

Strona nie wymaga instalacji ani budowania. W katalogu projektu:

```
python3 -m http.server 8000 --bind 127.0.0.1
```

i w przeglądarce: http://localhost:8000

Lokalnie stopka i okno „O projekcie” pokazują „wersja robocza” – datę wersji wpisuje dopiero publikacja.

## Publikacja

Strona jest publikowana na GitHub Pages przez GitHub Actions (`.github/workflows/publikacja.yml`, źródło Pages w ustawieniach repozytorium: „GitHub Actions”) przy każdym pushu na `main`. Workflow najpierw uruchamia `node tools/check-data.mjs`, potem dopisuje do `data/wersja.json` pole `wersja` z datą ostatniego commita i publikuje katalog. W repozytorium `data/wersja.json` ma tylko autora i datę powstania – pola `wersja` nie wpisuje się ręcznie (check-data to sprawdza).

## Sprawdzenie danych

Przed commitem (i automatycznie w GitHub Actions przy każdym pushu i pull requeście):

```
node tools/check-data.mjs
```

Skrypt (Node 22 lub nowszy, bez instalowania pakietów i bez przeglądarki) sprawdza: poprawność wszystkich plików JSON, odwołania `ref` i `opis_wspolny`, id części (tylko `a-z`, `0-9`, `_`, bez polskich znaków), zgodność drzewa części z builderami 3D (każda część ma builder, gniazda buildera = id dzieci), brak ścieżek zaczynających się od `/`, skrót importmapy w Content-Security-Policy, brak atrybutów `style="..."` w `index.html`, istnienie każdej użytej ikony w `assets/icons.svg`, rodzaj sylwetki wagonu w `data/wagons.json`, pola `data/wersja.json` oraz oznakowanie: numer EVN z poprawną cyfrą kontrolną i ten sam na wszystkich znakach wagonu, fikcyjny posiadacz, tara i długość zgodne z `data/wagons.json`, istnienie części-nośnika każdego znaku, znak hamulca ręcznego zgodny z wariantem hamulca (obsługiwany z ziemi – czerwona ramka).

Status opisów: plakietka „zweryfikowane” jest widoczna (na karcie części i w wynikach wyszukiwania) tylko przy statusie `"zweryfikowane"`; przy innym statusie nic się nie wyświetla. Po sprawdzeniu opisów całej serii:

```
node tools/check-data.mjs --zweryfikuj eas            # data/eas.json
node tools/check-data.mjs --zweryfikuj components/pudlo   # wspólny podzespół
```

zmienia status wszystkich opisów w pliku (także w `nadpisz`) na „zweryfikowane”, bez zmiany reszty formatowania.

### Kolizje i wygląd modeli

```
tools/overlaps.sh                  # wszystkie wagony (wymaga python3 -m http.server 8000 --bind 127.0.0.1)
tools/overlaps.sh habbiins faccpp  # wybrane
```

Headless Chrome liczy kolizje części (`?debug&overlaps&states=…`, `src/engine/debug.js`): w profilu komputera stan zamknięty, wszystkie części z „Otwórz” otwarte naraz i każda grupa otwierania osobno, w profilu telefonu (`?mobile`) stan zamknięty i wszystko otwarte. Każde uruchomienie ma limit 90 s (`LIMIT=…`); zawieszone jest w tabeli jako „timeout”. Błędy konsoli (`[model]`, `[dane]`, `Uncaught`, `TypeError`) są liczone w ostatniej kolumnie.

```
node tools/fingerprint.mjs > przed.json         # odcisk geometrii wszystkich części
node tools/fingerprint.mjs --diff przed.json    # po zmianie: które części wyglądają inaczej
```

Odcisk (wierzchołki siatek i gniazda każdej części, budowane w Node) pokazuje, że zmiana w kodzie nie zmieniła wyglądu innych wagonów.

Szybciej, bez przeglądarki: `node tools/overlaps-node.mjs <wagon> '*'` (wszystko otwarte; `PROFILE=mobile` – profil telefonu, `PAIR="a/b|c/d"` – które wierzchołki są wewnątrz). Ostateczny wynik – `tools/overlaps.sh`.

`tools/overlaps.sh` sprawdza wagony złożone i otwarte. Rozłożone sprawdza osobny skrypt (bez przeglądarki, także w GitHub Actions):

```
node tools/explode-check.mjs            # wszystkie wagony: tor, koła na szynach, kolizje po rozłożeniu
node tools/explode-check.mjs hbbins     # wybrane
```

Części rozkładane w dół nie wchodzą w tor, bo cały wagon unosi się o brakującą wysokość (`neededLift` w `src/engine/explode.js`).

## Budowa projektu

- `index.html`, `src/main.js` – strona i start aplikacji,
- `vendor/three/` – Three.js 0.170.0 (licencja MIT) w repo, bez CDN: tylko `build/three.module.js` i używane dodatki z `examples/jsm/`; aktualizacja = podmiana tych plików na nowszą wersję (wszystkie z tej samej wersji),
- `src/engine/` – silnik widoku 3D (wczytywanie danych, nawigacja, rozkładanie, kostka orientacji),
- `src/ui/` – interfejs: drzewo, karta części, pasek narzędzi i statusu, wyszukiwarka, motyw, sylwetki wagonów na ekranie wyboru,
- `css/style.css` – wygląd (kolory obu motywów jako zmienne na początku pliku), `assets/icons.svg` – ikony,
- `src/components/` – wspólne podzespoły 3D (w tym `oznakowanie/` – znaki rysowane na canvas), `src/wagons/` – poszczególne wagony,
- `src/lib/evn.js` – obliczenia numeru EVN (cyfra kontrolna, rozpisanie cyfr), tabele kodów w `data/components/evn_kody.json`,
- `data/` – opisy części w plikach JSON (drzewo części z polem `children`); `data/components/` – opisy wspólnych podzespołów,
- `src/show/` – pokazy (animacje krok po kroku, np. wymiana zestawu kołowego): silnik scenariuszy, rekwizyty, scenariusze; treść podpisów w `data/pokazy/`,
- `assets/models/` – gotowe modele `.glb` z zewnętrznych źródeł (licencje w sekcji „Zasoby zewnętrzne”), ładowane tylko w trybie pokazu.

Treść opisów jest oddzielona od kodu 3D, więc opisy można poprawiać bez zmian w kodzie.

## Bezpieczeństwo

- Tekst z plików JSON trafia na stronę zawsze jako zwykły tekst (escapowany albo przez `textContent`); linki w źródłach tylko `http://` i `https://`.
- `index.html` ma politykę Content-Security-Policy: skrypty, style, dane i obrazy tylko z tej samej domeny (obrazy także `data:` i `blob:`), bez skryptów inline i bez połączeń z innymi serwerami.
- Importmapa w `index.html` jest dopuszczona przez skrót sha256 zapisany w CSP. Po każdej zmianie importmapy trzeba go przeliczyć:

```
node tools/check-data.mjs --hash
```

i wpisać wynik w `script-src` w `index.html` (sprawdzenie w GitHub Actions zgłosi niezgodność).

## Źródła

Opracowano na podstawie publicznych źródeł (GCU, karty UIC, normy EN). Wartości graniczne należy potwierdzić w aktualnych przepisach. Źródła każdej części są podane w jej opisie. Wymiary, których nie udało się potwierdzić w źródłach, są w modelu szacunkowe.

## Zasoby zewnętrzne (uznanie autorstwa)

| Plik | Co to jest | Autor | Licencja | Źródło |
|---|---|---|---|---|
| `vendor/three/` | biblioteka Three.js 0.170.0 (`build/three.module.js` i używane dodatki `examples/jsm/`, pobrane z paczki npm `three@0.170.0`, integralność sha512 zgodna z rejestrem npm) | three.js authors | MIT ([vendor/three/LICENSE](vendor/three/LICENSE)) | https://github.com/mrdoob/three.js |
| `assets/models/pracownik.glb` | postać pracownika „Worker” (szkielet, animacje Idle, Walk, Interact i inne), używana w pokazie; kask, kamizelka i rękawice dopasowane w kodzie (`src/show/props/workerGlb.js`) | Quaternius | CC0 1.0 (domena publiczna, uznanie autorstwa nie jest wymagane) | https://poly.pizza/m/Yg2bQZO6Hj (plik pobrany 3.12.2026, sha256 `9c28614f465b7dc105f908c20c22fc045f4b07caf8c5ef0e9f8049eceb6dd38d`); autor: https://quaternius.com |

## Autor i licencja

Autor: Mateusz Połacik. © 2026. Wszelkie prawa zastrzeżone – szczegóły w pliku [LICENSE](LICENSE). Biblioteka Three.js (`vendor/three/`) jest na licencji MIT, model postaci `assets/models/pracownik.glb` (Quaternius) – CC0 1.0 (patrz „Zasoby zewnętrzne”).
