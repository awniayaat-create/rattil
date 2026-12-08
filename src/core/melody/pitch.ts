/**
 * YIN fundamental-frequency estimator (de Cheveigné & Kawahara, 2002).
 * Pure TypeScript so it can run on-device on PCM frames.
 */
export function yin(frame: Float32Array | number[], sampleRate: number, opts: { threshold?: number; minHz?: number; maxHz?: number } = {}): number | null {
  const { threshold = 0.12, minHz = 70, maxHz = 700 } = opts;
  const n = frame.length;
  const maxTau = Math.min(Math.floor(sampleRate / minHz), Math.floor(n / 2));
  const minTau = Math.max(2, Math.floor(sampleRate / maxHz));
  if (maxTau <= minTau) return null;

  const d = new Float64Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i + tau < n; i++) {
      const diff = frame[i]! - frame[i + tau]!;
      sum += diff * diff;
    }
    d[tau] = sum;
  }
  // cumulative mean normalised difference
  const cmnd = new Float64Array(maxTau + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    running += d[tau]!;
    cmnd[tau] = running === 0 ? 1 : (d[tau]! * tau) / running;
  }
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (cmnd[t]! < threshold) {
      while (t + 1 <= maxTau && cmnd[t + 1]! < cmnd[t]!) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;
  // parabolic interpolation
  const x0 = tau > 1 ? cmnd[tau - 1]! : cmnd[tau]!;
  const x2 = tau < maxTau ? cmnd[tau + 1]! : cmnd[tau]!;
  const denom = 2 * (2 * cmnd[tau]! - x2 - x0);
  const better = denom !== 0 ? tau + (x2 - x0) / denom : tau;
  return sampleRate / better;
}

/** Pitch track over a signal: one value (Hz or null) per hop. */
export function pitchTrack(signal: Float32Array, sampleRate: number, frameSize = 2048, hop = 512): (number | null)[] {
  const out: (number | null)[] = [];
  for (let i = 0; i + frameSize <= signal.length; i += hop) out.push(yin(signal.subarray(i, i + frameSize), sampleRate));
  return out;
}
