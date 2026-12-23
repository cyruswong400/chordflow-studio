/**
 * Tactile Linear-Motor Haptics Engine (Android / Vivo / Capacitor WebView friendly)
 * Uses short, crisp vibration envelopes modeled after hardware linear actuators.
 */

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean) {
  hapticsEnabled = enabled;
}

export function getHapticsEnabled(): boolean {
  return hapticsEnabled;
}

function pulse(pattern: number | number[]) {
  if (!hapticsEnabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Gracefully ignore on browsers that block vibration before interaction
  }
}

/** Crisp tactile tick when pressing a piano key */
export function hapticKeyTap() {
  pulse(7);
}

/** Subtle directional snap when swiping cards / stepping chords */
export function hapticSwipe() {
  pulse(6);
}

/** Metronome beat pulse (strong downbeat vs gentle subdivision) */
export function hapticBeat(accent: 0 | 1 | 2 | 3) {
  if (accent === 0) return;
  pulse(accent === 3 ? 16 : accent === 2 ? 10 : 6);
}

/** Refined harmonic double-tap when completing a chord cleanly */
export function hapticChordSuccess() {
  pulse([9, 28, 16]);
}

/** Soft muted double-thud when striking a wrong note */
export function hapticWrongNote() {
  pulse([22, 18, 22]);
}
