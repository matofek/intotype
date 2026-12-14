/**
 * Bleskové praktické mikro-otázky (1 tyrkysová gulička „?“ na kolo).
 * Presná slovenská terminológia podľa typografia.xyz, M. Tornyaia a S. Čarnokého,
 * doplnená o anglické ekvivalenty v zátvorkách.
 */

export const QUIZ_BANK = {
  single: [
    {
      q: 'Ako sa v slovenskej typografii správne nazýva optické prevýšenie oblých znakov (O, S, a) mierne nad doťažnicu a pod účiarie?',
      termId: 'pretahy',
      options: [
        'Preťahy (overshoots)',
        'Presah farieb (trapping)',
        'Riedenie sadzby (tracking)'
      ],
      correct: 0,
      why: 'Preťahy (overshoots) vyrovnávajú optický klam, pri ktorom by oblé znaky vyzerali menšie než rovné H.'
    },
    {
      q: 'Prečo písma s extrémnymi vlasovkami (hairlines) a vlasovými serifmi zlyhávajú na podsvietených orientačných tabuliach?',
      termId: 'vlasovka',
      options: [
        'Svetelná halácia pohltí najtenšie vlasovky a znak sa rozpadne',
        'Pretože majú vždy šikmú kaligrafickú os',
        'Pretože nemajú správne preťahy na oblúkoch'
      ],
      correct: 0,
      why: 'Ostré podsvietenie rozširuje svetlo do tela znaku; v takom kontexte lepšie funguje monolineárny ťah.'
    },
    {
      q: 'Aký je rozdiel medzi priečkou (crossbar) a priečnikom (cross stroke)?',
      termId: 'priecnik',
      options: [
        'Priečka pretína jeden driek (f, t), priečnik spája dva drieky (A, H)',
        'Priečka je len pri kurzíve, priečnik pri stojatom písme',
        'Sú to úplne zhodné synonymá bez rozdielu'
      ],
      correct: 0,
      why: 'Podľa slovníka typografia.xyz priečka pretína jeden driek (T, f, t) a priečnik spája dva drieky (A, H).'
    },
    {
      q: 'Prečo je horizontálny stred písmen H, E alebo S posunutý mierne nad ich matematický stred?',
      termId: 'opticky_stred',
      options: [
        'Leží v optickom strede (optical center), aby horná časť nepôsobila ťažšie',
        'Kvôli úspore miesta pre diakritiku nad znakom',
        'Je to historický pozostatok kovovej sadzby bez optického dôvodu'
      ],
      correct: 0,
      why: 'Pri matematickom polení vníma ľudské oko hornú polovicu ako väčšiu — optický stred tvar vyvažuje.'
    },
    {
      q: 'Podľa Tornyaia (a Noordzija) vzniká dynamická konštrukčná kostra (renesančná antikva) akým chirografickým princípom?',
      termId: 'dynamicka_kostra',
      options: [
        'Prekladom (translation) — ťahom zrezaného plochého pierka so šikmou osou',
        'Expanziou (expansion) — tlakom ostrého pierka s kolmou osou',
        'Čistým skládaním štvorcových pixelových modulov'
      ],
      correct: 0,
      why: 'Ploché pierko držené v konštantnom uhle vytvára kontrast prekladom a diagonálne vyosenie oblých znakov.'
    },
    {
      q: 'Aký je rozdiel medzi pravou kurzívou (cursive / true italic) a nakloneným písmom (oblique)?',
      termId: 'stojate_italika',
      options: [
        'Pravá kurzíva mení samotnú kresbu znakov (a, g, f), naklonené písmo len skláňa stojaté tvary',
        'Kurzíva sa používa iba pre nadpisy, naklonené písmo iba pre knihy',
        'Naklonené písmo má vždy serify, kurzíva je bezserifová'
      ],
      correct: 0,
      why: 'Pravá kurzíva vychádza z ručného písma (jednopodlažné a/g, dolný doťah na f), kým oblique iba nakláňa stojaté písmo.'
    },
    {
      q: 'Prečo je odborný termín „serif“ presnejší než zaužívané hovorové slovo „pätka“?',
      termId: 'serif',
      options: [
        'Serif sa nachádza aj v hornej časti drieku či na ramenách, nielen na spodnej päte',
        'Slovo „päta“ v typografii vôbec neexistuje',
        'Serif označuje výlučne moderné digitálne písma'
      ],
      correct: 0,
      why: 'Päta (foot) je len spodné zakončenie drieku na účiarí, zatiaľ čo serif môže byť horný, dolný, jednostranný aj obojstranný.'
    },
    {
      q: 'Čo prináša variabilné písmo (variable font) oproti umelému ztučneniu či roztiahnutiu (scaleX / stroke)?',
      termId: 'variabilne_pisma',
      options: [
        'Plynulú zmenu hrúbky (wght) a šírky (wdth) pri zachovaní optických korekcií a ostrých serifov',
        'Automaticky vyrovná každú sadzbu do bloku bez delenia slov',
        'Nahrádza potrebu nastavovať preklad riadkov'
      ],
      correct: 0,
      why: 'Variabilné písmo interpoluje autorom nakreslené obrysy, kým mechanické scaleX alebo stroke ničí proporcie aj serify.'
    }
  ],
  word: [
    {
      q: 'Aký je presný rozdiel medzi radením písmen (kerning) a riedením / prestrkávaním (tracking)?',
      termId: 'radenie',
      options: [
        'Radenie (kerning) vyrovnáva konkrétnu dvojicu znakov, riedenie (tracking) celý označený úsek',
        'Radenie mení výšku riadkov, riedenie medzery medzi slovami',
        'Riedenie sa používa len pri bezserifových písmach'
      ],
      correct: 0,
      why: 'Radenie (kerning) koriguje lokálne optické diery (napr. AV, To); riedenie (tracking) upravuje celý rozsah naraz.'
    },
    {
      q: 'Akou klávesovou skratkou v Adobe InDesigne a Illustratore upravíš radenie písmen (kerning) priamo medzi kurzorom?',
      termId: 'radenie',
      options: [
        'Alt / Option + šípka vľavo alebo vpravo',
        'Ctrl / Cmd + Enter',
        'Shift + Tab'
      ],
      correct: 0,
      why: 'Alt/Option + ←/→ upravuje párovú medzeru v tisícinách štvorčeka (em) presne ako v tejto hre.'
    },
    {
      q: 'Keď použiješ textové písmo (navrhnuté pre 9–11 pt) vo veľkom titulku (72 pt), čo je vhodné mikrotypograficky upraviť?',
      termId: 'riedenie',
      options: [
        'Jemne stiahnuť riedenie (tracking) aj preklad riadkov (leading)',
        'Výrazne roztiahnuť medzery medzi znakmi na +120 em',
        'Deformovať znaky horizontálnou mierkou na 80 %'
      ],
      correct: 0,
      why: 'Textové písma majú otvorenejšie medzerovanie pre malé stupne; vo veľkom titulku pôsobia bez stiahnutia rozpadnuto.'
    },
    {
      q: 'Prečo sa pri verzálkovej sadzbe (CAPS) často odporúča jemné kladné riedenie (+15 až +40 em)?',
      termId: 'riedenie',
      options: [
        'Verzálky sú stavané na kontakt s minuskami a vedľa seba pôsobia príliš tesne',
        'Aby sa zabránilo kolízii dolných doťahov',
        'Kvôli vyrovnaniu optického stredu písmena S'
      ],
      correct: 0,
      why: 'Mierne rozstrkanie verzálok zjednotí svetlosť (farbu) sadzby a výrazne zlepší čitateľnosť.'
    }
  ],
  block: [
    {
      q: 'Čo v typografii označuje pojem negatívny preklad (negative leading)?',
      termId: 'preklad',
      options: [
        'Preklad riadkov menší než bodová veľkosť písma — hrozí kolízia horných a dolných doťahov',
        'Zarovnanie odseku na pravé zastavenie',
        'Biele písmo vysádzané na tmavom pozadí'
      ],
      correct: 0,
      why: 'Ak je vzdialenosť účiarií menšia než stupeň písma, dolné doťahy (p, g, y) narážajú do horných (b, d, h).'
    },
    {
      q: 'Ako najčistejšie v Adobe InDesigne zabrániš tomu, aby jednoznaková predložka (v, s, z, k) ostala na konci riadku?',
      termId: 'preklad',
      options: [
        'Nedeliteľnou / pevnou medzerou (nonbreaking space) cez GREP štýl',
        'Vložením tvrdého Enteru pred každú predložku',
        'Znížením prekladu riadkov na 90 %'
      ],
      correct: 0,
      why: 'Pevná medzera automaticky stiahne predložku na ďalší riadok aj po zmene šírky stĺpca.'
    },
    {
      q: 'Čo vyjadruje pojem „farba sadzby“ (svetlosť sadzby) v typografii?',
      termId: 'dutina',
      options: [
        'Rovnomernosť šedého tónu textového bloku daná pomerom čiernych ťahov a bielych medzier',
        'Výber Pantone alebo CMYK odtieňa pre tlačovú farbu',
        'Počet ilustrácií na jednej dvojstrane'
      ],
      correct: 0,
      why: 'Kvalitná hladká sadzba pôsobí z odstupu ako rovnomerná šedá plocha bez bielych dier a riek.'
    },
    {
      q: 'Kedy vznikajú v textovom bloku rušivé biele „rieky“ a ako ich vyriešiš?',
      termId: 'preklad',
      options: [
        'V úzkom stĺpci zarovnanom do bloku bez delenia slov — pomôže zástavka vľavo alebo delenie slov',
        'Vždy pri použití serifového písma v tlači',
        'Keď je preklad riadkov väčší než 120 %'
      ],
      correct: 0,
      why: 'Pri krátkom riadku v bloku program naťahuje medzislovné medzery, ktoré sa opticky spájajú do zvislých pruhov.'
    }
  ]
};
