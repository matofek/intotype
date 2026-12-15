import { GLOSSARY, getTerm } from '../data/glossary.js';
import { TRAIT_CATALOG, buildCampaign, shuffle } from '../data/typefaces.js';
import { QUIZ_BANK } from '../data/quizzes.js';
import { sound } from './audio.js';
import {
  BALL_R_NORMAL,
  BALL_R_VISUAL_SQUEEZE,
  BALL_R_PHYS_SQUEEZE,
  applyVariableFont,
  ensureLevelFontsLoaded,
  buildSlotRuntime,
  calibrateBridgeRange,
  computeReachableMask,
  findBestReachableSpawn,
  isPointReachable,
  snapInsideSlot,
  findVariableBonusOrbs,
  sampleSDFGrid
} from './sdf.js';
import {
  haptic,
  requestWakeLock,
  releaseWakeLock,
  mapOrientationToScreen
} from './input.js';

const PALETTES = {
  calm: {
    name: 'JEMNÝ',
    bg: '#2D2C2A',
    glyph: '#B8B3A8',
    wheelBody: '#2A2927',
    wheelHub: '#B8B3A8',
    accentRed: '#C83B2B',
    accentOchre: '#C99636',
    accentQuiz: '#2E8A7D',
    guideCap: 'rgba(216, 212, 202, 0.14)',
    guideBase: 'rgba(216, 212, 202, 0.25)',
    guideX: 'rgba(200, 59, 43, 0.42)',
    axisCenter: 'rgba(216, 212, 202, 0.06)'
  },
  medium: {
    name: 'STREDNÝ',
    bg: '#201F1E',
    glyph: '#DAD6CC',
    wheelBody: '#1F1E1D',
    wheelHub: '#DAD6CC',
    accentRed: '#D13223',
    accentOchre: '#D99B26',
    accentQuiz: '#38A897',
    guideCap: 'rgba(243, 241, 236, 0.16)',
    guideBase: 'rgba(243, 241, 236, 0.30)',
    guideX: 'rgba(209, 50, 35, 0.48)',
    axisCenter: 'rgba(243, 241, 236, 0.07)'
  }
};

const STORAGE_BEST_KEY = 'glyph_roll_best_score_v1';

export function createGame(elements, callbacks = {}) {
  const {
    arenaWrap,
    canvas,
    sideSlot,
    dockLeft,
    roundTabs,
    headerSub,
    glossaryCountEl,
    btnTilt,
    btnTiltMode,
    btnCalib,
    btnPal,
    btnSound,
    btnReset,
    btnFsInner
  } = elements;

  let rafId = null;
  let lastTs = 0;
  let loadToken = 0;
  let orientHandler = null;
  let touchPadEl = null;
  let repeatTimeout = null;
  let repeatInterval = null;
  let altPressTs = 0;
  let arrowUsedDuringAlt = false;

  const keys = { left: false, right: false, bold: false, extended: false };
  const physKeys = { alt: false, left: false, right: false, up: false, down: false };

  const state = {
    campaign: [],
    levelIdx: 0,
    phase: 'loading', // 'loading' | 'playing' | 'won' | 'all_won'
    pausedByDrawer: false,
    paletteKey: 'calm',
    isPseudoFs: false,
    isTouchDevice: window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches || window.innerWidth <= 900,
    hapticsOn: true,

    // Tilt (Android / iOS)
    tiltEnabled: false,
    tiltMode: 'labyrinth',
    tiltCalibrated: false,
    tiltRawX: 0,
    tiltRawY: 0,
    tiltZeroX: 0,
    tiltZeroY: 0,
    tiltX: 0,
    tiltY: 0,

    // Axes & Camera (vrátane odstupu od monitora pri podržaní Alt)
    theta: 0,
    omega: 0,
    rotCur: 0,
    pivotCurX: 0,
    pivotCurY: 0,
    zoomCur: 3.65,
    zoomTarget: 3.65,
    extAmount: 0.0,
    boldAmount: 0.0,
    boldEnergy: 100,
    isItalic: false,
    showGhost: true,

    // Kerning & Leading (Option B — labeled collision bridge with 10s return)
    kernEm: 0,
    kernMin: -220,
    kernMax: 40,
    kernTimer: 0,
    leadEm: 0,
    leadMin: -220,
    leadMax: 40,
    leadTimer: 0,
    slotsOverlapping: false,
    overlapCenter: null,
    mobileAltHeld: false,
    mobileAltSticky: false,

    // Entities
    slots: [],
    spawnWorld: { x: 0, y: 0, ownerIdx: 0 },
    ball: { x: 0, y: 0, vx: 0, vy: 0, ownerIdx: 0, safeX: 0, safeY: 0, spinAngle: 0, spinOmega: 0 },
    hopCooldown: 0,
    redOrbs: [],
    ochreOrbs: [],
    quizOrbs: [],
    activeQuiz: null,

    // Anti-farming & student evaluation metrics
    collectedKeys: new Set(),
    usedQuizIds: new Set(),
    discoveredTerms: new Set(['uciarie', 'stredna_dotaznica']),
    diagCollapsed: false,
    pickedTags: [],
    diagMessage: '',
    diagTries: 0,
    diagStats: {
      totalChecks: 0,
      firstTryWins: 0,
      wrongByCategory: { kostra: 0, kontrast: 0, serif: 0, kresba: 0 }
    },
    quizStats: { right: 0, total: 0 },
    anatomyMistakes: 0,

    toast: '',
    toastTimer: 0,
    score: 0,
    bestScore: Number(localStorage.getItem(STORAGE_BEST_KEY) || 0),
    elapsed: 0
  };

  function getLevel() {
    return state.campaign[state.levelIdx] || state.campaign[0];
  }

  function orbKey(lvlId, kind, itemId) {
    return `${lvlId}:${kind}:${itemId}`;
  }

  function getCurrentPhysRadius() {
    return BALL_R_NORMAL + (BALL_R_PHYS_SQUEEZE - BALL_R_NORMAL) * state.boldAmount;
  }

  function getCurrentVisualRadius() {
    return BALL_R_NORMAL + (BALL_R_VISUAL_SQUEEZE - BALL_R_NORMAL) * state.boldAmount;
  }

  function showToast(text, duration = 2.6) {
    state.toast = text;
    state.toastTimer = duration;
  }

  function recordTerm(termId) {
    if (!termId || !GLOSSARY[termId]) return;
    if (!state.discoveredTerms.has(termId)) {
      state.discoveredTerms.add(termId);
      if (glossaryCountEl) glossaryCountEl.textContent = String(state.discoveredTerms.size);
    }
  }

  function getActiveTargetOrb() {
    const lvl = getLevel();
    if (!lvl || lvl.anatomyMode !== 'targeted') return null;
    return state.redOrbs.find((o) => !o.taken) || null;
  }

  function saveBestScore() {
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      try {
        localStorage.setItem(STORAGE_BEST_KEY, String(state.bestScore));
      } catch {
        // Ignoruj v súkromnom režime
      }
    }
  }

  // =========================================================================
  // KVÍZOVÉ GULIČKY (PRESNE 1 NA KOLO)
  // =========================================================================

  function pickQuizForMode(mode) {
    const pool = QUIZ_BANK[mode] || QUIZ_BANK.single;
    const fresh = shuffle(pool.filter((item) => !state.usedQuizIds.has(item.q)));
    const chosen = fresh[0] || shuffle(pool)[0];
    state.usedQuizIds.add(chosen.q);
    return chosen;
  }

  function findSingleQuizOrb(lvl, slots, spawnPt, redOrbs, reachableMasks) {
    const rawQ = pickQuizForMode(lvl.mode);
    const sIdx = slots.length > 1 ? 1 : 0;
    const sl = slots[sIdx];
    const rMask = reachableMasks?.[sIdx] || null;
    const sdf = lvl.abilities.bold ? sl.sdfBold : sl.sdfReg;
    const { minX, maxX, minY, maxY } = sl.bbox;

    const avoid = [
      ...(sIdx === lvl.spawnAnchor.slot ? [spawnPt] : []),
      ...redOrbs.filter((r) => r.slotIdx === sIdx)
    ];

    let best = null;
    let bestScore = -1e9;
    for (let y = Math.floor(minY) + 10; y <= Math.ceil(maxY) - 10; y += 5) {
      for (let x = Math.floor(minX) + 10; x <= Math.ceil(maxX) - 10; x += 5) {
        if (rMask && !isPointReachable(rMask, x, y)) continue;
        const d = sampleSDFGrid(sdf, x, y);
        if (d < BALL_R_NORMAL + 1.2) continue;
        let minDist = 1e9;
        for (let k = 0; k < avoid.length; k += 1) {
          const dist = Math.hypot(avoid[k].lx - x, avoid[k].ly - y);
          if (dist < minDist) minDist = dist;
        }
        if (minDist < 42) continue;
        const idealTrackD = BALL_R_NORMAL + 2.4;
        const wallPenalty = Math.abs(d - idealTrackD) * 3.0;
        const score = minDist - wallPenalty;
        if (score > bestScore) {
          bestScore = score;
          best = { lx: x, ly: y };
        }
      }
    }

    if (!best) return [];
    const shuffledOpts = shuffle(rawQ.options.map((text, idx) => ({ text, isCorrect: idx === rawQ.correct })));
    return [{
      id: `q-${sIdx}`,
      slotIdx: sIdx,
      lx: best.lx,
      ly: best.ly,
      taken: false,
      answered: false,
      question: rawQ.q,
      termId: rawQ.termId,
      options: shuffledOpts,
      why: rawQ.why
    }];
  }

  // =========================================================================
  // KAMPAŇ A NAČÍTANIE KOLA (BEZ STRATY FULLSCREENU)
  // =========================================================================

  function startNewCampaign() {
    state.collectedKeys = new Set();
    state.usedQuizIds = new Set();
    state.discoveredTerms = new Set(['uciarie', 'stredna_dotaznica']);
    state.diagStats = {
      totalChecks: 0,
      firstTryWins: 0,
      wrongByCategory: { kostra: 0, kontrast: 0, serif: 0, kresba: 0 }
    };
    state.quizStats = { right: 0, total: 0 };
    state.anatomyMistakes = 0;
    state.campaign = buildCampaign();
    if (glossaryCountEl) glossaryCountEl.textContent = String(state.discoveredTerms.size);
    loadLevel(0, true);
  }

  async function loadLevel(idx, resetScore = false) {
    loadToken += 1;
    const myToken = loadToken;

    if (resetScore) {
      state.score = 0;
      state.collectedKeys = new Set();
    }
    state.levelIdx = idx;
    state.phase = 'loading';
    state.diagCollapsed = false;
    state.activeQuiz = null;
    state.slots = [];

    const lvl = getLevel();
    syncUI();
    resizeCanvas();

    await ensureLevelFontsLoaded(lvl);
    if (myToken !== loadToken) return;

    state.phase = 'playing';
    state.theta = 0;
    state.omega = 0;
    state.zoomCur = lvl.zoom;
    state.zoomTarget = lvl.zoom;
    state.extAmount = 0.0;
    state.boldAmount = 0.0;
    state.boldEnergy = 100;
    state.isItalic = false;
    state.kernEm = 0;
    state.kernTimer = 0;
    state.leadEm = 0;
    state.leadTimer = 0;
    state.slotsOverlapping = false;
    state.overlapCenter = null;
    state.mobileAltHeld = false;
    state.mobileAltSticky = false;
    stopArrowRepeat();
    state.pickedTags = [];
    state.diagMessage = '';
    state.diagTries = 0;
    state.elapsed = 0;
    state.toast = '';
    state.toastTimer = 0;

    if (lvl.abilities.bold) recordTerm('variabilne_pisma');
    if (lvl.abilities.italic) recordTerm('stojate_italika');
    if (lvl.abilities.kerning) { recordTerm('radenie'); recordTerm('riedenie'); }
    if (lvl.abilities.leading) recordTerm('preklad');

    // Zdieľané účiarie pre dvojicu znakov v slove
    let sharedBaseline = null;
    if (lvl.mode === 'word' && lvl.slots.length > 1) {
      const probe = document.createElement('canvas');
      probe.width = 64;
      probe.height = 64;
      const pCtx = probe.getContext('2d');
      const s0 = lvl.slots[0];
      applyVariableFont(pCtx, s0, s0.baseWght, 100, true, false);
      const mPair = pCtx.measureText(lvl.slots.map((s) => s.char).join('') + 'H');
      const asc = mPair.actualBoundingBoxAscent || s0.fontSize * 0.72;
      const desc = mPair.actualBoundingBoxDescent || s0.fontSize * 0.12;
      sharedBaseline = (asc - desc) / 2;
    }

    state.slots = lvl.slots.map((s) => buildSlotRuntime(s, sharedBaseline, Boolean(lvl.abilities.italic), Boolean(lvl.abilities.bold)));
    const bridge = calibrateBridgeRange(lvl, state.slots);
    state.kernMin = bridge.kernMin;
    state.kernMax = bridge.kernMax;
    state.leadMin = bridge.leadMin;
    state.leadMax = bridge.leadMax;

    const useBoldForNav = Boolean(lvl.abilities.bold);
    const spawnSlot = state.slots[lvl.spawnAnchor.slot];
    // Štartovací bod je vždy v najväčšom súvislom komponente písmena (nikdy v odrezanej kapse)
    const sp = findBestReachableSpawn(spawnSlot, lvl.spawnAnchor.rx, lvl.spawnAnchor.ry, useBoldForNav);
    const bx = spawnSlot.curX + sp.lx;
    const by = spawnSlot.curY + sp.ly;
    state.spawnWorld = { x: bx, y: by, ownerIdx: lvl.spawnAnchor.slot };
    state.pivotCurX = bx;
    state.pivotCurY = by;
    state.rotCur = 0;
    state.ball = {
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      ownerIdx: lvl.spawnAnchor.slot,
      safeX: bx,
      safeY: by,
      spinAngle: 0,
      spinOmega: 0
    };

    // Vypočítaj presné BFS masky fyzickej dosiahnuteľnosti pre každý slot
    const reachableMasks = state.slots.map((sl, sIdx) => {
      const seed = sIdx === lvl.spawnAnchor.slot
        ? sp
        : findBestReachableSpawn(sl, 0, 0.5, useBoldForNav);
      return computeReachableMask(sl, seed.lx, seed.ly, useBoldForNav);
    });

    const placedRed = [];
    state.redOrbs = lvl.anatomyTargets.map((t) => {
      const sl = state.slots[t.slot];
      const avoidSameSlot = [
        ...(t.slot === lvl.spawnAnchor.slot ? [sp] : []),
        ...placedRed.filter((p) => p.slotIdx === t.slot)
      ];
      const snapped = snapInsideSlot(sl, t.rx, t.ry, useBoldForNav, reachableMasks[t.slot], avoidSameSlot);
      const term = getTerm(t.termId);
      const key = orbKey(lvl.id, 'red', t.id);
      const orb = {
        id: t.id,
        key,
        slotIdx: t.slot,
        lx: snapped.lx,
        ly: snapped.ly,
        termId: t.termId,
        sk: t.labelOverride || term.sk,
        en: term.en,
        def: term.def,
        taken: state.collectedKeys.has(key),
        revealTimer: 0,
        wrongCooldown: 0
      };
      placedRed.push(orb);
      return orb;
    });

    const primarySlot = state.slots[0];
    const avoid0 = [sp, ...state.redOrbs.filter((r) => r.slotIdx === 0)];
    state.ochreOrbs = findVariableBonusOrbs(primarySlot, avoid0, lvl).map((o) => {
      const key = orbKey(lvl.id, 'och', o.id);
      return { ...o, key, taken: state.collectedKeys.has(key) };
    });

    state.quizOrbs = findSingleQuizOrb(lvl, state.slots, sp, state.redOrbs, reachableMasks).map((q) => {
      const key = orbKey(lvl.id, 'quiz', q.id);
      const done = state.collectedKeys.has(key);
      return { ...q, key, taken: done, answered: done };
    });

    if (state.collectedKeys.has(orbKey(lvl.id, 'diag', 'solved'))) {
      state.phase = state.levelIdx + 1 >= state.campaign.length ? 'all_won' : 'won';
      state.zoomTarget = lvl.mode === 'single' ? 1.05 : 0.88;
      state.zoomCur = state.zoomTarget;
    }

    syncUI();
    resizeCanvas();
  }

  function resetBallToSpawn() {
    if (state.phase !== 'playing' || state.slots.length === 0) return;
    const sp = state.spawnWorld;
    state.isItalic = false;
    state.extAmount = 0;
    state.boldAmount = 0;
    state.kernEm = 0;
    state.kernTimer = 0;
    state.leadEm = 0;
    state.leadTimer = 0;
    state.slotsOverlapping = false;
    state.overlapCenter = null;
    state.mobileAltHeld = false;
    state.mobileAltSticky = false;
    stopArrowRepeat();
    state.theta = 0;
    state.omega = 0;
    state.slots.forEach((sl) => {
      sl.curX = sl.baseX;
      sl.curY = sl.baseY;
    });
    state.ball = {
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      ownerIdx: sp.ownerIdx,
      safeX: sp.x,
      safeY: sp.y,
      spinAngle: 0,
      spinOmega: 0
    };
    sound.tick();
    showToast('KOLIESKO VRÁTENÉ NA ŠTART (POZBIERANÉ BODY ZOSTÁVAJÚ)', 2.0);
    syncUI();
  }

  // =========================================================================
  // OVLÁDANIE REZOV, RADENIA (KERNING), PREKLADU (LEADING) A NÁKLONU
  // =========================================================================

  function sampleSlotSDF(sl, lx, ly, bAmt = state.boldAmount, eAmt = state.extAmount, ital = state.isItalic) {
    const useItal = ital && sl.italicSupported;
    const sReg = useItal ? sl.sdfItalReg : sl.sdfReg;
    const sBold = useItal ? sl.sdfItalBold : sl.sdfBold;
    const d00 = sampleSDFGrid(sReg, lx, ly);
    const d10 = sampleSDFGrid(sBold, lx, ly);

    if (sl.wdthSupported && eAmt > 0.001) {
      const sExt = useItal ? sl.sdfItalExt : sl.sdfExt;
      const sBoldExt = useItal ? sl.sdfItalBoldExt : sl.sdfBoldExt;
      const d01 = sampleSDFGrid(sExt, lx, ly);
      const d11 = sampleSDFGrid(sBoldExt, lx, ly);
      const top = d00 + (d10 - d00) * bAmt;
      const bot = d01 + (d11 - d01) * bAmt;
      return top + (bot - top) * eAmt;
    }
    return d00 + (d10 - d00) * bAmt;
  }

  function sampleWorldSDF(wx, wy, bAmt = state.boldAmount, eAmt = state.extAmount, ital = state.isItalic) {
    let bestD = -1e6;
    let bestIdx = state.ball.ownerIdx;

    for (let i = 0; i < state.slots.length; i += 1) {
      const sl = state.slots[i];
      const d = sampleSlotSDF(sl, wx - sl.curX, wy - sl.curY, bAmt, eAmt, ital);
      if (d > bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return { d: bestD, ownerIdx: bestIdx };
  }

  /**
   * Skutočná geometrická detekcia prekryvu / kolízie dvoch znakov priamo cez ich SDF.
   * Funguje presne bez ohľadu na font, kurzívu či šírku (žiadne odhadnuté fixné prahy).
   */
  function updateSlotOverlapState() {
    const lvl = getLevel();
    if (!lvl || state.slots.length < 2 || (!lvl.abilities.kerning && !lvl.abilities.leading)) {
      state.slotsOverlapping = false;
      state.overlapCenter = null;
      return;
    }

    const pad = 14;
    let count = 0;
    let sumX = 0;
    let sumY = 0;

    for (let i = 0; i < state.slots.length; i += 1) {
      const s0 = state.slots[i];
      for (let j = i + 1; j < state.slots.length; j += 1) {
        const s1 = state.slots[j];
        const xMin = Math.max(s0.bbox.minX - pad + s0.curX, s1.bbox.minX - pad + s1.curX);
        const xMax = Math.min(s0.bbox.maxX + pad + s0.curX, s1.bbox.maxX + pad + s1.curX);
        const yMin = Math.max(s0.bbox.minY - pad + s0.curY, s1.bbox.minY - pad + s1.curY);
        const yMax = Math.min(s0.bbox.maxY + pad + s0.curY, s1.bbox.maxY + pad + s1.curY);
        if (xMax <= xMin || yMax <= yMin) continue;

        for (let y = yMin; y <= yMax; y += 5) {
          for (let x = xMin; x <= xMax; x += 5) {
            const d0 = sampleSlotSDF(s0, x - s0.curX, y - s0.curY);
            if (d0 <= 0.25) continue;
            const d1 = sampleSlotSDF(s1, x - s1.curX, y - s1.curY);
            if (d1 > 0.25) {
              count += 1;
              sumX += x;
              sumY += y;
            }
          }
        }
      }
    }

    const wasOverlapping = state.slotsOverlapping;
    const nowOverlapping = count >= 2;
    state.slotsOverlapping = nowOverlapping;
    state.overlapCenter = nowOverlapping ? { x: sumX / count, y: sumY / count } : null;

    if (!wasOverlapping && nowOverlapping && state.phase === 'playing') {
      sound.wrongNode();
      haptic([24], state.hapticsOn);
      const msg = lvl.abilities.kerning
        ? '⚠ KOLÍZIA ZNAKOV! Znaky sa prekrývajú — porucha sadzby (návrat o 10 s)'
        : '⚠ NEGATÍVNY PREKLAD! Doťahy sa prekrývajú — porucha sadzby (návrat o 10 s)';
      showToast(msg, 3.2);
    }
  }

  function isAltOverviewActive() {
    const lvl = getLevel();
    if (!lvl || state.phase !== 'playing') return false;
    if (!lvl.abilities.kerning && !lvl.abilities.leading) return false;
    return physKeys.alt || isMobileAltActive();
  }

  function isMobileAltActive() {
    return state.mobileAltHeld || state.mobileAltSticky;
  }

  function stopArrowRepeat() {
    if (repeatTimeout) { clearTimeout(repeatTimeout); repeatTimeout = null; }
    if (repeatInterval) { clearInterval(repeatInterval); repeatInterval = null; }
  }

  /**
   * Mikroskopický poskok kolieska (↑ / W):
   * Odrazí koliesko mierne od steny smerom do vnútra ťahu a nahor po obrazovke,
   * aby ľahko dosiahlo na body v strede hrubých monolineárnych ťahov.
   */
  function triggerMicroHop() {
    if (state.phase !== 'playing' || state.slots.length === 0 || state.activeQuiz || state.pausedByDrawer) return;
    if (state.hopCooldown > 0) return;

    const b = state.ball;
    const eps = 1.25;
    const nxRaw = sampleWorldSDF(b.x + eps, b.y).d - sampleWorldSDF(b.x - eps, b.y).d;
    const nyRaw = sampleWorldSDF(b.x, b.y + eps).d - sampleWorldSDF(b.x, b.y - eps).d;
    const len = Math.hypot(nxRaw, nyRaw);

    // Smer od najbližšej steny do vnútra ťahu
    const inX = len > 0.08 ? nxRaw / len : 0;
    const inY = len > 0.08 ? nyRaw / len : 0;

    // Smer „hore na obrazovke“ prepočítaný do súradníc písmena
    const upX = -Math.sin(state.theta);
    const upY = -Math.cos(state.theta);

    b.vx = b.vx * 0.55 + inX * 108 + upX * 92;
    b.vy = b.vy * 0.55 + inY * 108 + upY * 92;
    state.hopCooldown = 0.34;
    sound.tick();
    haptic([8], state.hapticsOn);
  }

  function setItalic(nextItal) {
    const lvl = getLevel();
    if (state.phase !== 'playing' || !lvl?.abilities.italic || state.activeQuiz) return;
    if (state.isItalic === nextItal) return;

    const b = state.ball;
    const physR = getCurrentPhysRadius();
    const check = sampleWorldSDF(b.x, b.y, state.boldAmount, state.extAmount, nextItal);

    if (check.d >= physR * 0.75) {
      state.isItalic = nextItal;
      b.safeX = b.x;
      b.safeY = b.y;
      sound.tick();
      haptic([10, 20, 10], state.hapticsOn);
      showToast(nextItal ? 'ITALIKA / KURZÍVA AKTÍVNA (STOJATÉ ČIARKOVANE)' : 'STOJATÉ PÍSMO AKTÍVNE (ITALIKA ČIARKOVANE)', 2.2);
      syncUI();
      return;
    }

    let bestPt = null;
    let bestDist = 1e9;
    for (let rad = 4; rad <= 18; rad += 4) {
      for (let a = 0; a < 16; a += 1) {
        const ang = (a / 16) * Math.PI * 2;
        const tx = b.x + Math.cos(ang) * rad;
        const ty = b.y + Math.sin(ang) * rad;
        const res = sampleWorldSDF(tx, ty, state.boldAmount, state.extAmount, nextItal);
        if (res.d >= physR && rad < bestDist) {
          bestDist = rad;
          bestPt = { x: tx, y: ty };
        }
      }
      if (bestPt) break;
    }

    if (bestPt) {
      state.isItalic = nextItal;
      b.x = bestPt.x;
      b.y = bestPt.y;
      b.safeX = bestPt.x;
      b.safeY = bestPt.y;
      b.vx *= 0.4;
      b.vy *= 0.4;
      sound.tick();
      haptic([10, 20, 10], state.hapticsOn);
      showToast(nextItal ? 'ITALIKA / KURZÍVA AKTÍVNA (STOJATÉ ČIARKOVANE)' : 'STOJATÉ PÍSMO AKTÍVNE (ITALIKA ČIARKOVANE)', 2.2);
      syncUI();
    } else {
      sound.wrongNode();
      showToast('PRESUŇ SA DO PREKRYVU S ČIARKOVANÝM OBRYSOM [I]', 2.2);
    }
  }

  function adjustKerning(deltaEm) {
    const lvl = getLevel();
    if (state.phase !== 'playing' || !lvl?.abilities.kerning || state.activeQuiz) return;
    const next = Math.max(state.kernMin, Math.min(state.kernMax, state.kernEm + deltaEm));
    if (next === state.kernEm) return;
    state.kernEm = next;
    state.kernTimer = state.kernEm !== 0 ? 10.0 : 0;
    sound.tick();
    haptic([8], state.hapticsOn);
  }

  function adjustLeading(deltaEm) {
    const lvl = getLevel();
    if (state.phase !== 'playing' || !lvl?.abilities.leading || state.activeQuiz) return;
    const next = Math.max(state.leadMin, Math.min(state.leadMax, state.leadEm + deltaEm));
    if (next === state.leadEm) return;
    state.leadEm = next;
    state.leadTimer = state.leadEm !== 0 ? 10.0 : 0;
    sound.tick();
    haptic([8], state.hapticsOn);
  }

  function calibrateTilt() {
    state.tiltZeroX = state.tiltRawX;
    state.tiltZeroY = state.tiltRawY;
    state.tiltCalibrated = true;
    state.tiltX = 0;
    state.tiltY = 0;
    sound.tick();
    haptic([10, 20, 10], state.hapticsOn);
    showToast('NULOVÁ POLOHA NÁKLONU NAKALIBROVANÁ', 1.8);
  }

  async function toggleTilt() {
    if (state.tiltEnabled) {
      state.tiltEnabled = false;
      state.tiltX = 0;
      state.tiltY = 0;
      if (orientHandler) {
        window.removeEventListener('deviceorientation', orientHandler, true);
        orientHandler = null;
      }
      showToast('OVLÁDANIE NÁKLONOM VYPNUTÉ', 1.8);
      syncUI();
      return;
    }

    if (typeof window.DeviceOrientationEvent === 'undefined') {
      showToast('TOTO ZARIADENIE NEPODPORUJE SENZOR NÁKLONU', 2.4);
      return;
    }

    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const perm = await window.DeviceOrientationEvent.requestPermission();
        if (perm !== 'granted') {
          showToast('PRÍSTUP K SENZOROM ZAMIETNUTÝ', 2.4);
          return;
        }
      } catch {
        showToast('NEPODARILO SA POVOLIŤ SENZOR NÁKLONU', 2.4);
        return;
      }
    }

    state.tiltEnabled = true;
    state.tiltCalibrated = false;
    state.tiltX = 0;
    state.tiltY = 0;
    orientHandler = (e) => {
      if (!state.tiltEnabled || e.beta === null || e.gamma === null) return;
      const mapped = mapOrientationToScreen(e.beta, e.gamma);
      state.tiltRawX = mapped.x;
      state.tiltRawY = mapped.y;
      if (!state.tiltCalibrated) {
        state.tiltZeroX = mapped.x;
        state.tiltZeroY = mapped.y;
        state.tiltCalibrated = true;
      }
      const dx = Math.max(-45, Math.min(45, mapped.x - state.tiltZeroX));
      const dy = Math.max(-45, Math.min(45, mapped.y - state.tiltZeroY));
      state.tiltX += (dx - state.tiltX) * 0.28;
      state.tiltY += (dy - state.tiltY) * 0.28;
    };
    window.addEventListener('deviceorientation', orientHandler, true);
    requestWakeLock();
    sound.tick();
    haptic([12, 24, 18], state.hapticsOn);
    showToast(`NÁKLON AKTÍVNY (${state.tiltMode === 'labyrinth' ? 'LABYRINT 360°' : 'VOLANT'})`, 2.4);
    syncUI();
  }

  function toggleTiltMode() {
    state.tiltMode = state.tiltMode === 'labyrinth' ? 'wheel' : 'labyrinth';
    if (state.tiltEnabled) calibrateTilt();
    showToast(
      state.tiltMode === 'labyrinth'
        ? 'LABYRINT 360° · PÍSMENO STOJÍ, NAKLÁŇAŠ GRAVITÁCIU'
        : 'VOLANT · NAKLÁŇANIE OTÁČA CELÝM PÍSMENOM',
      2.4
    );
    syncUI();
  }

  function toggleFullscreen() {
    if (!arenaWrap) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
      if (!state.tiltEnabled) releaseWakeLock();
      return;
    }
    if (state.isPseudoFs) {
      state.isPseudoFs = false;
      arenaWrap.classList.remove('is-pseudo-fs');
      document.body.classList.remove('is-gr-pseudo-fs');
      if (!state.tiltEnabled) releaseWakeLock();
      requestAnimationFrame(resizeCanvas);
      return;
    }
    requestWakeLock();
    if (arenaWrap.requestFullscreen) {
      arenaWrap.requestFullscreen().catch(() => {
        state.isPseudoFs = true;
        arenaWrap.classList.add('is-pseudo-fs');
        document.body.classList.add('is-gr-pseudo-fs');
        requestAnimationFrame(resizeCanvas);
      });
    } else {
      state.isPseudoFs = true;
      arenaWrap.classList.add('is-pseudo-fs');
      document.body.classList.add('is-gr-pseudo-fs');
      requestAnimationFrame(resizeCanvas);
    }
  }

  // =========================================================================
  // FYZIKA KROKU (60 FPS, ČISTO TYPOGRAFICKÉ PREKÁŽKY, CIELENÁ ANATÓMIA)
  // =========================================================================

  function updateSlotPositions(dt) {
    const lvl = getLevel();
    const prevPositions = state.slots.map((s) => ({ x: s.curX, y: s.curY }));

    if (lvl.abilities.kerning && state.kernTimer > 0) {
      state.kernTimer = Math.max(0, state.kernTimer - dt);
      if (state.kernTimer === 0) {
        state.kernEm = 0;
        showToast('RIEDENIE SA VRÁTILO DO PÔVODNÉHO STAVU (0 EM)', 2.0);
      }
    }

    if (lvl.abilities.leading && state.leadTimer > 0) {
      state.leadTimer = Math.max(0, state.leadTimer - dt);
      if (state.leadTimer === 0) {
        state.leadEm = 0;
        showToast('PREKLAD RIADKOV SA VRÁTIL DO NORMÁLU', 2.0);
      }
    }

    const lerpRate = Math.min(1, dt * 8.5);
    const nSlots = state.slots.length;
    const midIdx = (nSlots - 1) / 2;

    state.slots.forEach((sl, idx) => {
      let targetX = sl.baseX;
      let targetY = sl.baseY;
      if (lvl.abilities.kerning && nSlots >= 2) {
        const deltaGap = state.kernEm * lvl.kernScalePx;
        targetX = sl.baseX + (idx - midIdx) * deltaGap;
      }
      if (lvl.abilities.leading && nSlots >= 2) {
        const row = sl.row ?? (idx === 0 ? 0 : 1);
        const halfShiftY = (state.leadEm * lvl.leadScalePx) / 2;
        targetY = row === 0 ? sl.baseY - halfShiftY : sl.baseY + halfShiftY;
      }
      sl.curX += (targetX - sl.curX) * lerpRate;
      sl.curY += (targetY - sl.curY) * lerpRate;
    });

    const owner = state.slots[state.ball.ownerIdx];
    const prev = prevPositions[state.ball.ownerIdx];
    if (owner && prev) {
      const dx = owner.curX - prev.x;
      const dy = owner.curY - prev.y;
      state.ball.x += dx;
      state.ball.y += dy;
      state.ball.safeX += dx;
      state.ball.safeY += dy;
    }

    updateSlotOverlapState();
  }

  function stepPhysics(dt) {
    const lvl = getLevel();
    if (state.hopCooldown > 0) state.hopCooldown = Math.max(0, state.hopCooldown - dt);
    if (!isAltOverviewActive()) {
      state.zoomCur += (state.zoomTarget - state.zoomCur) * Math.min(1, dt * 4.0);
    }
    if (state.toastTimer > 0) state.toastTimer = Math.max(0, state.toastTimer - dt);

    if (state.phase !== 'playing' || state.slots.length === 0 || state.activeQuiz || state.pausedByDrawer) return;

    state.elapsed += dt;
    updateSlotPositions(dt);

    let targetOmega = (keys.right ? 1.68 : 0) + (keys.left ? -1.68 : 0);
    const usingLabyrinth = state.tiltEnabled && state.tiltMode === 'labyrinth' && targetOmega === 0;

    if (state.tiltEnabled && state.tiltMode === 'wheel' && targetOmega === 0) {
      const deadX = Math.abs(state.tiltX) < 2.2 ? 0 : (state.tiltX - Math.sign(state.tiltX) * 2.2);
      targetOmega = Math.max(-2.2, Math.min(2.2, deadX * 0.095));
    }

    if (usingLabyrinth) {
      const normTheta = Math.atan2(Math.sin(state.theta), Math.cos(state.theta));
      state.theta -= normTheta * Math.min(1, dt * 4.5);
      state.omega = 0;
    } else {
      state.omega += (targetOmega - state.omega) * Math.min(1, dt * 8.5);
      state.theta += state.omega * dt;
    }

    // Variabilné Extended (wdth)
    const hasAnyWdth = state.slots.some((s) => s.wdthSupported);
    const wantExt = hasAnyWdth && lvl.abilities.extended && keys.extended;
    const targetExt = wantExt ? 1.0 : 0.0;
    const prevExt = state.extAmount;
    state.extAmount += (targetExt - state.extAmount) * Math.min(1, dt * 7.5);
    if (Math.abs(state.extAmount - prevExt) > 1e-5) {
      const owner = state.slots[state.ball.ownerIdx];
      if (owner && owner.wdthSupported) {
        const wPrev = 1 + ((owner.extWdth - 100) / 100) * prevExt;
        const wNext = 1 + ((owner.extWdth - 100) / 100) * state.extAmount;
        const ratio = wNext / wPrev;
        state.ball.x = owner.curX + (state.ball.x - owner.curX) * ratio;
        state.ball.safeX = owner.curX + (state.ball.safeX - owner.curX) * ratio;
      }
    }

    // Variabilná Hrúbka (wght) + micro-squeeze pre vlasovky
    const wantBold = lvl.abilities.bold && keys.bold && state.boldEnergy > 2;
    if (wantBold) {
      state.boldAmount += (1 - state.boldAmount) * Math.min(1, dt * 9.5);
      state.boldEnergy = Math.max(0, state.boldEnergy - dt * 22);
    } else {
      const nextBold = state.boldAmount + (0 - state.boldAmount) * Math.min(1, dt * 8.0);
      const nextPhysR = BALL_R_NORMAL + (BALL_R_PHYS_SQUEEZE - BALL_R_NORMAL) * nextBold;
      const dAtNext = sampleWorldSDF(state.ball.x, state.ball.y, nextBold, state.extAmount).d;
      if (dAtNext >= nextPhysR - 0.3 || nextBold >= state.boldAmount) {
        state.boldAmount = nextBold;
      }
      state.boldEnergy = Math.min(100, state.boldEnergy + dt * 26);
    }

    const physR = getCurrentPhysRadius();
    const visR = getCurrentVisualRadius();
    const b = state.ball;

    const G = 420;
    let gx = Math.sin(state.theta) * G;
    let gy = Math.cos(state.theta) * G;
    if (usingLabyrinth) {
      const dead = 2.0;
      const mag = Math.hypot(state.tiltX, state.tiltY);
      if (mag > dead) {
        const normMag = Math.min(1, (mag - dead) / 22.0);
        const scale = (normMag * G * 1.18) / mag;
        gx = state.tiltX * scale;
        gy = state.tiltY * scale;
      } else {
        gx = 0;
        gy = 0;
      }
    }

    const substeps = 10;
    const h = dt / substeps;
    let touchedWall = false;

    for (let s = 0; s < substeps; s += 1) {
      b.vx += gx * h;
      b.vy += gy * h;

      const damp = Math.pow(0.985, h * 60);
      b.vx *= damp;
      b.vy *= damp;

      const spd = Math.hypot(b.vx, b.vy);
      if (spd > 235) {
        b.vx = (b.vx / spd) * 235;
        b.vy = (b.vy / spd) * 235;
      }

      b.x += b.vx * h;
      b.y += b.vy * h;

      for (let iter = 0; iter < 5; iter += 1) {
        const res = sampleWorldSDF(b.x, b.y);
        if (res.d > 0) b.ownerIdx = res.ownerIdx;
        if (res.d >= physR) break;

        const eps = Math.max(0.62, Math.min(1.1, physR * 0.45));
        const nxRaw = sampleWorldSDF(b.x + eps, b.y).d - sampleWorldSDF(b.x - eps, b.y).d;
        const nyRaw = sampleWorldSDF(b.x, b.y + eps).d - sampleWorldSDF(b.x, b.y - eps).d;
        const len = Math.hypot(nxRaw, nyRaw);

        if (len > 0.14) {
          const nx = nxRaw / len;
          const ny = nyRaw / len;
          const pen = physR - res.d;
          b.x += nx * Math.min(pen * 0.78, 1.8);
          b.y += ny * Math.min(pen * 0.78, 1.8);

          if (iter === 0) {
            touchedWall = true;
            const tx = -ny;
            const ty = nx;
            const vt = b.vx * tx + b.vy * ty;
            b.spinOmega += (vt / visR - b.spinOmega) * 0.45;

            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= (1 + 0.10) * vn * nx;
              b.vy -= (1 + 0.10) * vn * ny;
            }
          }
        } else {
          b.vx *= 0.92;
          b.vy *= 0.92;
          break;
        }
      }

      const finalCheck = sampleWorldSDF(b.x, b.y);
      if (finalCheck.d >= Math.min(physR * 0.72, 0.42)) {
        b.safeX = b.x;
        b.safeY = b.y;
      } else if (finalCheck.d < -0.35) {
        b.x = b.safeX;
        b.y = b.safeY;
        b.vx *= -0.15;
        b.vy *= -0.15;
      }
    }

    if (!touchedWall) b.spinOmega *= Math.pow(0.985, dt * 60);
    b.spinAngle += b.spinOmega * dt;

    // 1. ANATOMICKÉ UZLY (Režim Objavovanie vs. Cielené hľadanie)
    const unlockedBefore = canDiagnose();
    const takenBefore = state.redOrbs.filter((o) => o.taken).length;
    const activeTarget = getActiveTargetOrb();

    state.redOrbs.forEach((orb) => {
      if (orb.revealTimer > 0) orb.revealTimer = Math.max(0, orb.revealTimer - dt);
      if (orb.wrongCooldown > 0) orb.wrongCooldown = Math.max(0, orb.wrongCooldown - dt);
      if (orb.taken) return;

      const sl = state.slots[orb.slotIdx];
      const wScale = sl.wdthSupported ? 1 + ((sl.extWdth - 100) / 100) * state.extAmount : 1;
      const ox = sl.curX + orb.lx * wScale;
      const oy = sl.curY + orb.ly;

      if (Math.hypot(b.x - ox, b.y - oy) < visR + 9.2) {
        if (lvl.anatomyMode === 'targeted' && activeTarget && orb.id !== activeTarget.id) {
          // Žiak narazil na inú časť písmena — ukážeme jej názov ako spätnú väzbu a necháme ho hľadať ďalej!
          if (orb.wrongCooldown <= 0) {
            orb.wrongCooldown = 2.4;
            orb.revealTimer = 2.6;
            state.anatomyMistakes += 1;
            recordTerm(orb.termId);
            sound.wrongNode();
            haptic([24], state.hapticsOn);
            showToast(`Toto je ${orb.sk} (${orb.en}) — hľadáš: ${activeTarget.sk} (${activeTarget.en})`, 3.0);
          }
          return;
        }

        // Správny uzol (alebo režim Objavovanie v 1. kole)
        orb.taken = true;
        orb.revealTimer = 4.6;
        recordTerm(orb.termId);
        if (!state.collectedKeys.has(orb.key)) {
          state.collectedKeys.add(orb.key);
          state.score += 100;
          saveBestScore();
          sound.collectTarget();
          haptic([14], state.hapticsOn);
          showToast(`OBJAVENÉ: ${orb.sk.toUpperCase()} (${orb.en}) · +100 b`, 2.8);
        }
      }
    });

    const takenAfter = state.redOrbs.filter((o) => o.taken).length;
    const unlockedAfter = canDiagnose();
    if (takenAfter !== takenBefore) {
      if (!unlockedBefore && unlockedAfter) {
        state.diagCollapsed = false;
        sound.unlockDiag();
        showToast('DIAGNOSTIKA PÍSMA ODOMKNUTÁ!', 3.2);
      }
      renderSidePanel();
    }

    // 2. OKROVÉ BONUSOVÉ GULIČKY (Šírka wdth / Kurzíva / Hrúbka wght)
    state.ochreOrbs.forEach((orb) => {
      if (orb.taken) return;
      if (orb.requires === 'extended' && state.extAmount < 0.55) return;
      if (orb.requires === 'italic' && !state.isItalic) return;
      if (orb.requires === 'bold' && state.boldAmount < 0.55) return;
      const sl = state.slots[orb.slotIdx];
      const ox = sl.curX + orb.lx;
      const oy = sl.curY + orb.ly;
      if (Math.hypot(b.x - ox, b.y - oy) < visR + 5.8) {
        orb.taken = true;
        if (!state.collectedKeys.has(orb.key)) {
          state.collectedKeys.add(orb.key);
          state.score += 200;
          saveBestScore();
          sound.collectBonus();
          haptic([16, 30, 22], state.hapticsOn);
          const modeName = orb.requires === 'extended'
            ? 'VARIABILNÁ ŠÍRKA (wdth)'
            : (orb.requires === 'italic' ? 'ITALIKA / KURZÍVA' : 'VARIABILNÁ HRÚBKA (wght)');
          showToast(`BONUS ${modeName} · +200 b`, 2.6);
        }
      }
    });

    // 3. TYRKYSOVÁ KVÍZOVÁ GULIČKA (?) — 1 NA KOLO
    for (let i = 0; i < state.quizOrbs.length; i += 1) {
      const qOrb = state.quizOrbs[i];
      if (qOrb.taken) continue;
      const sl = state.slots[qOrb.slotIdx];
      const wScale = sl.wdthSupported ? 1 + ((sl.extWdth - 100) / 100) * state.extAmount : 1;
      const qx = sl.curX + qOrb.lx * wScale;
      const qy = sl.curY + qOrb.ly;
      if (Math.hypot(b.x - qx, b.y - qy) < visR + 9.2) {
        qOrb.taken = true;
        if (state.collectedKeys.has(qOrb.key)) continue;
        state.collectedKeys.add(qOrb.key);
        state.activeQuiz = qOrb;
        keys.left = false;
        keys.right = false;
        keys.bold = false;
        keys.extended = false;
        sound.tick();
        haptic([12, 24, 12], state.hapticsOn);
        renderSidePanel();
        break;
      }
    }
  }

  // =========================================================================
  // VEKTOROVÉ VYKRESĽOVANIE (HiDPI, ČISTÉ PÍSMO, MINIMALISTICKÉ KOLIESKO)
  // =========================================================================

  function resizeCanvas() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
  }

  function drawFrame() {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.width / dpr;
    const H = canvas.height / dpr;
    const pal = PALETTES[state.paletteKey] || PALETTES.calm;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    if (state.phase === 'loading' || state.slots.length === 0) {
      ctx.fillStyle = 'rgba(216, 212, 202, 0.72)';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NAČÍTAVAM VARIABILNÉ PÍSMO A METRIKY…', W / 2, H / 2);
      ctx.restore();
      return;
    }

    const panelOpen = (Boolean(state.activeQuiz) || (canDiagnose() && !state.diagCollapsed)) && state.phase === 'playing';
    const isRevealed = state.phase === 'won' || state.phase === 'all_won';
    const altOverview = isAltOverviewActive();
    const camX = (panelOpen && W > 760) ? W * 0.40 : W * 0.50;
    const camY = H * (isRevealed ? 0.50 : 0.52);

    // Jemná zvislá referenčná os
    ctx.save();
    ctx.strokeStyle = pal.axisCenter;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(camX, 0);
    ctx.lineTo(camX, H);
    ctx.stroke();
    ctx.restore();

    const b = state.ball;
    const lvl = getLevel();

    // Plynulý odstup od monitora pri podržaní Alt (ukáže celé 4-písmenové slovo alebo oba riadky)
    const targetPivotX = (isRevealed || altOverview) ? 0 : b.x;
    const targetPivotY = (isRevealed || altOverview) ? 0 : b.y;
    const targetRot = (isRevealed || altOverview) ? 0 : state.theta;
    const desiredZoom = isRevealed
      ? (lvl.mode === 'single' ? 1.05 : 0.88)
      : (altOverview ? (lvl.overviewZoom || 1.12) : state.zoomTarget);

    state.pivotCurX += (targetPivotX - state.pivotCurX) * 0.16;
    state.pivotCurY += (targetPivotY - state.pivotCurY) * 0.16;
    state.zoomCur += (desiredZoom - state.zoomCur) * 0.16;

    // Najkratšia uhlová interpolácia pre plynulé zrovnanie do vodorovnej čítacej polohy
    const rotDiff = Math.atan2(Math.sin(targetRot - state.rotCur), Math.cos(targetRot - state.rotCur));
    state.rotCur += rotDiff * 0.18;

    const pivotX = state.pivotCurX;
    const pivotY = state.pivotCurY;
    const rot = state.rotCur;
    // Pri celkovom pohľade na slovo prispôsobíme pomer aj úzkej mobilnej obrazovke na výšku
    const baseFit = altOverview
      ? Math.min(W / 470, H / 410)
      : (Math.min(W, H) / 430);
    const zoom = state.zoomCur * baseFit;

    ctx.save();
    ctx.translate(camX, camY);
    ctx.rotate(rot);
    ctx.scale(zoom, zoom);
    ctx.translate(-pivotX, -pivotY);

    // 1. Písmová osnova s presnou slovenskou + EN terminológiou
    const drawnRows = new Set();
    state.slots.forEach((sl) => {
      const rowKey = Math.round(sl.curY);
      if (drawnRows.has(rowKey)) return;
      drawnRows.add(rowKey);

      const m = sl.metrics;
      const xLeft = -360;
      const xRight = 360;

      ctx.save();
      ctx.lineWidth = 1 / zoom;
      ctx.font = `500 ${Math.max(4, 9 / zoom)}px "IBM Plex Mono", monospace`;

      // Verzálková doťažnica (cap height)
      ctx.strokeStyle = pal.guideCap;
      ctx.setLineDash([4 / zoom, 4 / zoom]);
      ctx.beginPath();
      ctx.moveTo(xLeft, sl.curY + m.capY);
      ctx.lineTo(xRight, sl.curY + m.capY);
      ctx.stroke();
      ctx.fillStyle = pal.guideCap;
      ctx.fillText('VERZÁLKOVÁ (CAP)', -176, sl.curY + m.capY - 4 / zoom);

      // Stredná doťažnica (x-height)
      ctx.strokeStyle = pal.guideX;
      ctx.beginPath();
      ctx.moveTo(xLeft, sl.curY + m.xY);
      ctx.lineTo(xRight, sl.curY + m.xY);
      ctx.stroke();
      ctx.fillStyle = pal.guideX;
      ctx.fillText('STREDNÁ (X-HEIGHT)', -176, sl.curY + m.xY - 4 / zoom);

      // Účiarie (baseline)
      ctx.setLineDash([]);
      ctx.strokeStyle = pal.guideBase;
      ctx.beginPath();
      ctx.moveTo(xLeft, sl.curY + m.baselineY);
      ctx.lineTo(xRight, sl.curY + m.baselineY);
      ctx.stroke();
      ctx.fillStyle = pal.guideBase;
      ctx.fillText('ÚČIARIE (BASELINE)', -176, sl.curY + m.baselineY + 11 / zoom);

      // Dolná doťažnica (descender)
      ctx.setLineDash([3 / zoom, 5 / zoom]);
      ctx.strokeStyle = pal.guideCap;
      ctx.beginPath();
      ctx.moveTo(xLeft, sl.curY + m.descY);
      ctx.lineTo(xRight, sl.curY + m.descY);
      ctx.stroke();
      ctx.restore();
    });

    // 2a. Čiarkovaný vektorový obrys alternatívnej podoby (stojaté ↔ italika/kurzíva)
    if (state.showGhost) {
      state.slots.forEach((sl) => {
        if (!sl.italicSupported) return;
        const curWght = sl.baseWght + (sl.boldWght - sl.baseWght) * state.boldAmount;
        const curWdth = sl.wdthSupported ? 100 + (sl.extWdth - 100) * state.extAmount : 100;
        ctx.save();
        ctx.translate(sl.curX, sl.curY);
        applyVariableFont(ctx, sl, curWght, curWdth, sl.usePercentStretch, !state.isItalic);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.strokeStyle = 'rgba(216, 212, 202, 0.34)';
        ctx.lineWidth = 1.25 / zoom;
        ctx.setLineDash([4.5 / zoom, 4.0 / zoom]);
        ctx.strokeText(sl.char, 0, sl.baselineOffset);
        ctx.restore();
      });
    }

    // 2b. Aktívny autentický variabilný font
    state.slots.forEach((sl) => {
      const curWght = sl.baseWght + (sl.boldWght - sl.baseWght) * state.boldAmount;
      const curWdth = sl.wdthSupported ? 100 + (sl.extWdth - 100) * state.extAmount : 100;
      ctx.save();
      ctx.translate(sl.curX, sl.curY);
      applyVariableFont(ctx, sl, curWght, curWdth, sl.usePercentStretch, state.isItalic && sl.italicSupported);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = pal.glyph;
      ctx.fillText(sl.char, 0, sl.baselineOffset);
      ctx.restore();
    });

    // 2c. Jemná vnútorná čiarkovaná linka alternatívnej podoby
    if (state.showGhost) {
      state.slots.forEach((sl) => {
        if (!sl.italicSupported) return;
        const curWght = sl.baseWght + (sl.boldWght - sl.baseWght) * state.boldAmount;
        const curWdth = sl.wdthSupported ? 100 + (sl.extWdth - 100) * state.extAmount : 100;
        ctx.save();
        ctx.translate(sl.curX, sl.curY);
        applyVariableFont(ctx, sl, curWght, curWdth, sl.usePercentStretch, !state.isItalic);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.strokeStyle = 'rgba(34, 33, 31, 0.24)';
        ctx.lineWidth = 1.05 / zoom;
        ctx.setLineDash([4.5 / zoom, 4.0 / zoom]);
        ctx.strokeText(sl.char, 0, sl.baselineOffset);
        ctx.restore();
      });
    }

    const now = performance.now() * 0.004;

    // 3. Okrové bonusové guličky (Variabilná šírka / Kurzíva / Hrúbka)
    state.ochreOrbs.forEach((orb) => {
      if (orb.taken) return;
      const sl = state.slots[orb.slotIdx];
      const ox = sl.curX + orb.lx;
      const oy = sl.curY + orb.ly;
      const pulse = 1 + Math.sin(now * 1.2) * 0.12;
      ctx.save();
      ctx.beginPath();
      ctx.arc(ox, oy, 6.4 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = pal.accentOchre;
      ctx.lineWidth = 1.15;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = pal.accentOchre;
      ctx.fill();
      ctx.restore();
    });

    // 4. Anatomické uzly (v režime Objavovanie = červené; v Cielenom hľadaní = neutrálne kruhy bez prezradenia)
    const isTargeted = lvl.anatomyMode === 'targeted';
    state.redOrbs.forEach((orb) => {
      const sl = state.slots[orb.slotIdx];
      const wScale = sl.wdthSupported ? 1 + ((sl.extWdth - 100) / 100) * state.extAmount : 1;
      const ox = sl.curX + orb.lx * wScale;
      const oy = sl.curY + orb.ly;

      if (!orb.taken) {
        const pulse = 1 + Math.sin(now * 1.5) * 0.10;
        ctx.save();
        ctx.beginPath();
        ctx.arc(ox, oy, 6.8 * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = isTargeted ? 'rgba(200, 59, 43, 0.72)' : pal.accentRed;
        ctx.lineWidth = 1.3;
        if (isTargeted) ctx.setLineDash([2.2, 2.0]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(ox, oy, 3.3, 0, Math.PI * 2);
        ctx.fillStyle = isTargeted ? pal.bg : pal.accentRed;
        ctx.fill();
        if (isTargeted) {
          ctx.beginPath();
          ctx.arc(ox, oy, 1.5, 0, Math.PI * 2);
          ctx.fillStyle = pal.accentRed;
          ctx.fill();
        }
        ctx.restore();
      }

      if (orb.revealTimer > 0 || isRevealed) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(isRevealed ? 0 : -state.theta);
        const fs = Math.max(4.5, 10.5 / zoom);
        const label = `${orb.sk.toUpperCase()} (${orb.en})`;
        ctx.font = `600 ${fs}px "IBM Plex Mono", monospace`;
        const tw = ctx.measureText(label).width;
        const pad = 5 / zoom;
        ctx.fillStyle = '#242321';
        ctx.fillRect(-tw / 2 - pad, -fs - pad * 2.2, tw + pad * 2, fs + pad * 1.4);
        ctx.strokeStyle = orb.taken ? '#3B8A63' : pal.accentRed;
        ctx.lineWidth = 1 / zoom;
        ctx.strokeRect(-tw / 2 - pad, -fs - pad * 2.2, tw + pad * 2, fs + pad * 1.4);
        ctx.fillStyle = '#DFDBD2';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, -pad * 1.3);
        ctx.restore();
      }
    });

    // 5. Tyrkysová kvízová gulička (?)
    state.quizOrbs.forEach((orb) => {
      if (orb.taken) return;
      const sl = state.slots[orb.slotIdx];
      const wScale = sl.wdthSupported ? 1 + ((sl.extWdth - 100) / 100) * state.extAmount : 1;
      const qx = sl.curX + orb.lx * wScale;
      const qy = sl.curY + orb.ly;
      const pulse = 1 + Math.sin(now * 1.4 + 0.8) * 0.11;

      ctx.save();
      ctx.translate(qx, qy);
      ctx.rotate(isRevealed ? 0 : -state.theta);
      ctx.beginPath();
      ctx.arc(0, 0, 7.0 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = pal.accentQuiz;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5.0, 0, Math.PI * 2);
      ctx.fillStyle = pal.accentQuiz;
      ctx.fill();
      ctx.fillStyle = '#F3F1EC';
      ctx.font = '700 7px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 0.5);
      ctx.restore();
    });

    // 5b. Pulzujúce červené zvýraznenie presného miesta kolízie / prekryvu znakov
    if (state.slotsOverlapping && state.overlapCenter && state.phase === 'playing') {
      const oc = state.overlapCenter;
      const pulse = 1 + Math.sin(now * 2.4) * 0.16;
      ctx.save();
      ctx.translate(oc.x, oc.y);
      ctx.beginPath();
      ctx.arc(0, 0, 14 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(209, 50, 35, 0.20)';
      ctx.fill();
      ctx.strokeStyle = pal.accentRed;
      ctx.lineWidth = 1.6 / zoom;
      ctx.setLineDash([4 / zoom, 3 / zoom]);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Minimalistické otočné koliesko (bez obrysu; červená bodka menšia než vnútorná stredová)
    const visR = getCurrentVisualRadius();
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.spinAngle);

    ctx.beginPath();
    ctx.arc(0, 0, visR, 0, Math.PI * 2);
    ctx.fillStyle = pal.wheelBody;
    ctx.fill();

    const hubR = visR * 0.25;
    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    ctx.fillStyle = pal.wheelHub;
    ctx.fill();

    const pipR = hubR * 0.62;
    ctx.beginPath();
    ctx.arc(visR * 0.64, 0, pipR, 0, Math.PI * 2);
    ctx.fillStyle = pal.accentRed;
    ctx.fill();
    ctx.restore();

    ctx.restore(); // koniec transformácie kamery

    // 7. Smerový kompas len v 1. kole (Objavovanie), aby v Cielenom hľadaní neprezrádzal odpoveď!
    if (state.phase === 'playing' && lvl.anatomyMode === 'discover') {
      let nearest = null;
      let minDist = 1e9;
      state.redOrbs.forEach((orb) => {
        if (orb.taken) return;
        const sl = state.slots[orb.slotIdx];
        const wx = sl.curX + orb.lx;
        const wy = sl.curY + orb.ly;
        const d = Math.hypot(wx - b.x, wy - b.y);
        if (d < minDist) {
          minDist = d;
          nearest = { wx, wy };
        }
      });

      if (nearest) {
        const dxW = nearest.wx - pivotX;
        const dyW = nearest.wy - pivotY;
        const sx = camX + (dxW * Math.cos(rot) - dyW * Math.sin(rot)) * zoom;
        const sy = camY + (dxW * Math.sin(rot) + dyW * Math.cos(rot)) * zoom;
        const margin = 44;
        const rightBound = (panelOpen && W > 760) ? W - 300 : W - margin;
        if (sx < margin || sx > rightBound || sy < margin || sy > H - 90) {
          const ang = Math.atan2(sy - camY, sx - camX);
          const rad = Math.min(camX - 36, camY - 66, 210);
          const px = camX + Math.cos(ang) * rad;
          const py = camY + Math.sin(ang) * rad;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.fillStyle = pal.accentRed;
          ctx.beginPath();
          ctx.moveTo(7, 0);
          ctx.lineTo(-5, -4.5);
          ctx.lineTo(-5, 4.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // 8. In-canvas HUD (vždy ostré a čitateľné na mobile aj vo fullscreene)
    ctx.save();
    const sl0 = state.slots[0];
    const liveWght = Math.round(sl0.baseWght + (sl0.boldWght - sl0.baseWght) * state.boldAmount);
    const liveWdth = sl0.wdthSupported ? Math.round(100 + (sl0.extWdth - 100) * state.extAmount) : null;
    const redTaken = state.redOrbs.filter((o) => o.taken).length;
    const ochTaken = state.ochreOrbs.filter((o) => o.taken).length;
    const quizDone = state.quizOrbs.filter((o) => o.taken).length;

    // Horná bodová lišta
    const hudW = Math.min(W - 28, 304);
    ctx.fillStyle = 'rgba(24, 24, 23, 0.78)';
    ctx.fillRect(14, 12, hudW, 30);
    ctx.strokeStyle = 'rgba(216, 212, 202, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 12, hudW, 30);

    ctx.font = '700 12px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F3F1EC';
    ctx.fillText(`SKÓRE ${String(state.score).padStart(4, '0')}`, 24, 31);

    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = pal.accentRed;
    ctx.fillText(`● ${redTaken}/${state.redOrbs.length}`, 124, 31);
    if (state.ochreOrbs.length > 0) {
      ctx.fillStyle = pal.accentOchre;
      ctx.fillText(`● ${ochTaken}/${state.ochreOrbs.length}`, 182, 31);
    }
    ctx.fillStyle = pal.accentQuiz;
    ctx.fillText(`? ${quizDone}/${state.quizOrbs.length}`, 240, 31);

    // Stavový riadok (Kapitola + živé variabilné osi)
    const styleTag = sl0.italicSupported ? (state.isItalic ? ' · ITALIKA' : ' · STOJATÉ') : '';
    const axisReadout = (liveWdth ? `WGHT ${liveWght} · WDTH ${liveWdth}%` : `WGHT ${liveWght}`) + styleTag;
    ctx.fillStyle = 'rgba(216, 212, 202, 0.72)';
    ctx.fillText(`${lvl.chapter}  ·  ${axisReadout}`, 16, 60);

    // Anatomická úloha: v Cielenom režime ukazuje JEDEN aktuálny cieľ!
    let nextHudY = 82;
    const activeTarget = getActiveTargetOrb();
    if (lvl.anatomyMode === 'targeted' && activeTarget && state.phase === 'playing') {
      const targetStr = `NÁJDI: ${activeTarget.sk.toUpperCase()} (${activeTarget.en})`;
      ctx.font = '700 11.5px "IBM Plex Mono", monospace';
      const tw = ctx.measureText(targetStr).width;
      ctx.fillStyle = 'rgba(200, 59, 43, 0.18)';
      ctx.fillRect(14, 68, tw + 20, 24);
      ctx.strokeStyle = pal.accentRed;
      ctx.lineWidth = 1;
      ctx.strokeRect(14, 68, tw + 20, 24);
      ctx.fillStyle = '#F3F1EC';
      ctx.fillText(targetStr, 24, 84);
      nextHudY = 108;

      // Ak je cieľ v druhom znaku (Kapitola 4 / 5), pripomeň most
      if (state.slots.length > 1 && activeTarget.slotIdx !== b.ownerIdx) {
        ctx.font = '600 10.5px "IBM Plex Mono", monospace';
        ctx.fillStyle = pal.accentOchre;
        const bridgeHint = lvl.abilities.kerning
          ? '→ CIEĽ V ĎALŠOM ZNAKU SLOVA: PODRŽ Alt (ODSTUP) + ←'
          : '→ CIEĽ V DRUHOM RIADKU: PODRŽ Alt (ODSTUP) + ↑';
        ctx.fillText(bridgeHint, 16, nextHudY);
        nextHudY += 18;
      }
    } else {
      // Kolo 1 (Objavovanie) alebo dokončené uzly: ukáž prehľadný zoznam
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      state.redOrbs.forEach((orb, idx) => {
        ctx.fillStyle = orb.taken ? '#6BC193' : 'rgba(216, 212, 202, 0.84)';
        const mark = orb.taken ? '✓' : '●';
        const txt = orb.taken ? `${orb.sk.toUpperCase()} (${orb.en})` : `NEOBJAVENÁ ČASŤ 0${idx + 1}`;
        ctx.fillText(`${mark} ${txt}`, 16, nextHudY);
        nextHudY += 18;
      });
    }

    // Živý ukazovateľ Radenia (Kerning) / Prekladu (Leading) napojený na REÁLNU kolíziu znakov
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    if (lvl.abilities.kerning) {
      nextHudY += 6;
      const inFault = state.slotsOverlapping;
      ctx.fillStyle = inFault ? pal.accentRed : 'rgba(216, 212, 202, 0.84)';
      ctx.fillText(`RIEDENIE (TRACKING): ${state.kernEm > 0 ? '+' : ''}${state.kernEm} / 1000 EM`, 16, nextHudY);
      if (state.kernTimer > 0) {
        ctx.fillStyle = inFault ? pal.accentRed : pal.accentOchre;
        const warn = inFault
          ? `⚠ PREKRYV ZNAKOV (KOLÍZIA) · NÁVRAT O ${state.kernTimer.toFixed(1)} s`
          : `NÁVRAT NA 0 EM O ${state.kernTimer.toFixed(1)} s`;
        ctx.fillText(warn, 16, nextHudY + 17);
        ctx.fillStyle = 'rgba(216, 212, 202, 0.16)';
        ctx.fillRect(16, nextHudY + 24, 160, 5);
        ctx.fillStyle = inFault ? pal.accentRed : pal.accentOchre;
        ctx.fillRect(16, nextHudY + 24, Math.round(160 * (state.kernTimer / 10)), 5);
      }
    }
    if (lvl.abilities.leading) {
      nextHudY += 6;
      const inFault = state.slotsOverlapping;
      ctx.fillStyle = inFault ? pal.accentRed : 'rgba(216, 212, 202, 0.84)';
      ctx.fillText(`PREKLAD (LEADING): ${state.leadEm > 0 ? '+' : ''}${state.leadEm}`, 16, nextHudY);
      if (state.leadTimer > 0) {
        ctx.fillStyle = inFault ? pal.accentRed : pal.accentOchre;
        const warn = inFault
          ? `⚠ NEGATÍVNY PREKLAD (KOLÍZIA) · NÁVRAT O ${state.leadTimer.toFixed(1)} s`
          : `NÁVRAT DO NORMÁLU O ${state.leadTimer.toFixed(1)} s`;
        ctx.fillText(warn, 16, nextHudY + 17);
        ctx.fillStyle = 'rgba(216, 212, 202, 0.16)';
        ctx.fillRect(16, nextHudY + 24, 160, 5);
        ctx.fillStyle = inFault ? pal.accentRed : pal.accentOchre;
        ctx.fillRect(16, nextHudY + 24, Math.round(160 * (state.leadTimer / 10)), 5);
      }
    }

    // Indikátor odstupu od monitora pri podržaní klávesu Alt
    if (altOverview && !state.slotsOverlapping && state.phase === 'playing' && !(state.toastTimer > 0 && state.toast)) {
      const ovTxt = lvl.abilities.kerning
        ? '👁 ODSTUP OD MONITORA (Alt) · RIEDENIE CELÉHO SLOVA (← / →)'
        : '👁 ODSTUP OD MONITORA (Alt) · PREKLAD OBOCH RIADKOV (↑ / ↓)';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      const tw = ctx.measureText(ovTxt).width;
      const boxW = Math.min(W - 24, tw + 26);
      const boxX = Math.max(12, Math.min(W - boxW - 12, camX - boxW / 2));
      const boxY = W < 640 ? 48 : 14;
      ctx.fillStyle = 'rgba(46, 138, 125, 0.90)';
      ctx.fillRect(boxX, boxY, boxW, 26);
      ctx.fillStyle = '#FAF9F5';
      ctx.textAlign = 'center';
      ctx.fillText(ovTxt, boxX + boxW / 2, boxY + 17, boxW - 14);
      ctx.textAlign = 'left';
    }

    // Neprehliadnuteľný červený banner pri fyzickom prekryve znakov (keď nebeží toast)
    if (state.slotsOverlapping && state.phase === 'playing' && !(state.toastTimer > 0 && state.toast)) {
      const remain = lvl.abilities.kerning ? state.kernTimer : state.leadTimer;
      const bannerTxt = lvl.abilities.kerning
        ? `⚠ KOLÍZIA ZNAKOV · PORUCHA SADZBY (NÁVRAT O ${remain.toFixed(1)} s)`
        : `⚠ NEGATÍVNY PREKLAD · KOLÍZIA DOŤAHOV (NÁVRAT O ${remain.toFixed(1)} s)`;
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      const tw = ctx.measureText(bannerTxt).width;
      const boxW = Math.min(W - 24, tw + 26);
      const boxX = Math.max(12, Math.min(W - boxW - 12, camX - boxW / 2));
      const boxY = W < 640 ? 48 : 14;
      ctx.fillStyle = 'rgba(209, 50, 35, 0.90)';
      ctx.fillRect(boxX, boxY, boxW, 26);
      ctx.fillStyle = '#FAF9F5';
      ctx.textAlign = 'center';
      ctx.fillText(bannerTxt, boxX + boxW / 2, boxY + 17, boxW - 14);
      ctx.textAlign = 'left';
    }

    // Spodná lišta variabilných osí (nad dockom)
    let barX = 16;
    if (lvl.abilities.bold) {
      ctx.fillStyle = 'rgba(216, 212, 202, 0.72)';
      ctx.fillText('HRÚBKA WGHT [SPACE]', barX, H - 78);
      ctx.fillStyle = 'rgba(216, 212, 202, 0.16)';
      ctx.fillRect(barX, H - 70, 134, 5);
      ctx.fillStyle = state.boldAmount > 0.2 ? pal.accentRed : '#B8B3A8';
      ctx.fillRect(barX, H - 70, Math.round(1.34 * state.boldEnergy), 5);
      barX += 154;
    }
    if (sl0.wdthSupported && lvl.abilities.extended) {
      ctx.fillStyle = state.extAmount > 0.2 ? pal.accentOchre : 'rgba(216, 212, 202, 0.72)';
      ctx.fillText(`ŠÍRKA WDTH [E]: ${liveWdth}%`, barX, H - 68);
      barX += 156;
    }
    if (sl0.italicSupported && lvl.abilities.italic) {
      ctx.fillStyle = state.isItalic ? pal.accentOchre : 'rgba(216, 212, 202, 0.72)';
      ctx.fillText(`REZ [I]: ${state.isItalic ? 'ITALIKA' : 'STOJATÉ'}`, barX, H - 68);
    }

    // Kruhová vodováha náklonu
    if (state.tiltEnabled && state.phase === 'playing') {
      const bxHud = W - 40;
      const byHud = H - 92;
      const rHud = 18;
      ctx.save();
      ctx.beginPath();
      ctx.arc(bxHud, byHud, rHud, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(24, 24, 23, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(216, 212, 202, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bxHud - 5, byHud);
      ctx.lineTo(bxHud + 5, byHud);
      ctx.moveTo(bxHud, byHud - 5);
      ctx.lineTo(bxHud, byHud + 5);
      ctx.strokeStyle = 'rgba(216, 212, 202, 0.24)';
      ctx.stroke();
      const dxB = Math.max(-1, Math.min(1, state.tiltX / 24)) * (rHud - 5);
      const dyB = state.tiltMode === 'labyrinth'
        ? Math.max(-1, Math.min(1, state.tiltY / 24)) * (rHud - 5)
        : 0;
      ctx.beginPath();
      ctx.arc(bxHud + dxB, byHud + dyB, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = pal.accentRed;
      ctx.fill();
      ctx.restore();
    }

    // Toast hláška
    if (state.toastTimer > 0 && state.toast) {
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      const tw = ctx.measureText(state.toast).width;
      const boxW = Math.min(W - 24, tw + 26);
      const boxX = Math.max(12, Math.min(W - boxW - 12, camX - boxW / 2));
      const boxY = W < 640 ? 48 : 14;
      ctx.fillStyle = 'rgba(30, 29, 27, 0.94)';
      ctx.fillRect(boxX, boxY, boxW, 26);
      ctx.strokeStyle = pal.accentRed;
      ctx.lineWidth = 1;
      ctx.strokeRect(boxX, boxY, boxW, 26);
      ctx.fillStyle = '#E5E1D8';
      ctx.textAlign = 'center';
      ctx.fillText(state.toast, boxX + boxW / 2, boxY + 17, boxW - 14);
      ctx.textAlign = 'left';
    }

    ctx.restore();
    ctx.restore();
  }

  // =========================================================================
  // DIAGNOSTIKA PÍSMA (JEDNOTNÁ MATICA TORNYAI + BÁLIK) A KVÍZ
  // =========================================================================

  function canDiagnose() {
    if (state.redOrbs.length === 0) return false;
    const redCount = state.redOrbs.filter((o) => o.taken).length;
    return redCount >= Math.ceil((state.redOrbs.length * 2) / 3);
  }

  function toggleTag(tagId) {
    if (state.phase !== 'playing' || !canDiagnose()) return;
    sound.tick();
    if (state.pickedTags.includes(tagId)) {
      state.pickedTags = state.pickedTags.filter((id) => id !== tagId);
    } else if (state.pickedTags.length < 3) {
      state.pickedTags = [...state.pickedTags, tagId];
    }
    renderSidePanel();
  }

  function submitDiagnosis() {
    if (state.phase !== 'playing' || !canDiagnose() || state.pickedTags.length !== 3) return;
    const lvl = getLevel();
    const correctIds = new Set(lvl.tags.filter((t) => t.correct).map((t) => t.id));
    const hits = state.pickedTags.filter((id) => correctIds.has(id)).length;

    state.diagTries += 1;
    state.diagStats.totalChecks += 1;

    if (hits === 3) {
      if (state.diagTries === 1) state.diagStats.firstTryWins += 1;
      const diagKey = orbKey(lvl.id, 'diag', 'solved');
      if (!state.collectedKeys.has(diagKey)) {
        state.collectedKeys.add(diagKey);
        const bonus = Math.max(80, 250 - (state.diagTries - 1) * 50);
        state.score += bonus;
        saveBestScore();
      }
      // Zapisujeme objavené konštrukčné pojmy do slovníka
      if (lvl.correctTraits.includes('skel_dynamic')) recordTerm('dynamicka_kostra');
      if (lvl.correctTraits.includes('skel_static')) recordTerm('staticka_kostra');

      sound.winRound();
      haptic([20, 35, 35], state.hapticsOn);
      state.zoomTarget = lvl.mode === 'single' ? 1.05 : 0.88;
      state.phase = state.levelIdx + 1 >= state.campaign.length ? 'all_won' : 'won';
      renderSidePanel();
    } else {
      // Zaznamenaj, ktoré kategórie zlyhali (pre záverečnú hodnotiacu kartu triedy)
      state.pickedTags.forEach((id) => {
        if (!correctIds.has(id) && TRAIT_CATALOG[id]) {
          const cat = TRAIT_CATALOG[id].cat;
          if (cat in state.diagStats.wrongByCategory) {
            state.diagStats.wrongByCategory[cat] += 1;
          }
        }
      });
      state.score = Math.max(0, state.score - 30);
      sound.wrongNode();
      haptic([42], state.hapticsOn);
      const slovo = hits === 1 ? 'sedí' : 'sedia';
      state.diagMessage = `${hits} z 3 ${slovo} (−30 b). Preskúmaj tvar písma ďalej a uprav výber.`;
      renderSidePanel();
    }
  }

  function answerBonusQuiz(optionIdx) {
    const q = state.activeQuiz;
    if (!q) return;
    const chosen = q.options[optionIdx];
    q.answered = true;
    state.activeQuiz = null;
    state.quizStats.total += 1;
    if (q.termId) recordTerm(q.termId);

    if (chosen && chosen.isCorrect) {
      state.quizStats.right += 1;
      state.score += 150;
      saveBestScore();
      state.boldEnergy = 100;
      if (state.kernTimer > 0) state.kernTimer = Math.min(10.0, state.kernTimer + 4.0);
      if (state.leadTimer > 0) state.leadTimer = Math.min(10.0, state.leadTimer + 4.0);
      sound.collectBonus();
      haptic([18, 30, 28], state.hapticsOn);
      showToast(`SPRÁVNE (+150 b): ${q.why}`, 4.0);
    } else {
      sound.wrongNode();
      const rightOpt = q.options.find((o) => o.isCorrect);
      showToast(`BEZ TRESTU · SPRÁVNE: ${rightOpt ? rightOpt.text : q.why}`, 4.2);
    }
    renderSidePanel();
  }

  function skipBonusQuiz() {
    if (!state.activeQuiz) return;
    state.activeQuiz.answered = true;
    state.activeQuiz = null;
    renderSidePanel();
  }

  // =========================================================================
  // UI SYNCHRONIZÁCIA (PANEL, DOCK, VÝSLEDKOVÁ KARTA KAMPANE)
  // =========================================================================

  function renderSidePanel() {
    if (!sideSlot) return;
    const lvl = getLevel();
    if (!lvl || state.phase === 'loading') {
      sideSlot.innerHTML = '';
      return;
    }

    if (state.activeQuiz) {
      const q = state.activeQuiz;
      const optsHtml = q.options.map((opt, i) => `
        <button type="button" class="gr-side-tag gr-quiz-opt" data-quiz-idx="${i}">
          <strong>${i + 1}.</strong>
          <span>${opt.text}</span>
        </button>
      `).join('');

      sideSlot.innerHTML = `
        <aside class="gr-corner-panel is-quiz">
          <div class="gr-corner-head">
            <span style="color: #4EC4B4;">? BONUSOVÁ OTÁZKA (+150 b)</span>
            <button type="button" class="gr-mini-close" id="btn-gr-quiz-skip" title="Preskočiť [Esc]">×</button>
          </div>
          <div class="gr-quiz-question">${q.question}</div>
          <div class="gr-side-tag-list">${optsHtml}</div>
          <div class="gr-corner-sub" style="margin-top: 8px;">Klávesy 1–3 · Za chybu nie je trest</div>
        </aside>
      `;
      sideSlot.querySelectorAll('[data-quiz-idx]').forEach((btn) => {
        btn.addEventListener('click', () => answerBonusQuiz(Number(btn.dataset.quizIdx)));
      });
      sideSlot.querySelector('#btn-gr-quiz-skip')?.addEventListener('click', skipBonusQuiz);
      return;
    }

    if (state.phase === 'won' || state.phase === 'all_won') {
      const isAll = state.phase === 'all_won';
      const glyphStr = lvl.slots.map((s) => s.char).join(lvl.mode === 'word' ? ' ' : ' / ');
      sideSlot.innerHTML = `
        <aside class="gr-corner-panel is-win">
          <div class="gr-corner-head">
            <span style="color: #6BC193;">${isAll ? 'VŠETKÝCH 5 KÔL HOTOVÝCH' : '3 Z 3 SEDIA · ODHALENÉ'}</span>
          </div>
          <div class="gr-corner-title">${glyphStr} — ${lvl.fontName}</div>
          <div class="gr-corner-sub">${lvl.authorMeta}</div>
          <div class="gr-win-actions">
            ${isAll ? '<button type="button" class="btn btn-primary" id="btn-gr-summary">Výsledková karta [Enter]</button>' : '<button type="button" class="btn btn-primary" id="btn-gr-next">Ďalšie kolo [Enter]</button>'}
            ${isAll ? '<button type="button" class="btn" id="btn-gr-restart-all">Nová zostava ↻</button>' : ''}
          </div>
        </aside>
      `;
      sideSlot.querySelector('#btn-gr-next')?.addEventListener('click', () => loadLevel(state.levelIdx + 1, false));
      sideSlot.querySelector('#btn-gr-summary')?.addEventListener('click', () => callbacks.onOpenSummary?.(getSummaryReport()));
      sideSlot.querySelector('#btn-gr-restart-all')?.addEventListener('click', startNewCampaign);
      return;
    }

    if (!canDiagnose()) {
      const redTaken = state.redOrbs.filter((o) => o.taken).length;
      sideSlot.innerHTML = `
        <div class="gr-corner-chip">
          <span>DIAGNOSTIKA ZAMKNUTÁ</span>
          <strong>${redTaken} / 2 ANATÓMIA</strong>
        </div>
      `;
      return;
    }

    if (state.diagCollapsed) {
      sideSlot.innerHTML = `
        <button type="button" class="gr-corner-chip is-unlocked" id="btn-gr-expand">
          <span>● DIAGNOSTIKA ODOMKNUTÁ</span>
          <strong>OTVORIŤ [T]</strong>
        </button>
      `;
      sideSlot.querySelector('#btn-gr-expand')?.addEventListener('click', () => {
        state.diagCollapsed = false;
        renderSidePanel();
      });
      return;
    }

    const pills = lvl.tags.map((t) => {
      const active = state.pickedTags.includes(t.id);
      return `
        <button type="button" class="gr-side-tag ${active ? 'is-picked' : ''}" data-tag-id="${t.id}">
          <span class="gr-tag-box">${active ? '■' : '□'}</span>
          <span class="gr-tag-text">
            <span>${t.sk}</span>
            <small>${t.en}</small>
          </span>
        </button>
      `;
    }).join('');

    sideSlot.innerHTML = `
      <aside class="gr-corner-panel">
        <div class="gr-corner-head">
          <span style="color: var(--swiss-red);">DIAGNOSTIKA · VYBER 3</span>
          <button type="button" class="gr-mini-close" id="btn-gr-collapse" title="Zbaliť [T]">—</button>
        </div>
        <div class="gr-side-tag-list">${pills}</div>
        ${state.diagMessage ? `<div class="gr-corner-alert">${state.diagMessage}</div>` : ''}
        <button
          type="button"
          class="btn btn-primary"
          style="width: 100%; margin-top: 10px;"
          id="btn-gr-verify"
          ${state.pickedTags.length === 3 ? '' : 'disabled'}
        >
          Overiť (${state.pickedTags.length}/3) [Enter]
        </button>
      </aside>
    `;

    sideSlot.querySelectorAll('[data-tag-id]').forEach((b) => {
      b.addEventListener('click', () => toggleTag(b.dataset.tagId));
    });
    sideSlot.querySelector('#btn-gr-verify')?.addEventListener('click', submitDiagnosis);
    sideSlot.querySelector('#btn-gr-collapse')?.addEventListener('click', () => {
      state.diagCollapsed = true;
      renderSidePanel();
    });
  }

  function bindHoldBtn(el, keyName) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[keyName] = true; });
    const off = () => { keys[keyName] = false; };
    el.addEventListener('pointerup', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('pointercancel', off);
  }

  function updateKeycapLights() {
    if (!dockLeft) return;
    const altEl = dockLeft.querySelector('[data-kbd="alt"]');
    const lEl = dockLeft.querySelector('[data-kbd="left"]');
    const rEl = dockLeft.querySelector('[data-kbd="right"]');
    const uEl = dockLeft.querySelector('[data-kbd="up"]');
    const dEl = dockLeft.querySelector('[data-kbd="down"]');
    if (altEl) altEl.classList.toggle('is-lit', physKeys.alt);
    if (lEl) lEl.classList.toggle('is-lit', physKeys.left);
    if (rEl) rEl.classList.toggle('is-lit', physKeys.right);
    if (uEl) uEl.classList.toggle('is-lit', physKeys.up);
    if (dEl) dEl.classList.toggle('is-lit', physKeys.down);
  }

  function ensureTouchPad() {
    if (!arenaWrap) return null;
    if (!touchPadEl) {
      touchPadEl = document.createElement('div');
      touchPadEl.className = 'gr-touch-pad';
      touchPadEl.id = 'gr-touch-pad';
      arenaWrap.appendChild(touchPadEl);
    }
    return touchPadEl;
  }

  function renderTouchPad() {
    const pad = ensureTouchPad();
    if (!pad) return;
    const lvl = getLevel();
    if (!lvl || !state.isTouchDevice || state.phase === 'loading') {
      pad.innerHTML = '';
      pad.hidden = true;
      return;
    }

    pad.hidden = false;
    const needsAlt = Boolean(lvl.abilities.kerning || lvl.abilities.leading);
    const altOn = isMobileAltActive();

    const leftHtml = needsAlt
      ? `
        <div class="gr-touch-left">
          <button
            type="button"
            class="gr-keycap-btn gr-alt-key ${altOn ? 'is-active' : ''}"
            id="btn-touch-alt"
            aria-pressed="${altOn ? 'true' : 'false'}"
          >
            <span class="gr-key-main">Alt</span>
            <span class="gr-key-sub">${state.mobileAltSticky ? 'ZAP ●' : '⌥ DRŽ / ŤUK'}</span>
          </button>
        </div>
      `
      : '<div class="gr-touch-left"></div>';

    const upActive = altOn && lvl.abilities.leading;
    const downActive = altOn && lvl.abilities.leading;
    const leftActive = altOn && lvl.abilities.kerning;
    const rightActive = altOn && lvl.abilities.kerning;

    const rightHtml = needsAlt
      ? `
        <div class="gr-touch-right">
          <div class="gr-dpad-grid ${altOn ? 'is-alt-mode' : ''}" role="group" aria-label="Šípky klávesnice">
            <button type="button" class="gr-keycap-btn gr-arrow-up ${upActive ? 'is-alt-ready' : 'is-dim'}" id="btn-touch-up" aria-label="Šípka hore">↑</button>
            <button type="button" class="gr-keycap-btn gr-arrow-left ${leftActive ? 'is-alt-ready' : ''}" id="btn-touch-left" aria-label="Šípka doľava">←</button>
            <button type="button" class="gr-keycap-btn gr-arrow-down ${downActive ? 'is-alt-ready' : 'is-dim'}" id="btn-touch-down" aria-label="Šípka dole">↓</button>
            <button type="button" class="gr-keycap-btn gr-arrow-right ${rightActive ? 'is-alt-ready' : ''}" id="btn-touch-right" aria-label="Šípka doprava">→</button>
          </div>
        </div>
      `
      : `
        <div class="gr-touch-right">
          <div class="gr-dpad-pair" role="group" aria-label="Otáčanie písmena">
            <button type="button" class="gr-keycap-btn" id="btn-touch-left" aria-label="Otočiť doľava">←</button>
            <button type="button" class="gr-keycap-btn" id="btn-touch-right" aria-label="Otočiť doprava">→</button>
          </div>
        </div>
      `;

    pad.innerHTML = leftHtml + rightHtml;

    // Ľavý kláves Alt (funguje ako podržanie palcom aj ako krátke ťuknutie pre jednu ruku)
    const altBtn = pad.querySelector('#btn-touch-alt');
    if (altBtn) {
      altBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        altPressTs = performance.now();
        arrowUsedDuringAlt = false;
        state.mobileAltHeld = true;
        keys.left = false;
        keys.right = false;
        sound.tick();
        haptic([10], state.hapticsOn);
        renderTouchPad();
      });

      const releaseAlt = (e) => {
        if (!state.mobileAltHeld) return;
        e.preventDefault();
        const heldMs = performance.now() - altPressTs;
        state.mobileAltHeld = false;
        if (heldMs < 260 && !arrowUsedDuringAlt) {
          state.mobileAltSticky = !state.mobileAltSticky;
        } else if (arrowUsedDuringAlt) {
          state.mobileAltSticky = false;
        }
        stopArrowRepeat();
        renderTouchPad();
      };
      altBtn.addEventListener('pointerup', releaseAlt);
      altBtn.addEventListener('pointercancel', releaseAlt);
    }

    // Pravý šípkový kríž (bez Alt = otáčanie ←/→; s Alt = radenie ←/→ alebo preklad ↑/↓)
    const bindTouchArrow = (sel, dir) => {
      const btn = pad.querySelector(sel);
      if (!btn) return;

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        stopArrowRepeat();

        if (isMobileAltActive()) {
          arrowUsedDuringAlt = true;
          const stepFn = () => {
            if (dir === 'left' && lvl.abilities.kerning) adjustKerning(-20);
            else if (dir === 'right' && lvl.abilities.kerning) adjustKerning(20);
            else if (dir === 'up' && lvl.abilities.leading) adjustLeading(-20);
            else if (dir === 'down' && lvl.abilities.leading) adjustLeading(20);
            else {
              sound.wrongNode();
              showToast(
                lvl.abilities.kerning
                  ? 'V TOMTO KOLE POUŽI Alt + ← / → PRE RADENIE (KERNING)'
                  : 'V TOMTO KOLE POUŽI Alt + ↑ / ↓ PRE PREKLAD (LEADING)',
                2.2
              );
              stopArrowRepeat();
            }
          };
          stepFn();
          repeatTimeout = setTimeout(() => {
            repeatInterval = setInterval(stepFn, 140);
          }, 280);
          return;
        }

        // Bez Alt: ← / → otáčajú písmenom; ↑ spustí mikroskopický skok; ↓ pripomenie skratku Alt
        if (dir === 'left') keys.left = true;
        else if (dir === 'right') keys.right = true;
        else if (dir === 'up') triggerMicroHop();
        else {
          sound.wrongNode();
          showToast(
            lvl.abilities.leading
              ? 'PODRŽ [Alt] VĽAVO + ŠÍPKY ↑ / ↓ PRE PREKLAD (LEADING)'
              : 'PODRŽ [Alt] VĽAVO + ŠÍPKY ← / → PRE RIEDENIE (TRACKING)',
            2.4
          );
        }
      });

      const off = () => {
        stopArrowRepeat();
        if (dir === 'left') keys.left = false;
        if (dir === 'right') keys.right = false;
      };
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointerleave', off);
      btn.addEventListener('pointercancel', off);
    };

    bindTouchArrow('#btn-touch-left', 'left');
    bindTouchArrow('#btn-touch-right', 'right');
    bindTouchArrow('#btn-touch-up', 'up');
    bindTouchArrow('#btn-touch-down', 'down');
  }

  function syncUI() {
    const lvl = getLevel();
    if (!lvl) return;

    if (headerSub) headerSub.textContent = `${lvl.chapter} · ${lvl.title}`;
    if (arenaWrap) arenaWrap.style.backgroundColor = PALETTES[state.paletteKey].bg;
    if (btnPal) btnPal.textContent = PALETTES[state.paletteKey].name;
    if (btnSound) btnSound.textContent = sound.isMuted() ? '🔇' : '🔊';

    if (btnTilt) {
      btnTilt.textContent = state.tiltEnabled ? 'NÁKLON: ZAP' : 'NÁKLON';
      btnTilt.classList.toggle('btn-primary', state.tiltEnabled);
    }
    if (btnTiltMode) {
      btnTiltMode.hidden = !state.tiltEnabled;
      btnTiltMode.textContent = state.tiltMode === 'labyrinth' ? 'LABYRINT 360°' : 'VOLANT';
    }
    if (btnCalib) {
      btnCalib.hidden = !state.tiltEnabled;
    }

    if (roundTabs) {
      roundTabs.innerHTML = state.campaign.map((l, i) => {
        const solved = state.collectedKeys.has(orbKey(l.id, 'diag', 'solved'));
        return `
          <button
            type="button"
            class="seg-btn ${i === state.levelIdx ? 'is-active' : ''} ${solved ? 'is-solved' : ''}"
            data-round-idx="${i}"
            title="${l.chapter}: ${l.title}"
          >0${i + 1}</button>
        `;
      }).join('');
      roundTabs.querySelectorAll('[data-round-idx]').forEach((b) => {
        b.addEventListener('click', () => loadLevel(Number(b.dataset.roundIdx), false));
      });
    }

    const sl0 = state.slots[0];
    const showExt = lvl.abilities.extended && (!sl0 || sl0.wdthSupported);

    // Desktop: klikateľné aj klávesnicou podsvietené tlačidlá Alt + 4 šípky (ako na mobile)
    const desktopAltOn = physKeys.alt || isMobileAltActive();
    const desktopShortcutHint = (!state.isTouchDevice && (lvl.abilities.kerning || lvl.abilities.leading))
      ? `
        <div class="gr-kbd-hint" id="gr-kbd-hint" title="Drž Alt (Option) + šípky na klávesnici alebo klikni na Alt a šípky">
          <span class="gr-micro-lbl">${lvl.abilities.kerning ? 'RIEDENIE:' : 'PREKLAD:'}</span>
          <button type="button" class="gr-kbd ${desktopAltOn ? 'is-lit' : ''}" data-kbd="alt" id="btn-desk-alt">Alt</button>
          <span class="gr-kbd-plus">+</span>
          <button type="button" class="gr-kbd ${desktopAltOn && lvl.abilities.kerning ? 'is-lit' : ''}" data-kbd="left" id="btn-desk-left">←</button>
          <button type="button" class="gr-kbd ${desktopAltOn && lvl.abilities.leading ? 'is-lit' : ''}" data-kbd="up" id="btn-desk-up">↑</button>
          <button type="button" class="gr-kbd ${desktopAltOn && lvl.abilities.leading ? 'is-lit' : ''}" data-kbd="down" id="btn-desk-down">↓</button>
          <button type="button" class="gr-kbd ${desktopAltOn && lvl.abilities.kerning ? 'is-lit' : ''}" data-kbd="right" id="btn-desk-right">→</button>
        </div>
      `
      : '';

    if (dockLeft) {
      const rotBtnsHtml = state.isTouchDevice
        ? ''
        : '<button type="button" class="btn" id="btn-gr-rot-l" title="Otočiť doľava [← / A]">←</button><button type="button" class="btn" id="btn-gr-rot-r" title="Otočiť doprava [→ / D]">→</button><button type="button" class="btn" id="btn-gr-hop" title="Mikroskopický skok od steny [↑ / W]">↑ SKOK</button>';

      dockLeft.innerHTML = `
        ${rotBtnsHtml}
        ${lvl.abilities.bold ? '<button type="button" class="btn" id="btn-gr-bold">HRÚBKA [SPACE]</button>' : ''}
        ${showExt ? '<button type="button" class="btn" id="btn-gr-ext">ŠÍRKA [E]</button>' : ''}
        ${lvl.abilities.italic ? `<button type="button" class="btn ${state.isItalic ? 'btn-primary' : ''}" id="btn-gr-ital">${state.isItalic ? 'ITALIKA [I / R]' : 'STOJATÉ [I]'}</button>` : ''}
        ${desktopShortcutHint}
      `;

      bindHoldBtn(dockLeft.querySelector('#btn-gr-rot-l'), 'left');
      bindHoldBtn(dockLeft.querySelector('#btn-gr-rot-r'), 'right');
      dockLeft.querySelector('#btn-gr-hop')?.addEventListener('click', triggerMicroHop);
      bindHoldBtn(dockLeft.querySelector('#btn-gr-bold'), 'bold');
      bindHoldBtn(dockLeft.querySelector('#btn-gr-ext'), 'extended');
      dockLeft.querySelector('#btn-gr-ital')?.addEventListener('click', () => setItalic(!state.isItalic));

      // Klikateľné desktopové Alt + 4 šípky
      dockLeft.querySelector('#btn-desk-alt')?.addEventListener('click', () => {
        state.mobileAltSticky = !state.mobileAltSticky;
        sound.tick();
        syncUI();
      });
      dockLeft.querySelector('#btn-desk-left')?.addEventListener('click', () => {
        if (!desktopAltOn) { showToast('NAJPRV STLAČ / DRŽ Alt (Option) + ←', 2.0); return; }
        if (lvl.abilities.kerning) adjustKerning(-20);
      });
      dockLeft.querySelector('#btn-desk-right')?.addEventListener('click', () => {
        if (!desktopAltOn) { showToast('NAJPRV STLAČ / DRŽ Alt (Option) + →', 2.0); return; }
        if (lvl.abilities.kerning) adjustKerning(20);
      });
      dockLeft.querySelector('#btn-desk-up')?.addEventListener('click', () => {
        if (!desktopAltOn) { triggerMicroHop(); return; }
        if (lvl.abilities.leading) adjustLeading(-20);
      });
      dockLeft.querySelector('#btn-desk-down')?.addEventListener('click', () => {
        if (!desktopAltOn) { showToast('NAJPRV STLAČ / DRŽ Alt (Option) + ↓', 2.0); return; }
        if (lvl.abilities.leading) adjustLeading(20);
      });
    }

    updateKeycapLights();
    renderTouchPad();
    renderSidePanel();
  }

  function getSummaryReport() {
    return {
      score: state.score,
      bestScore: state.bestScore,
      discoveredTerms: Array.from(state.discoveredTerms),
      diagStats: {
        ...state.diagStats,
        wrongByCategory: { ...state.diagStats.wrongByCategory }
      },
      quizStats: { ...state.quizStats },
      anatomyMistakes: state.anatomyMistakes,
      fontsPlayed: state.campaign.map((l) => ({
        round: l.roundNum,
        glyphs: l.slots.map((s) => s.char).join(' '),
        fontName: l.fontName,
        authorMeta: l.authorMeta
      }))
    };
  }

  // =========================================================================
  // GLOBÁLNE LISTENERY & SPUSTENIE SLUČKY
  // =========================================================================

  const onKeyDown = (e) => {
    if (state.pausedByDrawer) return;
    const lvl = getLevel();
    if (!lvl) return;

    if (e.key === 'Alt') {
      if (lvl.abilities.kerning || lvl.abilities.leading) e.preventDefault();
      physKeys.alt = true;
      updateKeycapLights();
    }

    if (state.activeQuiz) {
      if (e.key === '1') { e.preventDefault(); answerBonusQuiz(0); return; }
      if (e.key === '2') { e.preventDefault(); answerBonusQuiz(1); return; }
      if (e.key === '3') { e.preventDefault(); answerBonusQuiz(2); return; }
      if (e.key === 'Escape') { e.preventDefault(); skipBonusQuiz(); return; }
      return;
    }

    // Dôsledne blokujeme Alt + šípky proti „Späť v prehliadači“ na Windows/Chrome
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      physKeys.alt = true;
      if (e.key === 'ArrowLeft') { physKeys.left = true; if (lvl.abilities.kerning) adjustKerning(-20); }
      if (e.key === 'ArrowRight') { physKeys.right = true; if (lvl.abilities.kerning) adjustKerning(20); }
      if (e.key === 'ArrowUp') { physKeys.up = true; if (lvl.abilities.leading) adjustLeading(-20); }
      if (e.key === 'ArrowDown') { physKeys.down = true; if (lvl.abilities.leading) adjustLeading(20); }
      updateKeycapLights();
      return;
    }

    if (state.phase === 'won' || state.phase === 'all_won') {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (state.phase === 'all_won') callbacks.onOpenSummary?.(getSummaryReport());
        else loadLevel(state.levelIdx + 1, false);
      }
      return;
    }

    if (e.key === 'Enter' && canDiagnose() && !state.diagCollapsed && state.pickedTags.length === 3) {
      e.preventDefault();
      submitDiagnosis();
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      keys.left = true;
      if (e.key === 'ArrowLeft') { physKeys.left = true; updateKeycapLights(); }
    }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      keys.right = true;
      if (e.key === 'ArrowRight') { physKeys.right = true; updateKeycapLights(); }
    }
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      if (e.key === 'ArrowUp') { physKeys.up = true; updateKeycapLights(); }
      triggerMicroHop();
    }
    else if (e.key === 'ArrowDown' && lvl.abilities.leading) {
      e.preventDefault();
      sound.wrongNode();
      showToast('PRE PREKLAD (LEADING) PODRŽ Alt (Option) + ŠÍPKY ↑ / ↓', 2.4);
    }
    else if ((e.key === 'q' || e.key === 'Q') && (lvl.abilities.kerning || lvl.abilities.leading)) {
      e.preventDefault();
      sound.wrongNode();
      showToast(
        lvl.abilities.kerning
          ? 'POUŽI INDESIGN SKRATKU: PODRŽ Alt (Option) + ŠÍPKY ← / →'
          : 'POUŽI INDESIGN SKRATKU: PODRŽ Alt (Option) + ŠÍPKY ↑ / ↓',
        2.5
      );
    }
    else if (e.key === ' ') { e.preventDefault(); keys.bold = true; }
    else if (e.key === 'e' || e.key === 'E') { e.preventDefault(); keys.extended = true; }
    else if (e.key === 'i' || e.key === 'I') { e.preventDefault(); setItalic(!state.isItalic); }
    else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); sound.toggleMute(); syncUI(); }
    else if (e.key === 't' || e.key === 'T') {
      if (canDiagnose()) {
        e.preventDefault();
        state.diagCollapsed = !state.diagCollapsed;
        renderSidePanel();
      }
    }
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFullscreen(); }
    else if (e.key === 'Backspace' || (e.shiftKey && (e.key === 'r' || e.key === 'R'))) {
      e.preventDefault();
      resetBallToSpawn();
    }
    else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      if (lvl.abilities.italic && state.isItalic) {
        setItalic(false);
      } else if (lvl.abilities.italic) {
        showToast('UŽ SI V STOJATOM PÍSME · ITALIKU ZAPNEŠ CEZ [I] · ŠTART = [BACKSPACE]', 2.4);
      } else {
        resetBallToSpawn();
      }
    }
  };

  const onKeyUp = (e) => {
    if (e.key === 'Alt') { physKeys.alt = false; updateKeycapLights(); }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = false; physKeys.left = false; updateKeycapLights(); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = false; physKeys.right = false; updateKeycapLights(); }
    else if (e.key === 'ArrowUp') { physKeys.up = false; updateKeycapLights(); }
    else if (e.key === 'ArrowDown') { physKeys.down = false; updateKeycapLights(); }
    else if (e.key === ' ') keys.bold = false;
    else if (e.key === 'e' || e.key === 'E') keys.extended = false;
  };

  const onBlur = () => {
    keys.left = false;
    keys.right = false;
    keys.bold = false;
    keys.extended = false;
    physKeys.alt = false;
    physKeys.left = false;
    physKeys.right = false;
    physKeys.up = false;
    physKeys.down = false;
    state.mobileAltHeld = false;
    stopArrowRepeat();
    updateKeycapLights();
  };

  let touchDetectedEver = false;
  const detectTouchUI = () => (
    touchDetectedEver ||
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(hover: none)').matches ||
    window.innerWidth <= 900
  );

  const onFirstTouch = () => {
    if (!touchDetectedEver) {
      touchDetectedEver = true;
      if (!state.isTouchDevice) {
        state.isTouchDevice = true;
        syncUI();
      }
    }
  };

  const onResize = () => {
    const nextTouch = detectTouchUI();
    if (nextTouch !== state.isTouchDevice) {
      state.isTouchDevice = nextTouch;
      syncUI();
    } else {
      renderTouchPad();
    }
    resizeCanvas();
    if (state.tiltEnabled) state.tiltCalibrated = false;
  };

  const onVisibility = () => {
    if (document.visibilityState === 'visible' && (state.tiltEnabled || document.fullscreenElement || state.isPseudoFs)) {
      requestWakeLock();
    } else {
      onBlur();
    }
  };

  function start() {
    btnTilt?.addEventListener('click', toggleTilt);
    btnTiltMode?.addEventListener('click', toggleTiltMode);
    btnCalib?.addEventListener('click', calibrateTilt);
    btnPal?.addEventListener('click', () => {
      state.paletteKey = state.paletteKey === 'calm' ? 'medium' : 'calm';
      syncUI();
    });
    btnSound?.addEventListener('click', () => {
      sound.toggleMute();
      syncUI();
    });
    btnReset?.addEventListener('click', resetBallToSpawn);
    btnFsInner?.addEventListener('click', toggleFullscreen);

    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('fullscreenchange', () => requestAnimationFrame(resizeCanvas));
    document.addEventListener('visibilitychange', onVisibility);

    lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.032, (now - lastTs) / 1000);
      lastTs = now;
      stepPhysics(dt);
      drawFrame();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    startNewCampaign();
  }

  return {
    start,
    startNewCampaign,
    toggleFullscreen,
    setPaused(paused) {
      state.pausedByDrawer = Boolean(paused);
      if (paused) onBlur();
    },
    getDiscoveredTerms() {
      return Array.from(state.discoveredTerms);
    },
    getSummaryReport
  };
}
