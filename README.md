# gw2-hom

Strona do śledzenia postępu w nowym Hall of Monuments w Guild Wars 2 (start 8.12.2026) z przeglądarką minisów: skąd każdy wziąć, za co go kupić i które są najtańsze. Svelte 5, statyczna strona bez backendu, UI po angielsku.

## Hosting

```
npm install
npm run build      # wynik w dist/
```

`dist/` to zwykłe pliki. Można je wrzucić na dowolny hosting statyczny, np.:
- przeciągnąć folder na Netlify Drop;
- Cloudflare Pages, „Direct Upload”;
- GitHub Pages;
- własny serwer.

Ścieżki są względne, więc strona działa też z podkatalogu (np. `twojadomena.pl/hom/`).

Font Menomonia (UI gry, ArenaNet) jest w `public/fonts/` i trafia do `dist/fonts/`. Git go ignoruje, więc build z repo przez CI (np. GitHub Pages z Actions) będzie bez niego, a strona użyje fontu zastępczego. Jeśli strona ma być publiczna, lepiej usunąć `dist/fonts/` przed wrzuceniem: to plik ArenaNetu.

## Logowanie i dane

GW2 nie ma logowania dla zewnętrznych stron, więc logujesz się kluczem API („Sign in” w nagłówku). Klucz tworzysz na https://account.arena.net/applications. Uprawnienia:

| Uprawnienie | Do czego |
|---|---|
| `account` | Wymagane |
| `unlocks` | Odblokowane minisy i skiny, tytuły za AP, Legendary Armory |
| `progression` | Postęp achievementów i suma AP |
| `wallet` | Które minisy od vendorów cię stać |
| `inventories` | Minisy w banku, waluty map (Petrified Wood itp.) do minisów od vendorów, Legendary Armory |
| `characters` | Postacie z 80 poziomem, minisy w torbach postaci |

Wszystko zostaje w przeglądarce (`localStorage`, klucze `gw2hom.*`). Razem to poniżej 1 MB, więc serwer nie jest potrzebny.

| Co | Gdzie |
|---|---|
| Klucz i kopia danych konta | `localStorage`. Przy odznaczonym „Keep me signed in”: `sessionStorage`, znika po zamknięciu przeglądarki |
| Interface size, ręcznie odhaczone cele | `localStorage` |
| Dane gry po „Update game data” (~0,6 MB) | `localStorage` |

Strona łączy się tylko z API GW2 (`api.guildwars2.com`), wiki (`wiki.guildwars2.com`, przy aktualizacji danych), serwerem ikon (`render.guildwars2.com`) i wiki Guild Wars 3 (`wiki.guildwars3.com`, obrazki nagród HoM).

**Odświeżanie:**
- Po przeładowaniu konto od razu pokazuje się z kopii, a potem odświeża w tle.
- Konto i ceny z TP odświeżają się co 10 minut, gdy karta jest widoczna, i po powrocie do karty, jeśli dane są starsze.
- Dane o minisach (źródła, vendorzy, waluty, achievementy) są wbudowane w stronę (`src/lib/data/baked.json`). Strona przebudowuje je sama z API i wiki raz w tygodniu albo po kliknięciu „Update game data” w Settings. Warto kliknąć po patchu.
- `npm run data` odświeża plik wbudowany w build. To ten sam kod (`src/lib/data/build.ts`).

**Skąd są źródła minisów:**
- API: lista minisów, itemy, achievementy z nagrodą-minisem, ceny z TP.
- Wiki (Semantic MediaWiki): vendorzy, pakiety z minisem (np. z Gem Store), receptury Mystic Forge, nagrody za rozdziały story, historia Gem Store. Wiki daje też prawdziwe nazwy i itemy minisów, które API nazywa „((208738))”.
- `src/lib/data/curated.ts`: to, czego nie ma w żadnym z nich jako danych, wpisane ręcznie z wiki: reward tracki PvP, minisy z SAB, achievementy, przy których API nie podaje minisa, losowe dropy i wycofane promocje (kategoria Other). Po nowym patchu warto tu zajrzeć, jeśli coś trafi do Other bez opisu („No details yet”).

## Cele HoM

Zakładka Objectives ma po lewej zestawy nagród jak w grze: „Monuments: Guild Wars 2” (trzy Monument Mastery: 35 celów z Fundamentals, 20 z PvP, 20 z WvW, oraz Hall of Monuments: Introduction), Fundamentals, Player vs. Player, World vs. World i „Monuments: Guild Wars” (stare achievementy HoM z Guild Wars 1). Central Tyria i zestawy dodatków są zablokowane do czasu, aż API dostanie ich kategorie.

Od premiery (8.12.2026) API ma grupę achievementów „Hall of Monuments” z kategoriami o nazwach zestawów. Lista celów zestawu bierze się stamtąd (`homCategories` w `src/lib/data/build.ts`). Większość achievementów w tych kategoriach to tylko „odbiór nagrody” („Complete the respective achievement(s) and claim the reward”). Warunek śledzi achievement o tej samej nazwie poza kategoriami albo starszy achievement (np. Fractal Initiate). Build łączy je po nazwie, więc opis i licznik celu pochodzą z warunku.

Postęp (`statusOf` w `src/lib/objectives.ts`):
- achievement z kategorii zrobiony (nagroda odebrana): zrobione;
- warunek zrobiony, nagroda nieodebrana: zrobione, z dopiskiem „Reward not claimed yet”;
- cele z zapowiedzi z 7.12.2026, które mają własne źródło (suma AP, Legendary Armory, skiny, minisy, postacie z 80 poziomem): to źródło, bo aktualizuje się od razu, a część achievementów HoM dopiero po wizycie u Record Keepera;
- reszta: postęp achievementu z warunkiem;
- bez uprawnienia `progression`: ręcznie („Done”).

Cele z zapowiedzi łączą się z API po nazwie i dają ikonę oraz źródło postępu.

Nad listą jest pasek nagród zestawu jak w grze („Complete any 7 for your next reward”): Obsidian Inner Armor za 7 celów Fundamentals itd. To nagrody do Guild Wars 3, więc API GW2 ich nie zna. Progi, opisy i concept arty są z wiki Guild Wars 3 (`src/lib/rewards.ts`), obrazki ładują się z tej wiki. Nagroda jest „Unlocked”, gdy w zestawie jest dość zrobionych celów (tych z listy albo, jeśli więcej, policzonych przez grę w achievemencie Monument to … Mastery). Inaczej pokazuje, ilu celów brakuje.

Gra pokazuje więcej celów, niż API ma w kategoriach, a API dodaje je stopniowo. Brakujące są w `src/lib/objectives.ts` z opisami z gry i stoją na końcu listy zestawu z dopiskiem „Not in the API yet”. Postęp mają z konta, jeśli się da (Fashion Forefront: liczba skinów), inaczej ręcznie. Gdy API doda achievement, „Update game data” połączy go z celem po nazwie i dopisek zniknie.

## Development

```
npm run dev      # http://localhost:5173
                 # http://localhost:5173/?demo#/minis : fałszywe konto bez klucza API (tylko w dev)
                 #   opcjonalnie &source=vendor&currency=Karma&sort=dear&open=<id minisa>
                 #   albo &set=fundamentals (pvp, wvw) dla Objectives
npm run check    # svelte-check + TypeScript
npm run data     # przebudowa src/lib/data/baked.json
```

Adresy widoków: `#/objectives`, `#/minis`, `#/settings`. Wstecz i przeładowanie działają.

## Wydajność

W wersji 0.1 (okno Tauri) tło i ramka były filtrami SVG, a lista renderowała ~1000 wierszy naraz. Teraz:
- ziarno tła to bitmapa rysowana raz przy starcie (`src/lib/grain.ts`);
- poszarpana ramka to zwykła ścieżka SVG, przeliczana tylko przy zmianie rozmiaru (`src/components/Ragged.svelte`);
- lista minisów renderuje 40 wierszy i doładowuje kolejne przy przewijaniu.

Animacje to głównie CSS i przejścia Svelte. Przy systemowym „ogranicz ruch” (prefers-reduced-motion) są wyłączone.

## Struktura

| Ścieżka | Co tam jest |
|---|---|
| `src/App.svelte` | Ramka, pasek zakładek, nagłówek, przejścia między widokami |
| `src/views/` | Objectives, Minis, Settings |
| `src/components/` | Okno logowania, menu konta, wiersz minisa, monety, koszty, herb, ramka |
| `src/lib/data/` | Typy, budowanie danych z API i wiki, ręczne źródła (`curated.ts`), `baked.json` |
| `src/lib/account.ts` | Wszystko z konta: minisy, portfel, achievementy, AP, Legendary Armory, bank i torby. Zapis kopii w przeglądarce |
| `src/lib/minis.ts` | Ceny, „stać cię”, filtrowanie, sortowanie |
| `src/lib/objectives.ts` | Zestawy nagród HoM, cele z zapowiedzi i skąd brać ich postęp, łączenie z kategoriami HoM z API |
| `src/lib/state.svelte.ts` | Stan strony, logowanie, adresy widoków |
| `src/lib/motion.ts`, `src/lib/grain.ts` | Przejścia, faktura tła |
| `docs/` | Research i makiety |
| `data/snapshots/2026-12-05-pre-hom/` | API sprzed patcha, do porównania po 8.12 |
| `tools/` | Prototyp w Pythonie, z którego powstały makiety |
