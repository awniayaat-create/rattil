/**
 * Energy-based voice-activity detector driven by recorder metering (dBFS).
 *
 * Learns the room's noise floor during the first frames, then treats frames
 * louder than floor + margin as speech. Signals `stop` once the reciter has
 * spoken for a minimum time and then been silent for `silenceMs`. Recitation
 * has natural pauses (waqf), so the silence window is deliberately generous.
 */
export interface VadOptions {
  /** dB above the noise floor that counts as voice. */
  marginDb?: number;
  /** Trailing silence that ends the recitation. */
  silenceMs?: number;
  /** Minimum voiced time before auto-stop can trigger. */
  minSpeechMs?: number;
  /** Frames used to calibrate the noise floor. */
  calibrationFrames?: number;
  /** Absolute floor below which nothing is voice, whatever the calibration. */
  absoluteFloorDb?: number;
}

export interface VadState {
  floorDb: number | null;
  calibration: number[];
  speechMs: number;
  silenceMs: number;
  lastAt: number | null;
  speaking: boolean;
}

export type VadDecision = 'calibrating' | 'waiting' | 'speech' | 'pause' | 'stop';

const DEFAULTS: Required<VadOptions> = {
  marginDb: 12,
  silenceMs: 2200,
  minSpeechMs: 700,
  calibrationFrames: 4,
  absoluteFloorDb: -55,
};

export function createVad(): VadState {
  return { floorDb: null, calibration: [], speechMs: 0, silenceMs: 0, lastAt: null, speaking: false };
}

function median(xs: number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Feed one metering sample. Pure: returns the next state and a decision. */
export function stepVad(state: VadState, levelDb: number, atMs: number, opts: VadOptions = {}): { state: VadState; decision: VadDecision } {
  const o = { ...DEFAULTS, ...opts };
  const level = Number.isFinite(levelDb) ? levelDb : -160;
  const dt = state.lastAt === null ? 0 : Math.max(0, Math.min(1000, atMs - state.lastAt));
  const s: VadState = { ...state, lastAt: atMs, calibration: state.calibration };

  if (s.floorDb === null) {
    const calibration = [...state.calibration, level];
    if (calibration.length < o.calibrationFrames) return { state: { ...s, calibration }, decision: 'calibrating' };
    // Cap the floor so a user who starts reciting immediately doesn't calibrate on their own voice.
    return { state: { ...s, calibration, floorDb: Math.min(median(calibration), -35) }, decision: 'waiting' };
  }

  const threshold = Math.max(s.floorDb + o.marginDb, o.absoluteFloorDb);
  const voiced = level >= threshold;
  if (voiced) {
    s.speechMs += dt;
    s.silenceMs = 0;
    s.speaking = true;
    return { state: s, decision: 'speech' };
  }
  // Slowly adapt the floor downwards/upwards to quiet background changes.
  s.floorDb = s.floorDb * 0.95 + Math.min(level, s.floorDb + 6) * 0.05;
  if (!s.speaking) return { state: s, decision: 'waiting' };
  s.silenceMs += dt;
  if (s.speechMs >= o.minSpeechMs && s.silenceMs >= o.silenceMs) return { state: s, decision: 'stop' };
  return { state: s, decision: 'pause' };
}
