# gw2-hom: research i propozycja

Stan na 5 grudnia 2026, trzy dni przed startem nowego Hall of Monuments (wtorek 8.12.2026).

## Decyzje

| Temat | Decyzja |
|---|---|
| Frontend | Svelte 5 + TypeScript + Vite |
| Forma | Zwykła strona WWW (statyczna, bez backendu). Do 5.12 było to okno Tauri 2, porzucone 5.12 wieczorem: WebKitGTK lagował |
| Język UI | Całość po angielsku, tak jak gra, API i wiki |
| Odbiorcy | Ty i kolega, obaj na Linuksie. Strona hostowana przez Ciebie. Repo prywatne, font Menomonia tylko w prywatnych buildach |
| Logowanie | Kluczem API GW2 (gra nie ma OAuth). Klucz, kopia danych konta, ustawienia i dane gry są w `localStorage` przeglądarki, razem poniżej 1 MB, więc serwer nie jest potrzebny |
| `gw2-achie-checker` | Zostaje osobną aplikacją. Do gw2-hom przechodzi tylko kod pobierania danych z API |
| Styl | Kolory, krawędzie i faktury z UI gry. Układ własny, nastawiony na łatwą nawigację, a nie kopia okna HoM 1:1 |
| Rozmiar | Ramka 16:9 dopasowana do okna przeglądarki, UI skalowane z nią, „Interface size” w Settings |
| Pipeline danych | TypeScript zamiast Pythona: ten sam kod buduje dane w Node (`npm run data`) i w aplikacji („Update game data”) |

Stan 5.12.2026 wieczorem: wersja 0.1 jako aplikacja Tauri, potem 0.2 jako strona WWW (szczegóły w README).

**Dlaczego nie Tauri.** Na Linuksie Tauri renderuje przez WebKitGTK. Na NVIDIA trzeba w nim wyłączyć DMA-BUF, a wtedy filtry SVG (ziarno tła, poszarpana ramka) najpewniej liczyły się na CPU przy każdym przewinięciu. Do tego lista renderowała ~1000 wierszy naraz. Wersja WWW ma ziarno jako bitmapę, ramkę jako zwykłą ścieżkę SVG i listę doładowywaną porcjami po 40 wierszy. Zmierzone w Chromium: przejście do zakładki Minis z 124–235 ms do ~33 ms (dwie klatki).

## 1. Co wiadomo o nowym Hall of Monuments

**Źródła:** Twoje screeny, roadmapa ArenaNet z 8.09.2026, artykuły pcgames.de (11.09 i 26.11.2026), fragment z Icy Veins w wynikach wyszukiwania. Artykułów Massively OP, Icy Veins i strony HoM na wiki nie dało się pobrać (HTTP 403).

- System nagradza postępy w GW2 kosmetykami do **Guild Wars 3**.
- Pierwsza fala dotyczy core GW2. Kolejne mają wychodzić w 2027.
- Wintersday trwa od 8.12 do 5.01, czyli zaczyna się razem z HoM.
- Cele zaliczają się wstecznie.
- Niektóre trzeba odebrać w grze, np. u Record Keepera w Eye of the North. Aplikacja widzi tylko warunek, a nie to, czy cel został odebrany.
- Cele wyglądają w grze jak zwykłe achievementy, więc mogą pojawić się w API jako nowa kategoria. Na tę okazję jest snapshot API sprzed patcha w `data/snapshots/2026-12-05-pre-hom/`. Po patchu wystarczy go porównać ze świeżymi danymi.

## 2. Cele i ich tiery

Większość celów będzie miała pewnie kilka tierów, a nie jeden próg. Yakslapper: Tier 3 to raczej jeden z tierów Yakslappera, a „Acclaimed Achiever” z teasera to kolejny próg po „Respected Achiever”. Dlatego cel w aplikacji to lista tierów, a nie pojedyncza liczba.

| Cel | Źródło postępu | Tiery (znane lub prawdopodobne) |
|---|---|---|
| Master of Heroics | Achievement 690 | 1 |
| Been There, Done That | Achievement 137 | 25 / 50 / 75 / 100 |
| Respected Achiever | Suma AP (tytuły 162, 163…) | 5 000 / 10 000 (Acclaimed z teasera) |
| Yakslapper | Achievement 288 (WvW) | 1 / 300 / 600 / 1 250 / 2 500, zapowiedziany tier 3 = 600 karawan |
| Legendary Weapon Owner | `/v2/account/legendaryarmory`, tylko bronie | 1 / 3 (3 bronie z teasera) |
| Map Completion: Vistas Discovered | Brak w API, ręczne odhaczenie | 100 vist |
| Miniature Aficionado | `/v2/account/minis` | 400 |

Format celu:

```jsonc
{ "id": "yakslapper", "name": "Yakslapper", "set": "wvw",
  "tracker": { "type": "achievement", "id": 288 },   // tiery z API
  "hom": [{ "tier": 3, "claim": "Record Keeper, Eye of the North" }] }
```

Typy trackerów: `achievement`, `achievementPoints`, `minisCount`, `legendaryWeapons`, `manual`. Po patchu dopisujemy prawdziwe cele i tiery. Jeśli HoM dostanie własne achievementy w API, wystarczy typ `achievement` z nowymi ID.

## 3. Przeglądarka minisów

To nie jest poradnik krok po kroku. Aplikacja pokazuje listę minisów z informacją, skąd każdy wziąć i ile kosztuje, podpowiada najtańsze i pozwala filtrować.

### Dane (zbudowane i sprawdzone 5.12.2026)

`tools/build_mockup_data.py` buduje je w ok. 25 s. To prototyp właściwego pipeline'u.

| Źródło | Minisów | Skąd wiemy |
|---|---|---|
| Trading Post | 432 | Flagi itemu + `/v2/commerce/prices` |
| Black Lion (claim tickety, skrzynki) | 273 | Oferty z wiki + pole `unlock` z API |
| Vendorzy (54 waluty) | 250 | Wiki SMW: `[[Sells item.Has item type::Miniature]]` |
| Mystic Forge | 94 | Pole `unlock` z API |
| Festiwale | 79 | Vendorzy i waluty festiwalowe |
| Achievementy | 46 | `rewards` w `/v2/achievements` |
| Gem Store | 25 | Oferty za gemy + `unlock` |
| Kolekcje | 6 | Achievementy z grupy Collections |
| Inne / brak danych | 84 | Fallback: tekst z API i link do wiki |

Liczby się nakładają, bo minis może mieć kilka źródeł.

Co jeszcze siedzi w danych:
- **Oferty vendorów** z kosztem w każdej walucie, np. 250 Magnetite Shard + 4 g.
- **Wymagania** ofert (141 ofert): achievement, mastery albo punkty ze starego GW1 HoM u Kimmes the Historian.
- **Oznaczenie oferty historycznej.**

**„Najtańszy” koszt** to minimum z ceny na TP i oferty vendora płatnej wyłącznie złotem albo itemami, które da się kupić na TP (np. Black Lion Miniature Claim Ticket). Oferty za karmę, laury czy waluty map nie dają się przeliczyć na złoto, więc dla nich aplikacja sprawdza portfel (`/v2/account/wallet`) i pokazuje „You can afford it” albo „Not enough”.

### UX

- **Pasek u góry:** licznik `312 / 400` i trzy kafelki-skróty: „Cheapest 88 to reach 400: 361 g”, „Vendor minis you can afford: 62”, „Festival minis”. Kliknięcie kafelka ustawia odpowiedni filtr.
- **Lewa kolumna „Sources”:** jedna lista źródeł z licznikami. Vendors rozwija się do walut (ikony z API), domyślnie 7 najczęstszych i „All 54 currencies…”.
- **Prawa kolumna:** wyszukiwarka, dwa dropdowny: Show (Missing / Unlocked / All) i Sort (Cheapest first / Name / Newest). Nic więcej.
- **Wiersz minisa:** ikona, nazwa w kolorze rzadkości, skąd go wziąć, cena po prawej. Kliknięcie rozwija wszystkie źródła, stan portfela i przyciski „Open wiki” oraz „Copy chat link” (link do wklejenia w czacie gry).

W następnej wersji: minisy leżące w banku i ekwipunku (`inventories`) jako osobne źródło „In your bank”, bo to najprostszy możliwy krok.

## 4. Styl

Pierwsza makieta była za bardzo „AI”: płaskie złoto, kolorowe tagi z wersalikami, placeholdery zamiast grafik. Druga opiera się na prawdziwych oknach z gry: Twój screen HoM oraz screeny Hero panelu (Achievements, Wardrobe) i Trading Postu z wiki.

| Element | Jak w grze |
|---|---|
| Tło okien | Chłodny grafit `#1d1f22` z fakturą „przetartego kamienia” (dwie warstwy szumu SVG) |
| Krawędź okna | Postrzępiona, malowana pędzlem (filtr SVG z przemieszczeniem) |
| Separatory | Czarne szczeliny między wierszami zamiast linii |
| Tekst | Kremowy `#ead7a1` w listach i tytule, złamana biel w treści, bez rozstrzelenia liter |
| Liczby | Pomarańczowo-złote jak licznik AP (`#f2a43a`) |
| Przyciski | Jasne, beżowo-kamienne z ciemnym tekstem (jak „Apply” / „Withdraw”) |
| Dropdowny | Czarne z białym trójkątem |
| Zaznaczenie | Jaśniejszy szary gradient, jak wybrana kategoria w Hero panelu |
| Nawigacja | Pionowy pasek ikon po lewej, wybrana zakładka wystaje z paska |
| Nagłówek sekcji | Bursztynowa poświata z lewej, jak nagłówek panelu achievementów |
| Ikony | Prawdziwe ikony z render service: minisy, waluty, monety, ikony map (TP, vendor, Mystic Forge, festiwal) z `/v2/files` |

**Font:** Menomonia z Twojego pliku, osadzana w buildzie. Przy dwóch osobach, które i tak mają grę, to w porządku, ale repo powinno zostać prywatne.

## 5. Technologie

- **Svelte 5 + TypeScript + Vite**, build to statyczne pliki w `dist/` (ścieżki względne, działa z dowolnego hostingu i podkatalogu).
- **Pipeline danych:** `src/lib/data/build.ts`, port prototypu z `tools/build_mockup_data.py`. Zamiast 50 MB cache itemów pyta API tylko o potrzebne itemy, a ID walut-itemów bierze z wiki. Działa w Node i w aplikacji. Wiki odrzuca domyślny User-Agent Node'a (403), więc skrypt wysyła własny.
- **Na żywo z API** (bez backendu, API obsługuje zapytania z przeglądarki): `tokeninfo`, `account`, `account/minis`, `account/wallet`, `account/achievements`, `commerce/prices`.
- **Klucz API:** w `localStorage` („Keep me signed in”) albo w `sessionStorage`. Uprawnienia: `account`, `unlocks`, `progression`, `wallet`, `inventories`, `characters`.

## 6. Udostępnianie

Strona statyczna: `npm run build` i wrzucenie `dist/` na dowolny hosting (Netlify, Cloudflare Pages, GitHub Pages, własny serwer). Działa na każdym systemie i w każdej nowej przeglądarce.

## 7. Plan

| Etap | Zakres |
|---|---|
| 0, przed wtorkiem | Szkielet Svelte, pipeline danych minisów (z prototypu), snapshot API (zrobiony) |
| 1 | Okno w stylu z makiety v2, klucz API, przeglądarka minisów na prawdziwym koncie |
| 2, po 8.12 | Diff API ze snapshotem, prawdziwa lista celów i tierów, widok Objectives |
| 3 | Minisy w banku i ekwipunku, odświeżanie cen (zrobione), strona WWW zamiast Tauri (zrobione) |

## Makiety

- `docs/mockup.html` (v2): przeglądarka minisów na prawdziwych danych z 5.12.2026 i widok celów z tierami. Bez klucza pokazuje demo konta. Z kluczem (zakładka z zębatką) ładuje Twoje minisy, portfel i postęp achievementów. Linki do konkretnych widoków: `#minis`, `#minis/vendor/Karma`, `#objectives`.
- `docs/mockup-v1.html`: pierwsza wersja, do porównania.

Przebudowa makiety:

```
python3 tools/build_mockup_data.py data/mockup-minis.json
python3 tools/render_mockup.py
```

## Źródła

- [ArenaNet: Code of Creation Concludes Visions of Eternity on September 15](https://www.guildwars2.com/en/news/code-of-creation-concludes-visions-of-eternity-on-september-15/), roadmapa z Wintersday i HoM w grudniu
- [pcgames.de, 11.09.2026](https://www.pcgames.de/Guild-Wars-3-Spiel-78202/News/Halle-der-monumente-start-1553505/)
- [pcgames.de, 26.11.2026, pierwsze cele i nagrody](https://www.pcgames.de/Guild-Wars-3-Spiel-78202/News/Halle-der-Monumente-erste-Infos-Belohnungen-1561149/)
- [Icy Veins: Guild Wars 3 Hall of Monuments Updates](https://www.icy-veins.com/guild-wars-3/news/hall-of-monuments/), tylko fragment z wyszukiwarki
- Referencje UI z wiki: [Hero panel achievements](https://wiki.guildwars2.com/wiki/File:Hero_panel_achievements.jpg), [Hero panel wardrobe](https://wiki.guildwars2.com/wiki/File:Hero_panel_wardrobe.jpg), [Trading Post home](https://wiki.guildwars2.com/wiki/File:Trading_Post_home.jpg)
- GW2 API (`api.guildwars2.com/v2`) i Guild Wars 2 Wiki API (`wiki.guildwars2.com/api.php`, Semantic MediaWiki)
