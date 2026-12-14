# GLYPH // ROLL (Standalone PWA · v1.0)

Samostatná interaktívna edukačná hra na spoznávanie anatómie, konštrukcie a mikrotypografie písma pre žiakov stredných umeleckých škôl (desktop + mobilná PWA s náklonom).

## Štruktúra projektu
- `index.html` — plnoobrazovkový vstupný bod s PWA manifestom a bezpečným načítaním variabilných fontov.
- `manifest.json`, `sw.js`, `icons/` — inštalácia na plochu Android / iOS (PWA) a offline cache.
- `css/style.css` — švajčiarsky minimalizmus, pokojný anti-kinetózny kontrast a mobilné `safe-area` prispôsobenie.
- `js/data/glossary.js` — jednotný slovník pojmov **SK + EN** (zdroje: *typografia.xyz* Pala Bálika, dizertácia Michala Tornyaia a učebný text Samuela Čarnokého).
- `js/data/typefaces.js` — katalóg súčasných a klasických variabilných písiem (*Bricolage Grotesque*, *Newsreader*, *Fraunces*, *Syne*, *JetBrains Mono*, *Roboto Flex*, *Archivo*, *EB Garamond*, *Bodoni Moda*, *Playfair Display*) + jednotná diagnostická matica.
- `js/data/quizzes.js` — praktické 1-otázkové mikro-kvízy (1 tyrkysová gulička `?` na kolo, bez trestu za chybu).
- `js/engine/sdf.js` — obojstranný `560×560` Signed Distance Field + variabilné osi `wght`, `wdth`, `ital` bez deformácie.
- `js/engine/input.js` — senzor náklonu (`LABYRINT 360°` a `VOLANT`), multi-touch *Pinch-to-Kern / Pinch-to-Lead*, haptika (Android) a `Wake Lock`.
- `js/engine/audio.js` — jemné syntetizované Web Audio zvuky (nahrádzajú haptiku na iOS Safari).
- `js/engine/game.js` — hlavná 60 FPS slučka, cielené hľadanie anatómie od 2. kola, čiarkovaný obrys stojatého/kurzívy a diagnostika.
- `js/main.js` — slovník objavených pojmov (`SLOVNÍK`) a záverečná **Výsledková karta kampane** pre spätnú väzbu na hodine.

## Ako pridať vlastné `.woff2` písmo
1. Vytvor priečinok `fonts/` a nahraj súbor `.woff2` (ideálne variabilné písmo).
2. V `css/style.css` doplň `@font-face` s rozsahom `font-weight: 300 900;`.
3. V `js/data/typefaces.js` pridaj 15-riadkový záznam do zvoleného kola v `ROUND_POOL`.
