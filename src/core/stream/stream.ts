/**
 * Building blocks for streaming (on-device) recognition. Pure and testable;
 * the native capture and Whisper calls live in src/services/speech.
 */

/** Growable mono float32 PCM buffer. */
export class PcmBuffer {
  private chunks: Float32Array[] = [];
  private length = 0;

  constructor(readonly sampleRate: number) {}

  append(chunk: Float32Array): void {
    if (!chunk.length) return;
    this.chunks.push(chunk);
    this.length += chunk.length;
  }

  get durationSec(): number {
    return this.length / this.sampleRate;
  }

  /** All samples, or only the last `maxSec` seconds. */
  toArray(maxSec?: number): Float32Array {
    const want = maxSec === undefined ? this.length : Math.min(this.length, Math.floor(maxSec * this.sampleRate));
    const out = new Float32Array(want);
    let pos = want;
    for (let i = this.chunks.length - 1; i >= 0 && pos > 0; i--) {
      const c = this.chunks[i]!;
      const take = Math.min(c.length, pos);
      out.set(c.subarray(c.length - take), pos - take);
      pos -= take;
    }
    return out;
  }

  clear(): void {
    this.chunks = [];
    this.length = 0;
  }
}

/** RMS level of a frame in dBFS (−160 for silence), for the VAD. */
export function frameDb(frame: Float32Array): number {
  if (!frame.length) return -160;
  let sum = 0;
  for (let i = 0; i < frame.length; i++) sum += frame[i]! * frame[i]!;
  const rms = Math.sqrt(sum / frame.length);
  return rms > 0 ? Math.max(-160, 20 * Math.log10(rms)) : -160;
}

export function int16ToFloat32(data: ArrayBuffer): Float32Array {
  const src = new Int16Array(data);
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = src[i]! / 32768;
  return out;
}

/**
 * Stabilises successive partial hypotheses: words that two consecutive
 * hypotheses agree on are committed and never flicker back.
 */
export class TranscriptStabilizer {
  private committed: string[] = [];
  private previous: string[] = [];

  push(hypothesis: string): { committed: string; tentative: string } {
    const words = hypothesis.trim() ? hypothesis.trim().split(/\s+/) : [];
    let k = 0;
    while (k < words.length && k < this.previous.length && words[k] === this.previous[k]) k++;
    if (k > this.committed.length) this.committed = words.slice(0, k);
    this.previous = words;
    return { committed: this.committed.join(' '), tentative: words.slice(this.committed.length).join(' ') };
  }

  get text(): string {
    return [...this.committed, ...this.previous.slice(this.committed.length)].join(' ');
  }

  reset(): void {
    this.committed = [];
    this.previous = [];
  }
}

/** Single-flight throttle for partial decoding. */
export function shouldDecode(nowMs: number, lastStartMs: number | null, inFlight: boolean, minIntervalMs = 1500): boolean {
  return !inFlight && (lastStartMs === null || nowMs - lastStartMs >= minIntervalMs);
}

/**
 * whisper.cpp segments (t0/t1 in 10 ms units) → word timings in seconds.
 * Multi-word segments are split proportionally to word length.
 */
export function segmentsToWords(segments: readonly { text: string; t0: number; t1: number }[]): { word: string; start: number; end: number }[] {
  const out: { word: string; start: number; end: number }[] = [];
  for (const s of segments) {
    const words = s.text.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const start = s.t0 / 100;
    const end = Math.max(start, s.t1 / 100);
    const total = words.reduce((a, w) => a + w.length, 0) || 1;
    let cursor = start;
    for (const w of words) {
      const d = ((end - start) * w.length) / total;
      out.push({ word: w, start: round2(cursor), end: round2(cursor + d) });
      cursor += d;
    }
  }
  return out;
}

const round2 = (x: number) => Math.round(x * 100) / 100;
