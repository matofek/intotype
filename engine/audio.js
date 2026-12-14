/**
 * Jemný Web Audio syntetizátor pre hmatateľnú zvukovú odozvu.
 * Nahrádza chýbajúce vibrácie na iOS Safari a dodáva presný mechanický „klik“ aj na notebooku.
 */

let audioCtx = null;
let muted = false;

function ensureCtx() {
  if (muted) return null;
  if (!audioCtx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      try {
        audioCtx = new AC();
      } catch {
        audioCtx = null;
      }
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq, duration, type = 'sine', gainPeak = 0.06, delay = 0) {
  const ctx = ensureCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export const sound = {
  isMuted() {
    return muted;
  },
  toggleMute() {
    muted = !muted;
    if (!muted) tone(520, 0.05, 'triangle', 0.04);
    return muted;
  },
  tick() {
    // Jemný mechanický klik pre krok kerningu / prekladu / prepnutie rezu
    tone(640, 0.032, 'triangle', 0.045);
  },
  collectTarget() {
    // Čistý dvojtón pri objavení anatomického uzla
    tone(523.25, 0.09, 'sine', 0.055, 0);
    tone(659.25, 0.12, 'sine', 0.055, 0.055);
  },
  collectBonus() {
    // Trojtón pre okrový bonus alebo správny kvíz
    tone(587.33, 0.08, 'sine', 0.055, 0);
    tone(783.99, 0.09, 'sine', 0.055, 0.055);
    tone(987.77, 0.14, 'sine', 0.05, 0.11);
  },
  wrongNode() {
    // Mäkké tupé klepnutie pri zlom anatomickom uzle alebo chybe v diagnostike
    tone(195, 0.11, 'triangle', 0.055);
  },
  unlockDiag() {
    tone(440, 0.08, 'sine', 0.045, 0);
    tone(659.25, 0.15, 'sine', 0.05, 0.07);
  },
  winRound() {
    tone(523.25, 0.10, 'sine', 0.06, 0);
    tone(659.25, 0.10, 'sine', 0.06, 0.07);
    tone(783.99, 0.12, 'sine', 0.06, 0.14);
    tone(1046.5, 0.22, 'sine', 0.055, 0.22);
  }
};
