Odpowiadaj Mateuszowi zawsze po polsku.
Interaktywny atlas budowy wagonów towarowych
Cel projektu

Strona internetowa do nauki i sprawdzania budowy wagonów towarowych (węglarki, platformy, bez cystern). Użytkownik wybiera typ wagonu, a potem klika jego elementy w widoku 3D i rozkłada je coraz głębiej, aż do pojedynczych części. Przy każdej części widać jej opis.

Przykład zagłębiania: wagon → wózek Y25 → zestaw kołowy → maźnica → zdjęcie pokrywy → łożysko, smar.

Użytkownicy
Pracownicy biurowi serwisu naprawy wagonów towarowych (nie mechanicy).
Komputery biurowe, przeglądarka (Chrome/Edge), myszka. Od etapu 8 strona działa też na telefonach (iPhone, Android, pionowo i poziomo); zmiany dla telefonu nie mogą psuć wersji na komputer. Układ telefonu: css/style.css (@media (max-width: 760px), (max-height: 520px)) i src/ui/mobile.js; profil wydajności: src/engine/device.js (w adresie ?mobile / ?desktop wymusza profil).
Właściciel projektu (Mateusz) uczy się programowania. Na razie ma po prostu działać, kod tłumaczymy później. Pisz czytelny kod z krótkimi komentarzami po polsku.
Zakres
Wagony w wersji „typowej” (bez wariantów producentów), na wózkach Y25.
Serie w kolejności:
Eaos (start)
Eanos, Fals, Falns
Res, Sgs, Sggrss (wagon przegubowy)
inne
Najpierw jeden zespół rozłożony do samego końca (wózek Y25 → zestaw kołowy → maźnica). Dopiero potem reszta wagonu.
Biblioteka wspólnych podzespołów (KLUCZOWE)

Większość części powtarza się we wszystkich wagonach. Buduj je RAZ jako osobne moduły w src/components/ i tylko używaj ponownie:

wózek Y25 (z zestawami kołowymi, maźnicami, usprężynowaniem, hamulcem wózka)
urządzenia cięgłowo-zderzakowe (sprzęg śrubowy, hak, zderzaki)
hamulec zespolony (zawór rozrządczy, cylinder, nastawiacz, przewody, kurki, zbiornik) Każdy wagon (src/wagons/<seria>.js + data/<seria>.json) dokłada tylko swoje pudło i ostoję oraz rozmieszcza wspólne podzespoły. Opisy wspólnych części są w data/components/*.json, a wagony się do nich odwołują.
Hamulec ręczny: na ścianie czołowej (typ hamulec_reczny) albo obsługiwany z ziemi, koło przy ostojnicy (typ hamulec_reczny_z_ziemi, src/components/hamulec/handbrakeGround.js). Wariant włącza wagon w data/<seria>.json: "nadpisz" → "hamulec_reczny" → "typ", położenie koła w param.uklad.hb; znak oznakowania hamulca ręcznego wtedy z "z_ziemi": true (sprawdza check-data). Nie kopiuj builderów wspólnych części do wagonu – brakujący wariant dodaj we wspólnym module.
Parametry wspólnych części ustawiane w JSON wagonu: wspornik zaczepu kontenerowego – param.wysokosc_wspornika i param.spoiny_wspornika_z w węźle zaczepu (src/components/ladunek); urządzenia cięgłowo-zderzakowe – param.rozstaw_zderzakow i param.hak_wzgledem_zderzakow (oś haka względem osi zderzaków; złożenie stoi na osi zderzaków).
Język i nazewnictwo
Cały interfejs po polsku.
Nazwa każdej części: polska nazwa (English name), np. maźnica (axle box).
Opis każdej części (pola danych)
nazwa_pl, nazwa_en
funkcja: do czego służy
budowa: z czego się składa
typowe_uszkodzenia
wymiary_graniczne: wymiary graniczne i zużycia
przepisy: odniesienia do przepisów i norm (np. GCU, VPI, karty UIC, normy EN)
zdjecia: lista zdjęć, na razie pusta (zdjęcia z hali dodamy później)
status: "do weryfikacji" albo "zweryfikowane"
do_sprawdzenia: ukryta lista notatek do weryfikacji (opcjonalna)

NIE dodawaj numerów katalogowych.

Zasada rzetelności: treści opieraj na publicznie dostępnych źródłach. Nie zmyślaj liczb. Jeśli nie masz pewnego źródła, pomiń pole (nie wpisuj "[uzupełnić]"); panel opisu ukrywa puste pola. Liczby bez źródła w kodzie 3D oznaczaj komentarzem SZACUNKOWE. Notatki o tym, co trzeba sprawdzić, wpisuj w ukryte pole do_sprawdzenia (lista tekstów, panel go nie pokazuje). Wszystkie nowe opisy dostają status "do weryfikacji", bo sprawdza je Mateusz na podstawie doświadczenia z pracy. Źródła zapisuj w polu zrodla.
Stan danych (3.12.2026): wszystkie wartości – opisy w JSON i liczby w kodzie 3D – potwierdzili mechanicy; ukryte pola do_sprawdzenia zostały usunięte ze wszystkich plików. Komentarz SZACUNKOWE w kodzie oznacza tylko pochodzenie liczby (brak publicznego źródła, wartość potwierdzona przez mechaników), a nie brak weryfikacji – takich komentarzy nie usuwaj. Pole do_sprawdzenia nadal można dodać przy nowych treściach. Etap 16 (Facns, Faccpp, Rils z hamulcem obsługiwanym z ziemi, Shimmns, components oslony/wyladunek/ladunek) potwierdzony przez mechaników 8.12.2026 – status „zweryfikowane”, bez do_sprawdzenia. Etap 17 (Sggmrss, Habbiins, Tadns, components dach/oslony/wyladunek) potwierdzony przez mechaników 9.12.2026 – status „zweryfikowane”; wyjątek: przekrój Habbiins przebudowany wg rysunku Transwaggon (ściany zagięte do dachu, prowadnica górna na dachu) – potwierdzony przez mechaników 10.12.2026. Etap 18 (Sdggmrs, Hccrrs, components ladunek/poklad/oslony/ciegla_zderzaki) potwierdzony przez mechaników 10.12.2026 – status „zweryfikowane”, bez do_sprawdzenia. Etap 18 zamknięty 10.12.2026 (regresja tools/overlaps.sh: 20 wagonów, oba profile, 0 kolizji, 0 timeoutów, konsola czysta). Część A etapu 19 potwierdzona przez mechaników 14.12.2026.

Technologia
Statyczna strona bez etapu budowania: index.html + JavaScript (moduły ES) + Three.js 0.170.0 z katalogu vendor/three (w repo, bez CDN), ładowany przez importmap ze ścieżkami względnymi. Nowy dodatek z examples/jsm trzeba skopiować do vendor/three (razem z jego zależnościami). Ma działać na GitHub Pages bez żadnej konfiguracji.
Dane wagonów są w osobnych plikach JSON (data/eaos.json itd.), zapisanych jako drzewo części z polem children. Kod 3D i treść trzymaj osobno, żeby dało się poprawiać opisy bez ruszania kodu.
Modele 3D budujemy proceduralnie w kodzie, jak najrealistyczniej:
prawdziwe wymiary z publicznych źródeł (skala 1 jednostka = 1 m)
materiały PBR: stal, farba z lekkim zużyciem, rdza na krawędziach, guma, smar
fazowane krawędzie, śruby, nity, użebrowania, spoiny tam, gdzie są widoczne
oświetlenie HDRI (RoomEnvironment), miękkie cienie, tone mapping ACES Każda część to osobny obiekt z id zgodnym z JSON-em.
Architekturę zaprojektuj tak, żeby dowolną część dało się później podmienić na gotowy model .glb.
Funkcje widoku 3D (priorytety)
Obrót, przybliżanie i przesuwanie myszką (OrbitControls).
Podświetlanie części po najechaniu, kliknięcie zaznacza część i otwiera panel opisu.
Rozkładanie (exploded view) z płynną animacją. Dwuklik albo przycisk „Rozłóż” wchodzi poziom głębiej.
Ścieżka nawigacji (breadcrumb), np. Eaos › Wózek Y25 › Zestaw kołowy › Maźnica, z możliwością cofania się.
Ukrywanie i izolowanie części (pokaż tylko tę część / ukryj).
Drzewo części w bocznym panelu, zsynchronizowane z widokiem 3D.
Zdejmowanie elementów, np. pokrywy maźnicy, żeby było widać wnętrze (łożysko, smar).
Przekrój: niski priorytet, na później.
Wstępna struktura Eaos (do sprawdzenia i rozbudowy)
Pudło (body): ściany boczne, drzwi dwuskrzydłowe, ściany czołowe, podłoga stalowa, pas górny (top chord)
Ostoja (underframe): ostojnice, belki czołowe, belki skrętowe, gniazdo skrętu
Wózki ×2, typ Y25 (bogie): rama wózka, zestawy kołowe, maźnice, usprężynowanie z tłumieniem ciernym, ślizgi boczne, układ hamulcowy wózka (klocki, wstawki hamulcowe, belki hamulcowe)
Zestaw kołowy (wheelset): oś, koła, maźnice
Maźnica (axle box): korpus, pokrywa, łożysko, smar, uszczelnienie
Urządzenia cięgłowo-zderzakowe (draw and buffing gear): sprzęg śrubowy, hak cięgłowy, zderzaki
Hamulec zespolony (air brake): zawór rozrządczy, cylinder hamulcowy, nastawiacz skoku tłoka, przewód główny, kurki końcowe, sprzęgi hamulcowe, zbiornik pomocniczy, hamulec ręczny (jeśli występuje)
Etapy
Szkielet strony: wybór wagonu, scena 3D, panel opisu, breadcrumb, wczytywanie JSON.
Biblioteka wspólna: wózek Y25 (rozłożony do końca, łącznie z maźnicą), urządzenia cięgłowo-zderzakowe, hamulec, z opisami.
Eaos kompletny jako wzorzec dla pozostałych wagonów.
Publikacja na GitHub Pages (repo publiczne): GitHub Actions (.github/workflows/publikacja.yml), źródło Pages „GitHub Actions”, przy każdym pushu na main. Workflow dopisuje do data/wersja.json pole wersja (data ostatniego commita); w repo tego pola nie ma (lokalnie „wersja robocza”).
Pozostałe serie: można je robić równolegle, każdą w osobnym worktree lub gałęzi. Agent od danej serii zmienia tylko src/wagons/<seria>.js i data/<seria>.json. Zmiany w src/components/ i w silniku robi tylko jedna sesja, żeby uniknąć konfliktów.
Środowisko
macOS, przeglądarka Chrome/Safari. Podgląd lokalny: python3 -m http.server 8000.
Zasady pracy
Po każdym etapie uruchom stronę lokalnie (np. npx serve albo python -m http.server) i sprawdź, czy działa.
Rób małe commity z opisami po polsku.
Przed commitem uruchom node tools/check-data.mjs (to samo sprawdza GitHub Actions). Strona ma Content-Security-Policy (meta w index.html): bez skryptów i stylów inline, bez zewnętrznych adresów; po zmianie importmapy przelicz skrót (node tools/check-data.mjs --hash). Tekst z JSON wstawiaj przez textContent albo esc().
Strona będzie publiczna (link), więc nie umieszczaj żadnych danych wewnętrznych firmy.
Wygląd (etap 10)

Styl narzędzia serwisowego: motyw ciemny (domyślny) i jasny, kolory jako zmienne CSS na początku css/style.css (jeden kolor akcentu: pomarańcz sygnałowy), linie 1 px, promień 2–4 px, bez gradientów, rozmyć, cieni dekoracyjnych i emoji. Motyw ustawia src/ui/theme.js (w adresie ?theme=light|dark wymusza motyw). Ikony tylko z assets/icons.svg (helper src/ui/icons.js). Kody, ID i wymiary czcionką monospace.
Autorstwo: stopka na ekranie wyboru i okno „O projekcie” (ikona i-info w pasku górnym, na telefonie w menu ☰) – src/ui/about.js, dane z data/wersja.json; plik LICENSE (wszelkie prawa zastrzeżone, Three.js na MIT).
Link do części: #<wagon>/<ścieżka części> (node.path bez nazwy wagonu), np. #eaos/wozek_1/zestaw_1/maznica_1. Zmiana id części w JSON zmienia jej link.
Wyszukiwanie numerów z przepisów (etap 13): wyszukiwarka (F) rozpoznaje kod (1.8.3, „GCU 1.8”, „Zał. 10 pkt 4.2”) i szuka we wszystkich wagonach w polach typowe_uszkodzenia, wymiary_graniczne, przepisy – src/lib/gcu.js (źródło numeru z kontekstu: GCU Zał. 9 = kody usterek, Zał. 10, TSI, EN, UIC; domyślnie tylko Zał. 9, przełącznik „Wszystkie numeracje”). Pisz kody tak, żeby kontekst był jasny: „GCU Zał. 9 usterki 1.8.1–1.8.4”, „GCU Zał. 10 pkt 1.21”, w typowych uszkodzeniach kod usterki w nawiasie „(1.8.3)”. Testy w check-data (m.in. „4.2” domyślnie bez punktów TSI).
Karta do druku (etap 13): przycisk „Drukuj kartę” – src/ui/printCard.js, css/print.css (A4, czarno na białym, czcionka min. 9 pt, przy dłuższej treści druga strona z powtórzonym nagłówkiem), zrzut 3D części: Viewer.snapshot() w src/engine/scene.js.
Numery i lista części (etap 15): przy częściach bieżącego poziomu numery pozycji z liniami odnośników (przycisk „Numery”, klawisz N, stan w localStorage) – src/ui/callouts.js (warstwa #callouts nad canvasem, układ kolumnami po bokach obrysu – layoutLabels, punkt widoczny z kamery liczony porcjami po zatrzymaniu widoku, w pokazie ukryte). Lista pozycji: src/lib/partsList.js (powtórzenia = jedna pozycja z liczbą sztuk, klucz typ + nazwa_pl, kolejność z JSON; kody GCU tylko Zał. 9) – ta sama w tabeli „Lista części” karty zespołu (src/ui/infoPanel.js, partsTable, podświetlanie w obie strony przez nav.hoverGroup) i na karcie zespołu do druku (rysunek z numerami: Viewer.snapshot(..., { overlay }) + drawCallouts). Testy w check-data (kontrola 15).
Osłony, zsuwnie, koryta (etap 16: Facns, Faccpp, Rils, Shimmns): „Otwórz” umie obrót (removeRot), przesuw (slot openMove – część zostaje widoczna) i ruch wewnątrz części (builder ustawia userData.onOpen(t), t = otwarcie najbliższej otwieranej części – src/engine/explode.js applyOpenAnim; openMove: [0, 0, 0] = sama „rączka” otwierania). Osłony przesuwne: src/components/oslony/index.js + data/components/oslony.json (oslona_przesuwna z dziećmi prowadnice + sekcje od końca +x: sekcja_plandeki – plandeka na łukach składana harmonijkowo, pokrywa_teleskopowa – wjeżdża na / pod sąsiednią; param dlugosc, szerokosc, wysokosc, sciana, sekcje). Wyładunek sterowany: src/components/wyladunek/chutes.js (zsuwnia z param polozenie pod_wagon | srodkowa | boczna, zamkniecie_segmentowe, zasuwa_obrotowa, zsuwnia_ruchoma, naped_zamkniec, sterowanie_dozowaniem). Koryta na kręgi: koryto_kregow, wykladzina_koryta, przegroda_koryta w src/components/ladunek. Sylwetki: lejowy, plandeka, pokrywy. Linia zamknięć (Faccpp): wał napędu (naped_zamkniec, param naped.zamkniecia) z cięgłami do dźwigni zamknięć (równoległobok – wał obraca się o kąt zamknięcia) i siłownik w poprzek (silownik.os "z", wahliwy) otwierają się razem – param grupa_otwierania (src/engine/navigator.js: „Otwórz” na jednej części grupy przełącza całą grupę). Części z onOpen nie są scalane na telefonie (partRegistry). Bryły ostoi wagonów lejowych (Facns, Faccpp): src/components/ostoja/hopperFrame.js.
Ściany przesuwne i dach wahliwy (etap 17: Sggmrss, Habbiins, Tadns): ściany przesuwne wagonów krytych – src/components/oslony/slidingWall.js + data/components/oslony.json (sciana_przesuwna z dziećmi poszycie, wozki_jezdne, zamkniecie; prowadnica_sciany; przegroda_ladunkowa; param sciana_przesuwna / prowadnice_scian / przegroda, łączone w górę drzewa); „Otwórz” ściany: gniazdo openMove [0, 0, 0], onOpen odsuwa ścianę na zewnątrz i przesuwa (dodaje do position). Dach wahliwy (podnoszono-odchylany, Tadns – źródła: dach jednoczęściowy, nie klapy) – src/components/dach/index.js + data/components/dach.json (dach_wahliwy: powloka, mechanizm, naped – koło ręczne z pomostu, rygle; części w układzie wagonu, param dach). Wyładunek Tadns – istniejące zsuwnie z zasuwą obrotową i zsuwnią ruchomą. Sylwetki: sciany_przesuwne, dach_wahliwy.
Wagony kieszeniowe i do samochodów (etap 18: Sdggmrs, Hccrrs): kieszeń na koła naczepy i podpora siodłowa – src/components/ladunek/pocket.js + data/components/ladunek.json (kieszen_naczepy, param kieszen; podpora_siodlowa z dziećmi rama_podpory i glowica_podpory, param podpora – „Otwórz” głowicy = najwyższe położenie); ostojnica kieszeniowa – src/components/ostoja/pocketFrame.js (pocketFrameBuilders(c, suf), głęboka wzdłuż kieszeni, obniżenia chwytne; strona −z przez param.strona −1, bez obrotu; belki czołowa/skrętowa/środkowa z hopperFrame, nowy parametr BOLSTER_Z). Pokłady – src/components/poklad/index.js + data/components/poklad.json (poklad_dolny / poklad_gorny z param poklad: profil wysokości wzdłuż x, szerokosc, luk, material; najazd – zbudowany podniesiony, gniazdo z removeRot; slupy_pokladu). Drzwi czołowe – src/components/oslony/endDoor.js (drzwi_czolowe ze skrzydłami param.strona, param drzwi.obrys – połowa obrysu otworu; portal_czolowy; grupa_otwierania w węźle drzwi). Sprzęg stały członów – src/components/ciegla_zderzaki/drawbar.js (sprzeg_staly, param sprzeg.odstep). Hccrrs w wersji typowej na Y25 (oryginał: koła Ø760 mm) – decyzja Mateusza 9.12.2026. W wagons.json pole czopy_mm (jawne położenia czopów, Hccrrs); sylwetki kieszeniowa, kryty_dwupoziomowy. Sprawdzanie kolizji: tools/overlaps.sh (oba profile – ?mobile ze scalonymi siatkami wykrywa przenikania, których test na komputerze nie widzi), odcisk geometrii tools/fingerprint.mjs.
Wagony dwuosiowe (etap 19: Es, Fcs, Kbs, Lgs, Gbs, Hbbins): podwozie bez wózków – src/components/podwozie_dwuosiowe + data/components/podwozie_dwuosiowe.json (podwozie_dwuosiowe → os_1/os_2 = uklad_biegowy: zestaw z y25.json#zestaw_kolowy, resor_1/2 = resor_piorowy z piora/obejma/uchwyty i zawieszenie_1/2 = zawieszenie_dwuogniwowe z wieszak/ogniwa/sworzen, widly_1/2 = widly_maznicowe z prowadnice/rozporka, hamulec_osi = belka hamulcowa z klockami Y25, jeden klocek na koło od strony środka wagonu). Param w węźle podwozie: rozstaw_osi, y_ostojnicy (spód ostojnicy), resor { dlugosc, piora, szerokosc, grubosc, strzalka } – wymiary resoru orientacyjne (SZACUNKOWE). Maźnica i resor 1,0 m od osi toru (jak Y25, ten sam zestaw), ramiona wideł 0,92 m (LEG_Z) – ostojnice wagonów dopasowuje się do maźnic (środnik nad widłami). Maźnica z widłami: wariant korpusu w y25/axlebox.js przez param "maznica": "widly" (bez parametru geometria Y25). Hamulec: param rozstaw_osi w węźle hamulec przestawia cięgła na dźwignie belek obu osi (hamulec/config.js, twoAxle). Wagon testowy modułu: data/wagony_testowe.json + src/wagons/test_dwuosiowy.js – otwierany tylko w ?debug (#test_dwuosiowy), sprawdzany w check-data, nie ma go na liście; ?debug&nonum – zrzuty bez numerów. Wspólne moduły części B: ostoja dwuosiowa src/components/ostoja/twoAxleFrame.js (twoAxleFrameBuilders(FRAME, '<seria>'), EDGE_Z – belka krawędziowa, null – wąska rama), osłony przeciwiskrowe (szablon podwozie_dwuosiowe.json#podwozie_z_oslonami, GCU Zał. 10 pkt 4.6), burty opuszczane src/components/pudlo/dropSide.js (pudlo.json#burta_boczna_opuszczana / #burta_czolowa_opuszczana), drzwi przesuwne i klapy wentylacyjne wagonu krytego src/components/oslony/slidingDoor.js. Szablony (ref / szablon) łączą param pole po polu: param wagonu uzupełnia param szablonu (src/engine/dataLoader.js mergeParam). Hamulec dwuosiowy ma domyślny przestawiacz próżny/ładowny przy zaworze z tabliczką na środniku ostojnicy; wagon z samoczynną regulacją siły hamowania (np. Lgs, KE-GP-A z ALD) pomija go przez "bez": ["przestawiacz_prozny_ladowny"] (gniazdo i rura znikają – hamulec/config.js hasPart; znak przestawiacza usunąć z oznakowania). Tabela obciążeń (znak_tabela_obciazen): wiersz "120" z "00,0" = 120 km/h tylko próżny, "gwiazdki": "**" – wg GCU Zał. 11 pkt 2.4; tara + ładunek nie więcej niż 32 / 36 / 40 / 45 t (A / B / C / D, dwie osie). Część C (6 serii) zbudowana 23.12.2026 przez 3 agentów, część D: scalenie, poprawki wspólnych modułów, aktywny: true; opisy „do weryfikacji”, pytania do mechaników poza repo (lista etapu 19).
Ekran wyboru: parametry wagonu (dlugosc_mm, rozstaw_czopow_mm, osie, wozki, wysokosc_mm, sylwetka) w data/wagons.json, tylko z opisów wagonu ze źródłami.Pokazy (etap 14): animacje krok po kroku w trybie pełnoekranowym, pierwszy: „Wymiana zestawu kołowego” (Eaos, wózek nr 1, serwis mobilny na bocznicy). Przycisk „▷ Pokaz” w pasku górnym widoku wagonu (gdy w data/wagons.json jest "pokazy") i na ekranie wyboru, link #pokaz/<id>. Treść podpisów: data/pokazy/<id>.json (wagon, modul, status, kroki z tytul/opis – bez marek i nazw firm, sprawdza check-data), ruchy i kamera: src/show/scenarios/<plik>.js (lista STEP_IDS). Silnik: src/show/player.js – stan sceny jest funkcją czasu (kanały channel + przejścia to, kamera s.cam z kluczami Hermite'a, stop: true = zatrzymanie); odtwarzacz i podpisy: src/show/ui.js; wejście/wyjście, pełny ekran, dopasowanie jakości (DPR, potem bez SSAO): src/show/mode.js. Po wyjściu wagon jest budowany od nowa – scenariusz może dowolnie zmieniać obiekty wagonu. Otoczenie tylko w pokazie: src/show/environment.js (niebo, słońce, mgła, odbicia z nieba, SSAO GTAO tylko na komputerze), teren: src/show/props/terrain.js. Rekwizyty bez marek i logo: src/show/props/ (HDS z żurawiem przegubowym – żuraw sterowany punktem haka solve/setPose, podnośniki, agregat hydrauliczny, kliny, tablica, kozły, urządzenie do próby hamulca, przyrząd do profilu, zestawy nowy/stary z wagonowego buildera). Postacie: assets/models/pracownik.glb (Quaternius, CC0 1.0 – źródło w README „Zasoby zewnętrzne”), src/show/props/workerGlb.js: chodzenie (walk), sięganie ręką do punktu (reach – IK), kucanie (crouch); kamera pokazuje ludzi ze średniej odległości, przy zbliżeniach na części pracownik poza kadrem albo tyłem. Podniesienie pudła wokół czopu wózka 2: kąt z src/show/lift.js (stała LIFT_ANGLE w scenariuszu; ?debug&props przelicza z modelu). Sprawdzanie w ?debug: window.pokaz.player.seek(t, { camera: true }), await pokaz.check() – kolizje w całym pokazie (src/show/collide.js, cel: zero). Dodatki Three.js do pokazu w vendor/three/examples/jsm (postprocessing, shaders, math, SkeletonUtils) – z paczki npm three@0.170.0.
