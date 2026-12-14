/**
 * Jednotná vstupná vrstva:
 * - Senzor náklonu (LABYRINT 360° a VOLANT) + kalibrácia + iOS permission
 * - Multi-touch Pinch-to-Kern / Pinch-to-Lead na plátne
 * - Android haptika (navigator.vibrate) + Screen Wake Lock API
 */

let wakeLockSentinel = null;

export function haptic(pattern, enabled = true) {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Tichý fallback
    }
  }
}

export async function requestWakeLock() {
  if (!('wakeLock' in navigator) || wakeLockSentinel) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
  } catch {
    wakeLockSentinel = null;
  }
}

export function releaseWakeLock() {
  if (wakeLockSentinel) {
    wakeLockSentinel.release().catch(() => {});
    wakeLockSentinel = null;
  }
}

function getScreenAngle() {
  if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  if (typeof window.orientation === 'number') {
    return window.orientation;
  }
  return 0;
}

export function mapOrientationToScreen(beta, gamma) {
  const a = ((getScreenAngle() % 360) + 360) % 360;
  if (a === 90) return { x: beta, y: -gamma };
  if (a === 270) return { x: -beta, y: gamma };
  if (a === 180) return { x: -gamma, y: -beta };
  return { x: gamma, y: beta };
}

export function bindCanvasPinchGestures(canvas, onStep) {
  if (!canvas) return () => {};
  const pointers = new Map();
  let lastDist = null;
  let accum = 0;

  const onDown = (e) => {
    if (e.pointerType !== 'touch') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      lastDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      accum = 0;
    }
  };

  const onMove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastDist !== null) {
        accum += dist - lastDist;
        const STEP_PX = 18;
        while (accum <= -STEP_PX) {
          accum += STEP_PX;
          onStep(-20);
        }
        while (accum >= STEP_PX) {
          accum -= STEP_PX;
          onStep(20);
        }
      }
      lastDist = dist;
    }
  };

  const onEnd = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) {
      lastDist = null;
      accum = 0;
    }
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onEnd);
  canvas.addEventListener('pointercancel', onEnd);
  canvas.addEventListener('pointerleave', onEnd);

  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onEnd);
    canvas.removeEventListener('pointercancel', onEnd);
    canvas.removeEventListener('pointerleave', onEnd);
    pointers.clear();
  };
}
