/**
 * Melody similarity between the user and the reference reciter.
 *
 * Both pitch tracks are converted to semitones relative to their own median,
 * so a man and a child reciting the same tune in different keys still match.
 * The contours are compared with Dynamic Time Warping (so tempo differences
 * don't count as melody errors), and the mean aligned distance becomes a
 * 0–100 score.
 */
export type F0 = readonly (number | null)[];

export function toRelativeSemitones(f0: F0): number[] {
  const voiced = f0.filter((x): x is number => x !== null && x > 0);
  if (!voiced.length) return [];
  const sorted = voiced.slice().sort((a, b) => a - b);
  const med = sorted[sorted.length >> 1]!;
  return voiced.map((hz) => 12 * Math.log2(hz / med));
}

/** Median filter + decimation to keep DTW cheap on long ayahs. */
export function smoothAndDownsample(xs: readonly number[], target = 150, win = 5): number[] {
  const half = win >> 1;
  const sm = xs.map((_, i) => {
    const w = xs.slice(Math.max(0, i - half), i + half + 1).slice().sort((a, b) => a - b);
    return w[w.length >> 1]!;
  });
  if (sm.length <= target) return sm;
  const step = sm.length / target;
  return Array.from({ length: target }, (_, i) => sm[Math.floor(i * step)]!);
}

/** DTW with a Sakoe–Chiba band; returns mean per-step absolute distance. */
export function dtwDistance(a: readonly number[], b: readonly number[], bandRatio = 0.25): number {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return Infinity;
  const band = Math.max(Math.abs(n - m), Math.ceil(Math.max(n, m) * bandRatio));
  let prev = new Float64Array(m + 1).fill(Infinity);
  let prevLen = new Float64Array(m + 1);
  prev[0] = 0;
  for (let i = 1; i <= n; i++) {
    const cur = new Float64Array(m + 1).fill(Infinity);
    const curLen = new Float64Array(m + 1);
    const center = Math.round((i * m) / n);
    for (let j = Math.max(1, center - band); j <= Math.min(m, center + band); j++) {
      const cost = Math.abs(a[i - 1]! - b[j - 1]!);
      let best = prev[j - 1]!;
      let len = prevLen[j - 1]!;
      if (prev[j]! < best) {
        best = prev[j]!;
        len = prevLen[j]!;
      }
      if (cur[j - 1]! < best) {
        best = cur[j - 1]!;
        len = curLen[j - 1]!;
      }
      cur[j] = best + cost;
      curLen[j] = len + 1;
    }
    prev = cur;
    prevLen = curLen;
  }
  return prev[m]! / Math.max(1, prevLen[m]!);
}

/** 0–100. A mean deviation of 0 semitones → 100; ≥ `maxSemitones` → 0. */
export function melodySimilarity(user: F0, reference: F0, maxSemitones = 4): number | null {
  const a = smoothAndDownsample(toRelativeSemitones(user));
  const b = smoothAndDownsample(toRelativeSemitones(reference));
  if (a.length < 10 || b.length < 10) return null;
  const d = dtwDistance(a, b);
  return Math.max(0, Math.min(100, Math.round(100 * (1 - d / maxSemitones))));
}
