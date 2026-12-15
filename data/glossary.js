/**
 * Jednotný slovník typografických pojmov (SK + EN).
 * Terminológia vychádza zo slovníka typografia.xyz (Palo Bálik),
 * dizertačnej práce Michala Tornyaia (VŠVU, 2016) a učebného materiálu Samuela Čarnokého (TUKE).
 */

export const GLOSSARY = {
  // --- ANATÓMIA PÍSMOVÉHO ZNAKU ---
  driek: {
    sk: 'driek',
    en: 'stem',
    group: 'anatómia',
    def: 'Hlavný zvislý alebo šikmý ťah písmena, na ktorý nadväzujú oblúkovité ťahy, nábehy či serify.'
  },
  chrbtica: {
    sk: 'chrbtica',
    en: 'spine',
    group: 'anatómia',
    def: 'Hlavný zvlnený oblý ťah tvoriaci os písmena „S“.'
  },
  brusko: {
    sk: 'bruško',
    en: 'bowl',
    group: 'anatómia',
    def: 'Uzavretý oválny alebo kruhový ťah písmena (napr. b, d, o, a, R, B).'
  },
  dutina: {
    sk: 'dutina',
    en: 'counter',
    group: 'anatómia',
    def: 'Vnútorný biely priestor písmena, či už uzavretý (o, d) alebo čiastočne otvorený (c, e, s).'
  },
  slucka: {
    sk: 'slučka',
    en: 'loop',
    group: 'anatómia',
    def: 'Spodná uzavretá alebo otvorená časť dvojpodlažného písmena „g“.'
  },
  spojka: {
    sk: 'spojka',
    en: 'link',
    group: 'anatómia',
    def: 'Tenký spájajúci ťah medzi horným okom a dolnou slučkou dvojpodlažného „g“.'
  },
  ucho: {
    sk: 'ucho',
    en: 'ear',
    group: 'anatómia',
    def: 'Drobný výbehový ťah v hornej pravej časti písmena „g“ alebo zakončenie písmen „r“ a „f“.'
  },
  chvost: {
    sk: 'chvost',
    en: 'tail',
    group: 'anatómia',
    def: 'Výbehový spodný ťah písmen „Q“, „y“, „g“, „j“.'
  },
  noha: {
    sk: 'noha',
    en: 'leg',
    group: 'anatómia',
    def: 'Spodný šikmý ťah písmen „K“, „k“ a „R“ opierajúci sa o účiarie.'
  },
  rameno: {
    sk: 'rameno',
    en: 'arm',
    group: 'anatómia',
    def: 'Horizontálny alebo šikmý ťah otvorený na jednom či oboch koncoch (T, F, E, K, k).'
  },
  vidlica: {
    sk: 'vidlica',
    en: 'crotch',
    group: 'anatómia',
    def: 'Vnútorný uhol v stretávacom bode ramena a nohy písmena „K“ alebo „k“.'
  },
  obluk: {
    sk: 'oblúk',
    en: 'shoulder',
    group: 'anatómia',
    def: 'Klenba nadväzujúca na driek minusiek ako „h“, „n“, „m“ alebo horný oblúk „a“.'
  },
  priecka: {
    sk: 'priečka',
    en: 'crossbar',
    group: 'anatómia',
    def: 'Horizontálny ťah pretínajúci jeden driek — napr. na písmenách „f“ a „t“.'
  },
  priecnik: {
    sk: 'priečnik',
    en: 'cross stroke',
    group: 'anatómia',
    def: 'Horizontálny ťah spájajúci dva drieky dohromady — napr. na verzálkach „A“ a „H“.'
  },
  horny_spoj: {
    sk: 'horný spoj',
    en: 'apex',
    group: 'anatómia',
    def: 'Ostrý bod v hornej časti písmena, kde sa stretávajú dva šikmé ťahy (A, M, N, W).'
  },
  dolny_spoj: {
    sk: 'dolný spoj',
    en: 'vertex',
    group: 'anatómia',
    def: 'Ostrý bod v spodnej časti písmena, kde sa stretávajú dva šikmé ťahy (V, W, M).'
  },
  horny_dotah: {
    sk: 'horný doťah',
    en: 'ascender',
    group: 'anatómia',
    def: 'Ťah minusky presahujúci strednú doťažnicu smerom k hornej doťažnici (b, d, h, k, f).'
  },
  dolny_dotah: {
    sk: 'dolný doťah',
    en: 'descender',
    group: 'anatómia',
    def: 'Ťah minusky presahujúci účiarie smerom k dolnej doťažnici (p, g, q, y, kurzívové f).'
  },
  vybeh: {
    sk: 'výbeh',
    en: 'terminal',
    group: 'anatómia',
    def: 'Zakončenie ťahu bez serifu — napr. pätou, slzou, zrnom alebo ostrohou.'
  },
  slza: {
    sk: 'slza',
    en: 'teardrop terminal',
    group: 'anatómia',
    def: 'Kresbové zakončenie výbehu v tvare slzy (časté na a, c, f, r v antikvách).'
  },
  ostroha: {
    sk: 'ostroha',
    en: 'spur',
    group: 'anatómia',
    def: 'Malý výbežok v mieste stretu oblého a kolmého ťahu (b, q, a, G).'
  },
  pata: {
    sk: 'päta',
    en: 'foot',
    group: 'anatómia',
    def: 'Spodné kresbové zakončenie drieku na účiarí (a, b, d, u).'
  },
  serif: {
    sk: 'serif',
    en: 'serif',
    group: 'anatómia',
    def: 'Priečne zakončenie hlavného ťahu písmena (nesprávne označované ako „pätka“). Udržuje oko na riadku.'
  },
  nabeh: {
    sk: 'nábeh serifu',
    en: 'bracket',
    group: 'anatómia',
    def: 'Plynulý zaoblený alebo klinový prechod medzi serifom a driekom písmena.'
  },
  vlasovka: {
    sk: 'vlasovka',
    en: 'hairline',
    group: 'anatómia',
    def: 'Najtenší jemný ťah v kresbe písma s vysokým kontrastom.'
  },

  // --- OSNOVA, KONŠTRUKCIA A MIKROTYPOGRAFIA ---
  uciarie: {
    sk: 'účiarie',
    en: 'baseline',
    group: 'osnova',
    def: 'Základná vodorovná čiara písmovej osnovy, na ktorej sedia znaky.'
  },
  stredna_dotaznica: {
    sk: 'stredná doťažnica',
    en: 'x-height',
    group: 'osnova',
    def: 'Línia vymedzujúca strednú výšku minusiek bez doťahov (výška písmena „x“).'
  },
  pretahy: {
    sk: 'preťahy',
    en: 'overshoots',
    group: 'optika',
    def: 'Optický presah oblých a špicatých znakov (O, S, A) mierne nad doťažnicu a pod účiarie, aby pôsobili rovnako veľké.'
  },
  opticky_stred: {
    sk: 'optický stred',
    en: 'optical center',
    group: 'optika',
    def: 'Línia posunutá mierne nad matematický stred (napr. priečnik H, stred S), aby vrchná časť nepôsobila ťažšie.'
  },
  dynamicka_kostra: {
    sk: 'dynamická kostra',
    en: 'dynamic skeleton · translation',
    group: 'konštrukcia',
    def: 'Odvodená od ťahu plochého pierka (preklad) — vyosená šikmá os tieňovania a otvorenejšie dutiny.'
  },
  staticka_kostra: {
    sk: 'statická kostra',
    en: 'static skeleton · expansion',
    group: 'konštrukcia',
    def: 'Odvodená od ostrého pierka (expanzia) — kolmá zvislá os tieňovania a uzavretejšie dutiny.'
  },
  stojate_italika: {
    sk: 'stojaté vs. italika / kurzíva',
    en: 'upright vs. italic / cursive',
    group: 'varianty',
    def: 'Pravá kurzíva vychádza z ručného písma a mení tvar znaku (napr. a, g, f), kým naklonené písmo (oblique) len nakláňa stojatú kresbu.'
  },
  radenie: {
    sk: 'radenie písmen',
    en: 'kerning',
    group: 'mikrotypografia',
    def: 'Vyrovnávanie párovej medzery medzi konkrétnou dvojicou znakov (napr. AV, To) v tisícinách štvorčeka (em).'
  },
  riedenie: {
    sk: 'riedenie / prestrkávanie',
    en: 'tracking',
    group: 'mikrotypografia',
    def: 'Plošné zväčšovanie alebo zmenšovanie medziznakových medzier v celom označenom slove alebo odseku (v InDesigne cez Alt + ←/→).'
  },
  preklad: {
    sk: 'preklad riadkov',
    en: 'leading',
    group: 'mikrotypografia',
    def: 'Vertikálna vzdialenosť medzi účiariami riadkov; negatívny alebo príliš tesný preklad spôsobuje kolíziu doťahov.'
  },
  variabilne_pisma: {
    sk: 'variabilné písma',
    en: 'variable fonts',
    group: 'technológia',
    def: 'Pokročilý OpenType súbor, ktorý plynulo generuje rezy (hrúbka wght, šírka wdth) bez deformácie a straty ostrosti.'
  }
};

export function getTerm(id) {
  return GLOSSARY[id] || { sk: id, en: '', group: 'pojmy', def: '' };
}
