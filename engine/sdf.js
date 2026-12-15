/**
 * Geometrický engine: supersamplovaný obojstranný Signed Distance Field (560×560),
 * explicitné načítavanie variabilných fontov (wght, wdth, ital) a auto-kalibrácia mostov.
 */

export const WORLD_SPAN = 420;
export const WORLD_HALF = WORLD_SPAN / 2;
export const MASK_N = 560;
export const PX_PER_UNIT = MASK_N / WORLD_SPAN;

export const BALL_R_NORMAL = 4.6;
export const BALL_R_VISUAL_SQUEEZE = 2.15;
export const BALL_R_PHYS_SQUEEZE = 0.50;

function formatStretchKeyword(pct) {
  if (pct >= 140) return 'extra-expanded';
  if (pct >= 120) return 'expanded';
  if (pct >= 108) return 'semi-expanded';
  return 'normal';
}

export function applyVariableFont(ctx, slot, wght, wdthPct, usePercentStretch = true, isItalic = false) {
  const w = Math.round(wght);
  const pct = Math.round(wdthPct);
  const stylePrefix = isItalic ? 'italic ' : '';
  if (slot.extWdth > 100 && pct > 100) {
    if (usePercentStretch) {
      ctx.font = `${stylePrefix}${w} ${pct}% ${slot.fontSize}px ${slot.fontFamily}`;
      if ('fontStretch' in ctx) ctx.fontStretch = `${pct}%`;
    } else {
      const kw = formatStretchKeyword(pct);
      ctx.font = `${stylePrefix}${kw} ${w} ${slot.fontSize}px ${slot.fontFamily}`;
      if ('fontStretch' in ctx) ctx.fontStretch = kw;
    }
  } else {
    ctx.font = `${stylePrefix}${w} ${slot.fontSize}px ${slot.fontFamily}`;
    if ('fontStretch' in ctx) ctx.fontStretch = 'normal';
  }
}

export async function ensureLevelFontsLoaded(lvl) {
  if (!document.fonts || typeof document.fonts.load !== 'function') return;
  const tasks = [];
  lvl.slots.forEach((s) => {
    const sample = `${s.char}Hxpg`;
    tasks.push(document.fonts.load(`${s.baseWght} ${s.fontSize}px ${s.fontFamily}`, sample).catch(() => {}));
    if (lvl.abilities.bold) {
      tasks.push(document.fonts.load(`${s.boldWght} ${s.fontSize}px ${s.fontFamily}`, sample).catch(() => {}));
    }
    if (lvl.abilities.italic) {
      tasks.push(document.fonts.load(`italic ${s.baseWght} ${s.fontSize}px ${s.fontFamily}`, sample).catch(() => {}));
      if (lvl.abilities.bold) {
        tasks.push(document.fonts.load(`italic ${s.boldWght} ${s.fontSize}px ${s.fontFamily}`, sample).catch(() => {}));
      }
    }
    if (s.extWdth > 100) {
      tasks.push(document.fonts.load(`${s.baseWght} ${s.extWdth}% ${s.fontSize}px ${s.fontFamily}`, sample).catch(() => {}));
      tasks.push(document.fonts.load(`expanded ${s.baseWght} ${s.fontSize}px ${s.fontFamily}`, sample).catch(() => {}));
    }
  });
  tasks.push(document.fonts.load('600 12px "IBM Plex Mono"', '0123456789').catch(() => {}));
  await Promise.all(tasks);
  await document.fonts.ready;
}

function detectWidthAxisSupport(slot) {
  if (slot.extWdth <= 100) return { supported: false, usePercent: true };
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 100;
  const ctx = c.getContext('2d');

  applyVariableFont(ctx, slot, slot.baseWght, 100, true, false);
  const wBase = ctx.measureText(slot.char).width;

  applyVariableFont(ctx, slot, slot.baseWght, slot.extWdth, true, false);
  const wPct = ctx.measureText(slot.char).width;
  if (wPct > wBase * 1.07) return { supported: true, usePercent: true };

  applyVariableFont(ctx, slot, slot.baseWght, slot.extWdth, false, false);
  const wKw = ctx.measureText(slot.char).width;
  if (wKw > wBase * 1.07) return { supported: true, usePercent: false };

  return { supported: false, usePercent: true };
}

function computeUnsignedChamfer(bin, N, targetVal) {
  const INF = 1e6;
  const d = new Float32Array(N * N);
  for (let i = 0; i < N * N; i += 1) d[i] = bin[i] === targetVal ? INF : 0;

  for (let y = 1; y < N - 1; y += 1) {
    const row = y * N;
    for (let x = 1; x < N - 1; x += 1) {
      const idx = row + x;
      let v = d[idx];
      if (v === 0) continue;
      const a = d[idx - 1] + 3;
      const b = d[idx - N] + 3;
      const c = d[idx - N - 1] + 4;
      const e = d[idx - N + 1] + 4;
      if (a < v) v = a;
      if (b < v) v = b;
      if (c < v) v = c;
      if (e < v) v = e;
      d[idx] = v;
    }
  }
  for (let y = N - 2; y >= 1; y -= 1) {
    const row = y * N;
    for (let x = N - 2; x >= 1; x -= 1) {
      const idx = row + x;
      let v = d[idx];
      if (v === 0) continue;
      const a = d[idx + 1] + 3;
      const b = d[idx + N] + 3;
      const c = d[idx + N + 1] + 4;
      const e = d[idx + N - 1] + 4;
      if (a < v) v = a;
      if (b < v) v = b;
      if (c < v) v = c;
      if (e < v) v = e;
      d[idx] = v;
    }
  }
  const invScale = 1 / (3.0 * PX_PER_UNIT);
  for (let i = 0; i < N * N; i += 1) {
    d[i] = d[i] >= INF * 0.5 ? 0 : d[i] * invScale;
  }
  return d;
}

function dilateBinaryMask1px(bin, N) {
  const out = new Uint8Array(N * N);
  for (let y = 1; y < N - 1; y += 1) {
    const row = y * N;
    for (let x = 1; x < N - 1; x += 1) {
      const i = row + x;
      if (
        bin[i] ||
        bin[i - 1] || bin[i + 1] ||
        bin[i - N] || bin[i + N] ||
        bin[i - N - 1] || bin[i - N + 1] ||
        bin[i + N - 1] || bin[i + N + 1]
      ) {
        out[i] = 1;
      }
    }
  }
  return out;
}

function computeSignedDistanceField(bin, N) {
  const inside = computeUnsignedChamfer(bin, N, 1);
  const outside = computeUnsignedChamfer(bin, N, 0);
  const sdf = new Float32Array(N * N);
  for (let i = 0; i < N * N; i += 1) {
    sdf[i] = bin[i] ? inside[i] : -outside[i];
  }
  return sdf;
}

export function sampleSDFGrid(sdf, lx, ly) {
  const x = (lx + WORLD_HALF) * PX_PER_UNIT;
  const y = (ly + WORLD_HALF) * PX_PER_UNIT;
  if (x < 1 || y < 1 || x >= MASK_N - 2 || y >= MASK_N - 2) {
    const dx = Math.max(0, 1 - x, x - (MASK_N - 2)) / PX_PER_UNIT;
    const dy = Math.max(0, 1 - y, y - (MASK_N - 2)) / PX_PER_UNIT;
    return -120 - Math.hypot(dx, dy);
  }
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const i00 = sdf[iy * MASK_N + ix];
  const i10 = sdf[iy * MASK_N + ix + 1];
  const i01 = sdf[(iy + 1) * MASK_N + ix];
  const i11 = sdf[(iy + 1) * MASK_N + ix + 1];
  const top = i00 + (i10 - i00) * fx;
  const bot = i01 + (i11 - i01) * fx;
  return top + (bot - top) * fy;
}

export function buildSlotRuntime(slotDef, sharedBaselineOffset = null, supportItalic = false, supportBold = true) {
  const wdthInfo = detectWidthAxisSupport(slotDef);

  const probe = document.createElement('canvas');
  probe.width = 64;
  probe.height = 64;
  const pCtx = probe.getContext('2d');
  applyVariableFont(pCtx, slotDef, slotDef.baseWght, 100, wdthInfo.usePercent, false);
  const mChar = pCtx.measureText(slotDef.char);
  const mCap = pCtx.measureText('H');
  const mX = pCtx.measureText('x');
  const mDesc = pCtx.measureText('pg');
  const asc = mChar.actualBoundingBoxAscent || slotDef.fontSize * 0.72;
  const desc = mChar.actualBoundingBoxDescent || slotDef.fontSize * 0.12;
  const baselineOffset = sharedBaselineOffset !== null ? sharedBaselineOffset : (asc - desc) / 2;

  const bakeVariant = (wght, wdthPct, isHairlinePass = false, isItalic = false) => {
    const c = document.createElement('canvas');
    c.width = MASK_N;
    c.height = MASK_N;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, MASK_N, MASK_N);

    ctx.save();
    ctx.scale(PX_PER_UNIT, PX_PER_UNIT);
    applyVariableFont(ctx, slotDef, wght, wdthPct, wdthInfo.usePercent, isItalic);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFF';
    ctx.fillText(slotDef.char, WORLD_HALF, WORLD_HALF + baselineOffset);
    ctx.restore();

    const data = ctx.getImageData(0, 0, MASK_N, MASK_N).data;
    const threshold = isHairlinePass ? 28 : 56;
    const bin = new Uint8Array(MASK_N * MASK_N);
    let minX = MASK_N;
    let maxX = 0;
    let minY = MASK_N;
    let maxY = 0;
    for (let y = 0; y < MASK_N; y += 1) {
      for (let x = 0; x < MASK_N; x += 1) {
        const idx = y * MASK_N + x;
        if (data[idx * 4] > threshold) {
          bin[idx] = 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const physBin = isHairlinePass ? dilateBinaryMask1px(bin, MASK_N) : bin;
    return {
      sdf: computeSignedDistanceField(physBin, MASK_N),
      bbox: {
        minX: minX / PX_PER_UNIT - WORLD_HALF,
        maxX: maxX / PX_PER_UNIT - WORLD_HALF,
        minY: minY / PX_PER_UNIT - WORLD_HALF,
        maxY: maxY / PX_PER_UNIT - WORLD_HALF
      }
    };
  };

  const vReg = bakeVariant(slotDef.baseWght, 100, false, false);
  const vBold = supportBold ? bakeVariant(slotDef.boldWght, 100, true, false) : vReg;
  const vExt = wdthInfo.supported ? bakeVariant(slotDef.baseWght, slotDef.extWdth, false, false) : null;
  const vBoldExt = (wdthInfo.supported && supportBold) ? bakeVariant(slotDef.boldWght, slotDef.extWdth, true, false) : vExt;

  const vItalReg = supportItalic ? bakeVariant(slotDef.baseWght, 100, false, true) : null;
  const vItalBold = (supportItalic && supportBold) ? bakeVariant(slotDef.boldWght, 100, true, true) : vItalReg;
  const vItalExt = (supportItalic && wdthInfo.supported) ? bakeVariant(slotDef.baseWght, slotDef.extWdth, false, true) : null;
  const vItalBoldExt = (supportItalic && wdthInfo.supported && supportBold) ? bakeVariant(slotDef.boldWght, slotDef.extWdth, true, true) : vItalExt;

  return {
    ...slotDef,
    wdthSupported: wdthInfo.supported,
    italicSupported: supportItalic,
    usePercentStretch: wdthInfo.usePercent,
    sdfReg: vReg.sdf,
    sdfBold: vBold.sdf,
    sdfExt: vExt ? vExt.sdf : vReg.sdf,
    sdfBoldExt: vBoldExt ? vBoldExt.sdf : vBold.sdf,
    sdfItalReg: vItalReg ? vItalReg.sdf : vReg.sdf,
    sdfItalBold: vItalBold ? vItalBold.sdf : vBold.sdf,
    sdfItalExt: vItalExt ? vItalExt.sdf : (vItalReg ? vItalReg.sdf : vReg.sdf),
    sdfItalBoldExt: vItalBoldExt ? vItalBoldExt.sdf : (vItalBold ? vItalBold.sdf : vBold.sdf),
    bbox: vReg.bbox,
    bboxExt: vExt ? vExt.bbox : vReg.bbox,
    bboxBold: vBold.bbox,
    bboxItal: vItalReg ? vItalReg.bbox : vReg.bbox,
    baselineOffset,
    metrics: {
      baselineY: baselineOffset,
      capY: baselineOffset - (mCap.actualBoundingBoxAscent || slotDef.fontSize * 0.72),
      xY: baselineOffset - (mX.actualBoundingBoxAscent || slotDef.fontSize * 0.50),
      descY: baselineOffset + (mDesc.actualBoundingBoxDescent || slotDef.fontSize * 0.22)
    },
    curX: slotDef.baseX,
    curY: slotDef.baseY
  };
}

export function calibrateBridgeRange(lvl, slots) {
  let kernMin = -220;
  let leadMin = -220;
  if (slots.length < 2) return { kernMin, kernMax: 60, leadMin, leadMax: 60 };

  const targetOverlapDepth = BALL_R_NORMAL + 1.5;

  if (lvl.abilities.kerning) {
    // Overíme každú susednú dvojicu znakov v slove, aby sa dalo prejsť celým slovom zľava doprava
    let maxRequiredShift = 160;
    for (let i = 0; i < slots.length - 1; i += 1) {
      const s0 = slots[i];
      const s1 = slots[i + 1];
      let pairShift = 180;
      for (let shift = 20; shift <= 280; shift += 4) {
        const x0 = s0.baseX + shift / 2;
        const x1 = s1.baseX - shift / 2;
        const yMin = Math.max(s0.bbox.minY + s0.baseY, s1.bbox.minY + s1.baseY);
        const yMax = Math.min(s0.bbox.maxY + s0.baseY, s1.bbox.maxY + s1.baseY);
        const xMin = Math.max(s0.bbox.minX + x0, s1.bbox.minX + x1);
        const xMax = Math.min(s0.bbox.maxX + x0, s1.bbox.maxX + x1);

        let maxBridge = -100;
        if (xMax > xMin && yMax > yMin) {
          for (let y = yMin; y <= yMax; y += 3) {
            for (let x = xMin; x <= xMax; x += 3) {
              const d0 = sampleSDFGrid(s0.sdfReg, x - x0, y - s0.baseY);
              const d1 = sampleSDFGrid(s1.sdfReg, x - x1, y - s1.baseY);
              const bridge = Math.min(d0, d1);
              if (bridge > maxBridge) maxBridge = bridge;
            }
          }
        }
        if (maxBridge >= targetOverlapDepth) {
          pairShift = shift + 16;
          break;
        }
      }
      if (pairShift > maxRequiredShift) maxRequiredShift = pairShift;
    }
    const emNeeded = Math.ceil(maxRequiredShift / lvl.kernScalePx / 20) * 20;
    kernMin = -Math.max(180, Math.min(540, emNeeded));
  }

  if (lvl.abilities.leading) {
    // Overíme prepojenie medzi horným (row 0) a dolným (row 1) riadkom
    const topSlots = slots.filter((s, idx) => (s.row ?? (idx === 0 ? 0 : 1)) === 0);
    const botSlots = slots.filter((s, idx) => (s.row ?? (idx === 0 ? 0 : 1)) === 1);
    let minRequiredShiftY = 260;

    for (let t = 0; t < topSlots.length; t += 1) {
      for (let b = 0; b < botSlots.length; b += 1) {
        const s0 = topSlots[t];
        const s1 = botSlots[b];
        for (let shift = 20; shift <= 280; shift += 4) {
          const y0 = s0.baseY + shift / 2;
          const y1 = s1.baseY - shift / 2;
          const yMin = Math.max(s0.bbox.minY + y0, s1.bbox.minY + y1);
          const yMax = Math.min(s0.bbox.maxY + y0, s1.bbox.maxY + y1);
          const xMin = Math.max(s0.bbox.minX + s0.baseX, s1.bbox.minX + s1.baseX);
          const xMax = Math.min(s0.bbox.maxX + s0.baseX, s1.bbox.maxX + s1.baseX);

          let maxBridge = -100;
          if (xMax > xMin && yMax > yMin) {
            for (let y = yMin; y <= yMax; y += 3) {
              for (let x = xMin; x <= xMax; x += 3) {
                const d0 = sampleSDFGrid(s0.sdfReg, x - s0.baseX, y - y0);
                const d1 = sampleSDFGrid(s1.sdfReg, x - s1.baseX, y - y1);
                const bridge = Math.min(d0, d1);
                if (bridge > maxBridge) maxBridge = bridge;
              }
            }
          }
          if (maxBridge >= targetOverlapDepth) {
            const needed = shift + 16;
            if (needed < minRequiredShiftY) minRequiredShiftY = needed;
            break;
          }
        }
      }
    }
    const emNeeded = Math.ceil(minRequiredShiftY / lvl.leadScalePx / 20) * 20;
    leadMin = -Math.max(160, Math.min(480, emNeeded));
  }

  return { kernMin, kernMax: 60, leadMin, leadMax: 60 };
}

function worldToGrid(lx, ly) {
  const gx = Math.max(1, Math.min(MASK_N - 2, Math.round((lx + WORLD_HALF) * PX_PER_UNIT)));
  const gy = Math.max(1, Math.min(MASK_N - 2, Math.round((ly + WORLD_HALF) * PX_PER_UNIT)));
  return { gx, gy };
}

/**
 * Flood-fill (BFS) priamo po SDF mriežke: nájde presne tie pixely znaku,
 * do ktorých sa koliesko dokáže plynulo dokotúľať bez zaseknutia v úzkom hrdle.
 */
export function computeReachableMask(slot, seedLx, seedLy, useBoldForNav) {
  const sdf = useBoldForNav ? slot.sdfBold : slot.sdfReg;
  // Bez Bold musí koliesko prejsť s polomerom BALL_R_NORMAL (+ bezpečnostná rezerva 0.45);
  // s Bold prejde cez vlasovky pri BALL_R_PHYS_SQUEEZE.
  const minClearance = useBoldForNav ? (BALL_R_PHYS_SQUEEZE + 0.35) : (BALL_R_NORMAL + 0.45);

  const total = MASK_N * MASK_N;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  // Nájdi najbližší priechodný štartovací pixel k seedLx, seedLy
  const seedG = worldToGrid(seedLx, seedLy);
  let startIdx = -1;
  if (sdf[seedG.gy * MASK_N + seedG.gx] >= minClearance) {
    startIdx = seedG.gy * MASK_N + seedG.gx;
  } else {
    let bestD2 = 1e9;
    for (let y = 2; y < MASK_N - 2; y += 2) {
      const row = y * MASK_N;
      for (let x = 2; x < MASK_N - 2; x += 2) {
        if (sdf[row + x] >= minClearance) {
          const d2 = (x - seedG.gx) * (x - seedG.gx) + (y - seedG.gy) * (y - seedG.gy);
          if (d2 < bestD2) {
            bestD2 = d2;
            startIdx = row + x;
          }
        }
      }
    }
  }

  if (startIdx < 0) return visited;

  let head = 0;
  let tail = 0;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % MASK_N;
    const y = (idx - x) / MASK_N;
    if (x <= 1 || x >= MASK_N - 2 || y <= 1 || y >= MASK_N - 2) continue;

    const n1 = idx - 1;
    if (!visited[n1] && sdf[n1] >= minClearance) { visited[n1] = 1; queue[tail++] = n1; }
    const n2 = idx + 1;
    if (!visited[n2] && sdf[n2] >= minClearance) { visited[n2] = 1; queue[tail++] = n2; }
    const n3 = idx - MASK_N;
    if (!visited[n3] && sdf[n3] >= minClearance) { visited[n3] = 1; queue[tail++] = n3; }
    const n4 = idx + MASK_N;
    if (!visited[n4] && sdf[n4] >= minClearance) { visited[n4] = 1; queue[tail++] = n4; }
  }

  return visited;
}

/**
 * Vyberie štartovací bod zaručene v NAJVÄČŠOM súvislom komponente písmena,
 * aby koliesko ani bez Bold nikdy neostalo uväznené v malej odrezanej komôrke.
 */
export function findBestReachableSpawn(slot, rx, ry, useBoldForNav) {
  const { minX, maxX, minY, maxY } = slot.bbox;
  const cx = (minX + maxX) / 2;
  const halfW = Math.max(20, (maxX - minX) / 2);
  const tx = cx + rx * halfW;
  const ty = minY + ry * (maxY - minY);

  const sdf = useBoldForNav ? slot.sdfBold : slot.sdfReg;
  const minClearance = useBoldForNav ? (BALL_R_PHYS_SQUEEZE + 0.35) : (BALL_R_NORMAL + 0.45);
  const total = MASK_N * MASK_N;
  const seen = new Uint8Array(total);
  const queue = new Int32Array(total);

  let largestPixels = null;
  let largestCount = 0;

  // Zisťujeme súvislé komponenty v kroku 2 px, následne spustíme presný 1 px BFS
  for (let y = 2; y < MASK_N - 2; y += 3) {
    const row = y * MASK_N;
    for (let x = 2; x < MASK_N - 2; x += 3) {
      const startIdx = row + x;
      if (seen[startIdx] || sdf[startIdx] < minClearance) continue;

      let head = 0;
      let tail = 0;
      seen[startIdx] = 1;
      queue[tail++] = startIdx;
      while (head < tail) {
        const idx = queue[head++];
        const px = idx % MASK_N;
        const py = (idx - px) / MASK_N;
        if (px <= 1 || px >= MASK_N - 2 || py <= 1 || py >= MASK_N - 2) continue;

        const n1 = idx - 1;
        if (!seen[n1] && sdf[n1] >= minClearance) { seen[n1] = 1; queue[tail++] = n1; }
        const n2 = idx + 1;
        if (!seen[n2] && sdf[n2] >= minClearance) { seen[n2] = 1; queue[tail++] = n2; }
        const n3 = idx - MASK_N;
        if (!seen[n3] && sdf[n3] >= minClearance) { seen[n3] = 1; queue[tail++] = n3; }
        const n4 = idx + MASK_N;
        if (!seen[n4] && sdf[n4] >= minClearance) { seen[n4] = 1; queue[tail++] = n4; }
      }

      if (tail > largestCount) {
        largestCount = tail;
        largestPixels = queue.slice(0, tail);
      }
    }
  }

  if (!largestPixels || largestCount === 0) {
    return snapInsideSlot(slot, rx, ry, useBoldForNav);
  }

  // V najväčšom súvislom komponente vyberieme bod najbližší k (tx, ty) s pohodlnou vôľou
  const prefClear = BALL_R_NORMAL + 1.2;
  let best = null;
  let bestDist = 1e9;
  for (let i = 0; i < largestCount; i += 2) {
    const idx = largestPixels[i];
    if (sdf[idx] < prefClear) continue;
    const px = idx % MASK_N;
    const py = (idx - px) / MASK_N;
    const lx = px / PX_PER_UNIT - WORLD_HALF;
    const ly = py / PX_PER_UNIT - WORLD_HALF;
    const dist = Math.hypot(lx - tx, ly - ty);
    if (dist < bestDist) {
      bestDist = dist;
      best = { lx, ly };
    }
  }

  if (best) return best;

  // Fallback na ľubovoľný bod najväčšieho komponentu najbližší k (tx, ty)
  let fallback = { lx: tx, ly: ty };
  let fbDist = 1e9;
  for (let i = 0; i < largestCount; i += 2) {
    const idx = largestPixels[i];
    const px = idx % MASK_N;
    const py = (idx - px) / MASK_N;
    const lx = px / PX_PER_UNIT - WORLD_HALF;
    const ly = py / PX_PER_UNIT - WORLD_HALF;
    const dist = Math.hypot(lx - tx, ly - ty);
    if (dist < fbDist) {
      fbDist = dist;
      fallback = { lx, ly };
    }
  }
  return fallback;
}

export function isPointReachable(reachableMask, lx, ly) {
  if (!reachableMask) return true;
  const { gx, gy } = worldToGrid(lx, ly);
  return reachableMask[gy * MASK_N + gx] === 1;
}

export function snapInsideSlot(slot, rx, ry, useBoldForNav, reachableMask = null, avoidPoints = []) {
  const { minX, maxX, minY, maxY } = slot.bbox;
  const cx = (minX + maxX) / 2;
  const halfW = Math.max(20, (maxX - minX) / 2);
  const tx = cx + rx * halfW;
  const ty = minY + ry * (maxY - minY);

  const sdf = useBoldForNav ? slot.sdfBold : slot.sdfReg;
  const minSpotClearance = useBoldForNav ? (BALL_R_PHYS_SQUEEZE + 1.2) : (BALL_R_NORMAL + 0.8);

  let best = null;
  let bestScore = 1e9;

  // Koliesko sa kotúľa po vnútornej hrane znaku vo vzdialenosti d ≈ BALL_R_NORMAL (4.6).
  // V hrubých monolineárnych ťahoch (d = 14–18) preto bod pritiahneme bližšie k hrane (d ≈ 6.8),
  // aby ležal priamo v jazdnej stope kolieska a neostal nedosiahnuteľný v strede ťahu.
  const idealTrackD = BALL_R_NORMAL + 2.2;

  for (let y = Math.floor(minY) + 3; y <= Math.ceil(maxY) - 3; y += 2) {
    for (let x = Math.floor(minX) + 3; x <= Math.ceil(maxX) - 3; x += 2) {
      if (reachableMask && !isPointReachable(reachableMask, x, y)) continue;
      const d = sampleSDFGrid(sdf, x, y);
      if (d < minSpotClearance) continue;

      let penalty = 0;
      for (let k = 0; k < avoidPoints.length; k += 1) {
        const distOther = Math.hypot(x - avoidPoints[k].lx, y - avoidPoints[k].ly);
        if (distOther < 28) penalty += (28 - distOther) * 6;
      }

      const wallTrackPenalty = d > idealTrackD ? (d - idealTrackD) * 2.8 : 0;
      const score = Math.hypot(x - tx, y - ty) + penalty + wallTrackPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = { lx: x, ly: y };
      }
    }
  }

  if (best) return best;

  // Bezpečný fallback v dosiahnuteľnej maske bez ohľadu na okrajovú vôľu
  let fallback = { lx: tx, ly: ty };
  let fbScore = 1e9;
  for (let y = Math.floor(minY) + 2; y <= Math.ceil(maxY) - 2; y += 3) {
    for (let x = Math.floor(minX) + 2; x <= Math.ceil(maxX) - 2; x += 3) {
      if (reachableMask && !isPointReachable(reachableMask, x, y)) continue;
      const d = sampleSDFGrid(sdf, x, y);
      if (d < (useBoldForNav ? 0.6 : BALL_R_NORMAL + 0.35)) continue;
      const score = Math.hypot(x - tx, y - ty);
      if (score < fbScore) {
        fbScore = score;
        fallback = { lx: x, ly: y };
      }
    }
  }
  return fallback;
}

export function findVariableBonusOrbs(slot, avoidPoints, lvl) {
  if (!lvl.abilities.extended && !lvl.abilities.italic && !lvl.abilities.bold) return [];

  const mode = (lvl.abilities.extended && slot.wdthSupported)
    ? 'extended'
    : ((lvl.abilities.italic && slot.italicSupported) ? 'italic' : 'bold');

  const targetSDF = mode === 'extended' ? slot.sdfExt : (mode === 'italic' ? slot.sdfItalReg : slot.sdfBold);
  const targetBBox = mode === 'extended' ? slot.bboxExt : (mode === 'italic' ? slot.bboxItal : slot.bboxBold);
  const minOutsideReg = mode === 'extended' ? -12.0 : (mode === 'italic' ? -8.5 : -4.5);

  const candidates = [];
  for (let y = Math.floor(targetBBox.minY) + 10; y <= Math.ceil(targetBBox.maxY) - 10; y += 4) {
    for (let x = Math.floor(targetBBox.minX) + 6; x <= Math.ceil(targetBBox.maxX) - 6; x += 4) {
      const dReg = sampleSDFGrid(slot.sdfReg, x, y);
      if (dReg > minOutsideReg) continue;
      if (mode === 'extended' || mode === 'italic') {
        const dBold = sampleSDFGrid(slot.sdfBold, x, y);
        if (dBold > -4.0) continue;
      }
      const dTarget = sampleSDFGrid(targetSDF, x, y);
      const minClearance = mode === 'bold' ? BALL_R_PHYS_SQUEEZE + 1.5 : BALL_R_NORMAL + 0.8;
      if (dTarget >= minClearance) {
        const tooClose = avoidPoints.some((p) => Math.hypot(p.lx - x, p.ly - y) < 46);
        if (!tooClose) {
          candidates.push({ lx: x, ly: y, score: -dReg * 1.4 + dTarget });
        }
      }
    }
  }

  if (candidates.length === 0) return [];
  candidates.sort((a, b) => b.score - a.score);
  const picked = [candidates[0]];
  for (let i = 1; i < candidates.length && picked.length < 2; i += 1) {
    if (Math.hypot(candidates[i].lx - picked[0].lx, candidates[i].ly - picked[0].ly) > 90) {
      picked.push(candidates[i]);
    }
  }
  return picked.map((p, i) => ({
    id: `och-${i}`,
    slotIdx: 0,
    lx: p.lx,
    ly: p.ly,
    requires: mode,
    taken: false
  }));
}
