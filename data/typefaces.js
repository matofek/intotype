/**
 * Katalóg písiem a herných kôl (súčasná tvorba + klasické archetypy).
 *
 * JEDNOTNÁ DIAGNOSTICKÁ MATICA (podľa Tornyaia a typografia.xyz):
 * Každé písmo sa hodnotí cez rovnaké analytické kategórie (kostra, kontrast, serify, kresba),
 * takže si žiak buduje prenosnú diagnostickú zručnosť na akékoľvek písmo v praxi.
 *
 * AKO PRIDAŤ VLASTNÉ / ŠKOLSKÉ .woff2 PÍSMO:
 * 1. Vlož súbor do priečinka /fonts/ a zadeklaruj @font-face v css/style.css.
 * 2. Pridaj nový záznam do príslušnej skupiny v ROUND_POOL nižšie.
 */

export const TRAIT_CATALOG = {
  // Kategória 1: Konštrukčná kostra (Tornyai)
  skel_dynamic:  { cat: 'kostra',   sk: 'Dynamická kostra (preklad)',     en: 'dynamic · translation' },
  skel_static:   { cat: 'kostra',   sk: 'Statická kostra (expanzia)',     en: 'static · expansion' },
  skel_modular:  { cat: 'kostra',   sk: 'Modulárna / technická kostra',   en: 'modular construction' },
  skel_shape:    { cat: 'kostra',   sk: 'Tvarová / expresívna kostra',    en: 'shape-driven construction' },

  // Kategória 2: Kontrast ťahov
  cont_mono:     { cat: 'kontrast', sk: 'Monolineárny ťah',               en: 'low / monolinear contrast' },
  cont_med:      { cat: 'kontrast', sk: 'Stredný kontrast ťahov',         en: 'medium contrast' },
  cont_high:     { cat: 'kontrast', sk: 'Vysoký kontrast s vlasovkami',   en: 'high contrast · hairlines' },

  // Kategória 3: Zakončenie ťahov (serifové štýly podľa typografia.xyz)
  end_sans:      { cat: 'serif',    sk: 'Bezserifové písmo (grotesk)',    en: 'sans-serif' },
  end_bracket:   { cat: 'serif',    sk: 'Plynulý serif s nábehom',        en: 'bracketed serif' },
  end_hairline:  { cat: 'serif',    sk: 'Vlasový serif bez nábehu',       en: 'hairline serif' },
  end_slab:      { cat: 'serif',    sk: 'Doskový serif (egyptienka)',     en: 'slab serif' },

  // Kategória 4: Špecifiká kresby a rezov
  feat_double:   { cat: 'kresba',   sk: 'Dvojpodlažná kresba (a / g)',    en: 'double-storey' },
  feat_trueital: { cat: 'kresba',   sk: 'Pravá kurzíva mení tvar znaku',  en: 'true cursive / italic' },
  feat_oblique:  { cat: 'kresba',   sk: 'Naklonené písmo (len sklon)',    en: 'oblique / slanted' },
  feat_mono_w:   { cat: 'kresba',   sk: 'Neproporčná šírka znakov',       en: 'monospaced' },
  feat_wdth:     { cat: 'kresba',   sk: 'Variabilná os šírky (wdth)',     en: 'variable width axis' }
};

export const ROUND_POOL = {
  // =========================================================================
  // KOLO 1: OBJAVOVANIE ANATÓMIE (čistý pohyb, nulové prepínače -> čistý „wow“ efekt)
  // =========================================================================
  stage1_discover: [
    {
      id: 's1-S-bricolage',
      stage: 1,
      chapter: '01 · OBJAVOVANIE ZNAKU',
      title: 'Súčasný expresívny grotesk',
      fontName: 'Bricolage Grotesque',
      authorMeta: 'Mathieu Triay · 2023 (súčasná tvorba)',
      mode: 'single',
      anatomyMode: 'discover',
      abilities: { bold: false, extended: false, italic: false, kerning: false, leading: false },
      zoom: 3.65,
      slots: [
        { char: 'S', fontSize: 315, fontFamily: '"Bricolage Grotesque", sans-serif', baseWght: 700, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: 0.0, ry: 0.85 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'chrbtica', rx: 0.0, ry: 0.50 },
        { id: 't2', slot: 0, termId: 'vybeh', rx: 0.55, ry: 0.16 },
        { id: 't3', slot: 0, termId: 'vybeh', labelOverride: 'dolný výbeh', rx: -0.56, ry: 0.84 }
      ],
      correctTraits: ['skel_shape', 'cont_med', 'end_sans'],
      distractorTraits: ['skel_static', 'end_hairline', 'feat_mono_w']
    },
    {
      id: 's1-a-robotoflex',
      stage: 1,
      chapter: '01 · OBJAVOVANIE ZNAKU',
      title: 'Dvojpodlažný súčasný neogrotesk',
      fontName: 'Roboto Flex',
      authorMeta: 'Font Bureau / Google · variabilný neogrotesk',
      mode: 'single',
      anatomyMode: 'discover',
      abilities: { bold: false, extended: false, italic: false, kerning: false, leading: false },
      zoom: 3.60,
      slots: [
        { char: 'a', fontSize: 325, fontFamily: '"Roboto Flex", sans-serif', baseWght: 700, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.30, ry: 0.78 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'obluk', rx: 0.05, ry: 0.15 },
        { id: 't2', slot: 0, termId: 'brusko', rx: -0.55, ry: 0.72 },
        { id: 't3', slot: 0, termId: 'driek', rx: 0.62, ry: 0.65 }
      ],
      correctTraits: ['end_sans', 'cont_mono', 'feat_double'],
      distractorTraits: ['skel_dynamic', 'end_bracket', 'cont_high']
    },
    {
      id: 's1-g-jetbrains',
      stage: 1,
      chapter: '01 · OBJAVOVANIE ZNAKU',
      title: 'Technický neproporčný grotesk',
      fontName: 'JetBrains Mono',
      authorMeta: 'Philipp Nurullin · 2020 (súčasná tvorba)',
      mode: 'single',
      anatomyMode: 'discover',
      abilities: { bold: false, extended: false, italic: false, kerning: false, leading: false },
      zoom: 3.65,
      slots: [
        { char: 'g', fontSize: 305, fontFamily: '"JetBrains Mono", monospace', baseWght: 650, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.25, ry: 0.42 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'brusko', rx: -0.55, ry: 0.36 },
        { id: 't2', slot: 0, termId: 'driek', rx: 0.55, ry: 0.50 },
        { id: 't3', slot: 0, termId: 'chvost', rx: -0.15, ry: 0.90 }
      ],
      correctTraits: ['skel_modular', 'cont_mono', 'feat_mono_w'],
      distractorTraits: ['cont_high', 'end_hairline', 'feat_double']
    }
  ],

  // =========================================================================
  // KOLO 2: CIELENÉ HĽADANIE ANATÓMIE + HRÚBKA (wght) CEZ VLASOVKY
  // =========================================================================
  stage2_weight: [
    {
      id: 's2-R-bodoni',
      stage: 2,
      chapter: '02 · KONTRAST A VLASOVKY',
      title: 'Klasicistická statická antikva',
      fontName: 'Bodoni Moda',
      authorMeta: 'Indestructible Type · variabilný Didone',
      mode: 'single',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: false, kerning: false, leading: false },
      zoom: 3.70,
      slots: [
        { char: 'R', fontSize: 315, fontFamily: '"Bodoni Moda", serif', baseWght: 450, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.45, ry: 0.72 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'serif', rx: -0.62, ry: 0.94 },
        { id: 't2', slot: 0, termId: 'brusko', rx: 0.42, ry: 0.28 },
        { id: 't3', slot: 0, termId: 'noha', rx: 0.65, ry: 0.90 }
      ],
      correctTraits: ['skel_static', 'cont_high', 'end_hairline'],
      distractorTraits: ['skel_dynamic', 'cont_mono', 'end_sans']
    },
    {
      id: 's2-Q-newsreader',
      stage: 2,
      chapter: '02 · KONTRAST A VLASOVKY',
      title: 'Súčasná redakčná antikva',
      fontName: 'Newsreader',
      authorMeta: 'Production Type · 2021 (súčasná tvorba)',
      mode: 'single',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: false, kerning: false, leading: false },
      zoom: 3.65,
      slots: [
        { char: 'Q', fontSize: 285, fontFamily: '"Newsreader", Georgia, serif', baseWght: 450, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.78, ry: 0.44 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'brusko', rx: -0.82, ry: 0.42 },
        { id: 't2', slot: 0, termId: 'vlasovka', rx: 0.0, ry: 0.08 },
        { id: 't3', slot: 0, termId: 'chvost', rx: 0.60, ry: 0.92 }
      ],
      correctTraits: ['skel_dynamic', 'cont_med', 'end_bracket'],
      distractorTraits: ['end_sans', 'cont_mono', 'end_slab']
    },
    {
      id: 's2-k-fraunces',
      stage: 2,
      chapter: '02 · KONTRAST A VLASOVKY',
      title: 'Súčasná organická antikva',
      fontName: 'Fraunces',
      authorMeta: 'Undercase Type · 2020 (súčasná tvorba)',
      mode: 'single',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: false, kerning: false, leading: false },
      zoom: 3.70,
      slots: [
        { char: 'k', fontSize: 315, fontFamily: '"Fraunces", Georgia, serif', baseWght: 450, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.50, ry: 0.65 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'horny_dotah', rx: -0.55, ry: 0.12 },
        { id: 't2', slot: 0, termId: 'rameno', rx: 0.52, ry: 0.42 },
        { id: 't3', slot: 0, termId: 'noha', rx: 0.65, ry: 0.90 }
      ],
      correctTraits: ['skel_shape', 'cont_med', 'end_bracket'],
      distractorTraits: ['end_sans', 'end_hairline', 'cont_mono']
    },
    {
      id: 's2-a-syne',
      stage: 2,
      chapter: '02 · KONTRAST A VLASOVKY',
      title: 'Avantgardný kontrast v bezserifovom „a“',
      fontName: 'Syne',
      authorMeta: 'Bonjour Monde · 2017 (súčasná tvorba)',
      mode: 'single',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: false, kerning: false, leading: false },
      zoom: 3.55,
      slots: [
        { char: 'a', fontSize: 315, fontFamily: '"Syne", sans-serif', baseWght: 550, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.30, ry: 0.78 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'obluk', rx: 0.05, ry: 0.15 },
        { id: 't2', slot: 0, termId: 'brusko', rx: -0.55, ry: 0.72 },
        { id: 't3', slot: 0, termId: 'driek', rx: 0.62, ry: 0.65 }
      ],
      correctTraits: ['skel_shape', 'end_sans', 'feat_double'],
      distractorTraits: ['skel_dynamic', 'end_bracket', 'cont_mono']
    }
  ],

  // =========================================================================
  // KOLO 3: STOJATÉ ↔ ITALIKA / KURZÍVA ALEBO VARIABILNÁ ŠÍRKA (wdth)
  // =========================================================================
  stage3_axes: [
    {
      id: 's3-a-garamond',
      stage: 3,
      chapter: '03 · STOJATÉ VS. KURZÍVA',
      title: 'Zmena konštrukcie v pravej kurzíve',
      fontName: 'EB Garamond',
      authorMeta: 'Georg Duffner · renesančný archetyp',
      mode: 'single',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: true, kerning: false, leading: false },
      zoom: 3.65,
      slots: [
        { char: 'a', fontSize: 335, fontFamily: '"EB Garamond", Georgia, serif', baseWght: 450, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.35, ry: 0.76 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'slza', rx: -0.35, ry: 0.16 },
        { id: 't2', slot: 0, termId: 'brusko', rx: -0.58, ry: 0.72 },
        { id: 't3', slot: 0, termId: 'pata', rx: 0.65, ry: 0.88 }
      ],
      correctTraits: ['skel_dynamic', 'feat_trueital', 'feat_double'],
      distractorTraits: ['end_sans', 'feat_oblique', 'cont_mono']
    },
    {
      id: 's3-g-garamond',
      stage: 3,
      chapter: '03 · STOJATÉ VS. KURZÍVA',
      title: 'Dvojpodlažné „g“ a jeho kurzíva',
      fontName: 'EB Garamond',
      authorMeta: 'Georg Duffner · renesančný archetyp',
      mode: 'single',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: true, kerning: false, leading: false },
      zoom: 3.70,
      slots: [
        { char: 'g', fontSize: 315, fontFamily: '"EB Garamond", Georgia, serif', baseWght: 450, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: 0.0, ry: 0.88 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'slucka', rx: -0.35, ry: 0.86 },
        { id: 't2', slot: 0, termId: 'spojka', rx: -0.45, ry: 0.56 },
        { id: 't3', slot: 0, termId: 'ucho', rx: 0.62, ry: 0.14 }
      ],
      correctTraits: ['skel_dynamic', 'feat_double', 'feat_trueital'],
      distractorTraits: ['end_sans', 'cont_mono', 'feat_oblique']
    },
    {
      id: 's3-f-playfair',
      stage: 3,
      chapter: '03 · STOJATÉ VS. KURZÍVA',
      title: 'Kurzívový dolný doťah na „f“',
      fontName: 'Playfair Display',
      authorMeta: 'Claus Eggers Sørensen · titulková antikva',
      mode: 'single',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: true, kerning: false, leading: false },
      zoom: 3.55,
      slots: [
        { char: 'f', fontSize: 280, fontFamily: '"Playfair Display", serif', baseWght: 500, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.10, ry: 0.72 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'slza', rx: 0.48, ry: 0.12 },
        { id: 't2', slot: 0, termId: 'priecka', rx: 0.15, ry: 0.42 },
        { id: 't3', slot: 0, termId: 'serif', rx: -0.25, ry: 0.90 }
      ],
      correctTraits: ['cont_high', 'feat_trueital', 'end_bracket'],
      distractorTraits: ['end_sans', 'cont_mono', 'feat_oblique']
    },
    {
      id: 's3-a-archivo',
      stage: 3,
      chapter: '03 · ŠÍRKA (WDTH) & NAKLONENÉ',
      title: 'Variabilná šírka a naklonený grotesk',
      fontName: 'Archivo',
      authorMeta: 'Omnibus-Type · grotesk (wght + wdth + oblique)',
      mode: 'single',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: true, italic: true, kerning: false, leading: false },
      zoom: 3.65,
      slots: [
        { char: 'a', fontSize: 330, fontFamily: '"Archivo", sans-serif', baseWght: 500, boldWght: 900, baseWdth: 100, extWdth: 125, baseX: 0, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.35, ry: 0.78 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'obluk', rx: 0.05, ry: 0.14 },
        { id: 't2', slot: 0, termId: 'brusko', rx: -0.58, ry: 0.72 },
        { id: 't3', slot: 0, termId: 'ostroha', rx: 0.65, ry: 0.90 }
      ],
      correctTraits: ['end_sans', 'feat_oblique', 'feat_wdth'],
      distractorTraits: ['feat_trueital', 'end_hairline', 'cont_high']
    }
  ],

  // =========================================================================
  // KOLO 4: SLOVO A RIEDENIE (TRACKING) — 4-písmenové slová + odstup kamery pri Alt
  // =========================================================================
  stage4_kerning: [
    {
      id: 's4-TAKT-playfair',
      stage: 4,
      chapter: '04 · SLOVO A RIEDENIE (TRACKING)',
      title: 'Riedenie štvorpísmenového slova TAKT',
      fontName: 'Playfair Display',
      authorMeta: 'Titulková antikva · riedenie slova (tracking)',
      mode: 'word',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: true, kerning: true, leading: false },
      zoom: 3.15,
      overviewZoom: 1.14,
      kernScalePx: 0.44,
      slots: [
        { char: 'T', fontSize: 235, fontFamily: '"Playfair Display", serif', baseWght: 500, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: -204, baseY: 0 },
        { char: 'A', fontSize: 235, fontFamily: '"Playfair Display", serif', baseWght: 500, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: -68, baseY: 0 },
        { char: 'K', fontSize: 235, fontFamily: '"Playfair Display", serif', baseWght: 500, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 68, baseY: 0 },
        { char: 'T', fontSize: 235, fontFamily: '"Playfair Display", serif', baseWght: 500, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 204, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: 0.0, ry: 0.86 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'rameno', rx: -0.62, ry: 0.14 },
        { id: 't2', slot: 1, termId: 'horny_spoj', rx: 0.0, ry: 0.12 },
        { id: 't3', slot: 2, termId: 'vidlica', rx: 0.05, ry: 0.50 }
      ],
      correctTraits: ['skel_static', 'cont_high', 'end_bracket'],
      distractorTraits: ['end_sans', 'cont_mono', 'feat_mono_w']
    },
    {
      id: 's4-AVAT-newsreader',
      stage: 4,
      chapter: '04 · SLOVO A RIEDENIE (TRACKING)',
      title: 'Riedenie šikmých a previslých znakov AVAT',
      fontName: 'Newsreader',
      authorMeta: 'Production Type · 2021 (súčasná tvorba)',
      mode: 'word',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: true, kerning: true, leading: false },
      zoom: 3.15,
      overviewZoom: 1.14,
      kernScalePx: 0.44,
      slots: [
        { char: 'A', fontSize: 240, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: -204, baseY: 0 },
        { char: 'V', fontSize: 240, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: -68, baseY: 0 },
        { char: 'A', fontSize: 240, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 68, baseY: 0 },
        { char: 'T', fontSize: 240, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 204, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.45, ry: 0.86 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'priecnik', rx: 0.0, ry: 0.65 },
        { id: 't2', slot: 1, termId: 'dolny_spoj', rx: 0.0, ry: 0.88 },
        { id: 't3', slot: 3, termId: 'serif', rx: 0.0, ry: 0.92 }
      ],
      correctTraits: ['skel_dynamic', 'cont_med', 'end_bracket'],
      distractorTraits: ['end_sans', 'cont_mono', 'end_hairline']
    },
    {
      id: 's4-VAWY-robotoflex',
      stage: 4,
      chapter: '04 · SLOVO A RIEDENIE (TRACKING)',
      title: 'Variabilná šírka a riedenie slova VAWY',
      fontName: 'Roboto Flex',
      authorMeta: 'Font Bureau / Google · variabilný grotesk',
      mode: 'word',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: true, italic: false, kerning: true, leading: false },
      zoom: 3.05,
      overviewZoom: 1.08,
      kernScalePx: 0.46,
      slots: [
        { char: 'V', fontSize: 230, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 130, baseX: -216, baseY: 0 },
        { char: 'A', fontSize: 230, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 130, baseX: -72, baseY: 0 },
        { char: 'W', fontSize: 230, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 130, baseX: 72, baseY: 0 },
        { char: 'Y', fontSize: 230, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 130, baseX: 216, baseY: 0 }
      ],
      spawnAnchor: { slot: 0, rx: -0.45, ry: 0.25 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'dolny_spoj', rx: 0.0, ry: 0.88 },
        { id: 't2', slot: 1, termId: 'priecnik', rx: 0.0, ry: 0.66 },
        { id: 't3', slot: 2, termId: 'horny_spoj', rx: 0.0, ry: 0.24 }
      ],
      correctTraits: ['end_sans', 'cont_mono', 'feat_wdth'],
      distractorTraits: ['cont_high', 'end_hairline', 'skel_dynamic']
    }
  ],

  // =========================================================================
  // KOLO 5: SADZBA A PREKLAD RIADKOV (LEADING) — dva celé riadky slov nad sebou
  // =========================================================================
  stage5_leading: [
    {
      id: 's5-typHra-playfair',
      stage: 5,
      chapter: '05 · SADZBA A PREKLAD (LEADING)',
      title: 'Preklad dvoch riadkov: typ / Hra',
      fontName: 'Playfair Display',
      authorMeta: 'Kolízia dolného doťahu „p“ s druhým riadkom',
      mode: 'block',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: true, kerning: false, leading: true },
      zoom: 3.05,
      overviewZoom: 1.12,
      leadScalePx: 0.55,
      slots: [
        { row: 0, char: 't', fontSize: 215, fontFamily: '"Playfair Display", serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: -116, baseY: -126 },
        { row: 0, char: 'y', fontSize: 215, fontFamily: '"Playfair Display", serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 0, baseY: -126 },
        { row: 0, char: 'p', fontSize: 215, fontFamily: '"Playfair Display", serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 116, baseY: -126 },
        { row: 1, char: 'H', fontSize: 215, fontFamily: '"Playfair Display", serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: -122, baseY: 126 },
        { row: 1, char: 'r', fontSize: 215, fontFamily: '"Playfair Display", serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 4, baseY: 126 },
        { row: 1, char: 'a', fontSize: 215, fontFamily: '"Playfair Display", serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 100, baseX: 114, baseY: 126 }
      ],
      spawnAnchor: { slot: 2, rx: 0.35, ry: 0.36 },
      anatomyTargets: [
        { id: 't1', slot: 2, termId: 'dolny_dotah', rx: -0.45, ry: 0.90 },
        { id: 't2', slot: 3, termId: 'priecnik', rx: 0.0, ry: 0.52 },
        { id: 't3', slot: 4, termId: 'slza', rx: 0.55, ry: 0.16 }
      ],
      correctTraits: ['skel_static', 'cont_high', 'end_bracket'],
      distractorTraits: ['end_sans', 'cont_mono', 'feat_mono_w']
    },
    {
      id: 's5-gdybhk-newsreader',
      stage: 5,
      chapter: '05 · SADZBA A PREKLAD (LEADING)',
      title: 'Preklad dvoch riadkov: gdy / bhk',
      fontName: 'Newsreader',
      authorMeta: 'Production Type · 2021 (súčasná tvorba)',
      mode: 'block',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: false, italic: true, kerning: false, leading: true },
      zoom: 3.05,
      overviewZoom: 1.12,
      leadScalePx: 0.55,
      slots: [
        { row: 0, char: 'g', fontSize: 220, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: -120, baseY: -124 },
        { row: 0, char: 'd', fontSize: 220, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 0, baseY: -124 },
        { row: 0, char: 'y', fontSize: 220, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 120, baseY: -124 },
        { row: 1, char: 'b', fontSize: 220, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: -120, baseY: 124 },
        { row: 1, char: 'h', fontSize: 220, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 0, baseY: 124 },
        { row: 1, char: 'k', fontSize: 220, fontFamily: '"Newsreader", Georgia, serif', baseWght: 500, boldWght: 800, baseWdth: 100, extWdth: 100, baseX: 120, baseY: 124 }
      ],
      spawnAnchor: { slot: 0, rx: -0.25, ry: 0.34 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'slucka', rx: 0.0, ry: 0.88 },
        { id: 't2', slot: 4, termId: 'horny_dotah', rx: -0.52, ry: 0.14 },
        { id: 't3', slot: 5, termId: 'vidlica', rx: 0.05, ry: 0.52 }
      ],
      correctTraits: ['skel_dynamic', 'cont_med', 'feat_double'],
      distractorTraits: ['end_sans', 'cont_mono', 'end_hairline']
    },
    {
      id: 's5-ypgbdh-robotoflex',
      stage: 5,
      chapter: '05 · SADZBA A PREKLAD (LEADING)',
      title: 'Tesný preklad bezserifových riadkov: ypg / bdh',
      fontName: 'Roboto Flex',
      authorMeta: 'Variabilný neogrotesk · wght + wdth',
      mode: 'block',
      anatomyMode: 'targeted',
      abilities: { bold: true, extended: true, italic: false, kerning: false, leading: true },
      zoom: 3.00,
      overviewZoom: 1.08,
      leadScalePx: 0.55,
      slots: [
        { row: 0, char: 'y', fontSize: 220, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 132, baseX: -122, baseY: -124 },
        { row: 0, char: 'p', fontSize: 220, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 132, baseX: 0, baseY: -124 },
        { row: 0, char: 'g', fontSize: 220, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 132, baseX: 122, baseY: -124 },
        { row: 1, char: 'b', fontSize: 220, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 132, baseX: -122, baseY: 124 },
        { row: 1, char: 'd', fontSize: 220, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 132, baseX: 0, baseY: 124 },
        { row: 1, char: 'h', fontSize: 220, fontFamily: '"Roboto Flex", sans-serif', baseWght: 550, boldWght: 900, baseWdth: 100, extWdth: 132, baseX: 122, baseY: 124 }
      ],
      spawnAnchor: { slot: 0, rx: -0.45, ry: 0.25 },
      anatomyTargets: [
        { id: 't1', slot: 0, termId: 'chvost', rx: -0.25, ry: 0.88 },
        { id: 't2', slot: 1, termId: 'brusko', rx: 0.52, ry: 0.36 },
        { id: 't3', slot: 5, termId: 'obluk', rx: 0.05, ry: 0.45 }
      ],
      correctTraits: ['end_sans', 'cont_mono', 'feat_wdth'],
      distractorTraits: ['end_hairline', 'cont_high', 'skel_dynamic']
    }
  ]
};

export function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildCampaign() {
  const s1 = shuffle(ROUND_POOL.stage1_discover)[0];
  const s2 = shuffle(ROUND_POOL.stage2_weight)[0];
  const s3 = shuffle(ROUND_POOL.stage3_axes)[0];
  const s4 = shuffle(ROUND_POOL.stage4_kerning)[0];
  const s5 = shuffle(ROUND_POOL.stage5_leading)[0];

  return [s1, s2, s3, s4, s5].map((lvl, idx) => {
    const tags = shuffle([
      ...lvl.correctTraits.map((id) => ({ id, ...TRAIT_CATALOG[id], correct: true })),
      ...lvl.distractorTraits.map((id) => ({ id, ...TRAIT_CATALOG[id], correct: false }))
    ]);
    return {
      ...lvl,
      roundNum: idx + 1,
      tags
    };
  });
}
