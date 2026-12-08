import { letters, type TajweedMark, type TajweedRule } from './rules';

export interface WordTiming {
  /** Index into expected words. */
  index: number;
  start: number; // seconds
  end: number;
}

export interface TajweedHint {
  wordIndex: number;
  rule: TajweedRule;
  issue: 'too-short' | 'ok';
  /** Measured / expected duration. */
  ratio: number;
}

function median(xs: number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

const LENGTH_RULES = new Set<TajweedRule>(['madd-lazim', 'madd-muttasil', 'madd-munfasil', 'madd', 'ghunna']);

/**
 * Compare how long each rule-bearing word was held with what the rule asks
 * for, normalised to the reciter's own tempo (seconds per letter measured on
 * words without length rules). Flags only clear shortfalls (< threshold).
 */
export function checkTiming(words: readonly string[], timings: readonly WordTiming[], marks: readonly TajweedMark[], threshold = 0.8): TajweedHint[] {
  const byIndex = new Map(timings.map((t) => [t.index, t]));
  const lengthRuleWords = new Set(marks.filter((m) => LENGTH_RULES.has(m.rule)).map((m) => m.wordIndex));
  const perLetter: number[] = [];
  for (const t of timings) {
    if (lengthRuleWords.has(t.index)) continue;
    const n = letters(words[t.index] ?? '').length;
    if (n > 0 && t.end > t.start) perLetter.push((t.end - t.start) / n);
  }
  const unit = median(perLetter); // seconds per letter ≈ one haraka at this tempo
  if (!unit) return [];

  const hints: TajweedHint[] = [];
  for (const m of marks) {
    if (!LENGTH_RULES.has(m.rule)) continue;
    const t = byIndex.get(m.wordIndex);
    if (!t || t.end <= t.start) continue;
    const n = letters(words[m.wordIndex] ?? '').length;
    const expected = (n + Math.max(0, m.counts - 1)) * unit;
    const ratio = (t.end - t.start) / expected;
    hints.push({ wordIndex: m.wordIndex, rule: m.rule, ratio: Math.round(ratio * 100) / 100, issue: ratio < threshold ? 'too-short' : 'ok' });
  }
  return hints;
}
