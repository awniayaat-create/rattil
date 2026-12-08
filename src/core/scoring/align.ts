import { normalizeArabic, similarity } from '../text';
import type { WordFeedback } from './types';

export const CLOSE_THRESHOLD = 0.75;
/** Merges must be near-exact concatenations, otherwise they would swallow missed words. */
export const MERGE_THRESHOLD = 0.9;

const COST = {
  gap: 1,
  close: 0.4,
  wrong: 1,
  mergePenalty: 0.15,
} as const;

type MatchKind = 'correct' | 'close' | 'wrong';

/** Tokens with no Arabic letters (punctuation, digits) are ignored by the aligner. */
export function isMeaningfulToken(word: string): boolean {
  return skeleton(word).length > 0;
}

function skeleton(word: string): string {
  return normalizeArabic(word, { dropAlef: true }).replace(/\s/g, '');
}

function judge(expected: string, heard: string): { kind: MatchKind; cost: number } {
  if (expected === heard) return { kind: 'correct', cost: 0 };
  const sim = similarity(expected, heard);
  if (sim >= CLOSE_THRESHOLD) return { kind: 'close', cost: COST.close * (1 - sim) / (1 - CLOSE_THRESHOLD) };
  return { kind: 'wrong', cost: COST.wrong };
}

type Step =
  | { op: 'match'; di: 1 | 2; dj: 1 | 2; kind: MatchKind }
  | { op: 'del' } // expected word missed
  | { op: 'ins' }; // extra recognised word

/**
 * Word-level global alignment (Needleman–Wunsch) between the expected ayah
 * words and the recogniser output. Besides 1:1 substitutions it allows 1:2 and
 * 2:1 merges, because Uthmani and imlāʾī orthography disagree on word
 * boundaries (e.g. يَٰٓأَيُّهَا vs "يا أيها").
 */
export function alignWords(expectedDisplay: readonly string[], heardRaw: readonly string[]): WordFeedback[] {
  const E = expectedDisplay.map(skeleton);
  const H = heardRaw.map(skeleton).filter((h) => h.length > 0);
  const heardShown = heardRaw.filter((h) => skeleton(h).length > 0);
  const n = E.length;
  const m = H.length;

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(Infinity));
  const back: (Step | null)[][] = Array.from({ length: n + 1 }, () => new Array<Step | null>(m + 1).fill(null));
  dp[0]![0] = 0;

  const relax = (i: number, j: number, cost: number, step: Step) => {
    if (cost < dp[i]![j]!) {
      dp[i]![j] = cost;
      back[i]![j] = step;
    }
  };

  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      const base = dp[i]![j]!;
      if (base === Infinity) continue;
      if (i < n) relax(i + 1, j, base + COST.gap, { op: 'del' });
      if (j < m) relax(i, j + 1, base + COST.gap, { op: 'ins' });
      if (i < n && j < m) {
        const r = judge(E[i]!, H[j]!);
        relax(i + 1, j + 1, base + r.cost, { op: 'match', di: 1, dj: 1, kind: r.kind });
      }
      if (i < n && j + 1 < m) {
        const r = judge(E[i]!, H[j]! + H[j + 1]!);
        if (similarity(E[i]!, H[j]! + H[j + 1]!) >= MERGE_THRESHOLD) relax(i + 1, j + 2, base + r.cost + COST.mergePenalty, { op: 'match', di: 1, dj: 2, kind: r.kind });
      }
      if (i + 1 < n && j < m) {
        const r = judge(E[i]! + E[i + 1]!, H[j]!);
        if (similarity(E[i]! + E[i + 1]!, H[j]!) >= MERGE_THRESHOLD) relax(i + 2, j + 1, base + r.cost + COST.mergePenalty, { op: 'match', di: 2, dj: 1, kind: r.kind });
      }
    }
  }

  // Trace back.
  const out: WordFeedback[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const step = back[i]![j];
    if (!step) break;
    if (step.op === 'del') {
      i -= 1;
      out.push({ status: 'missed', index: i, expected: expectedDisplay[i]! });
    } else if (step.op === 'ins') {
      j -= 1;
      out.push({ status: 'extra', index: -1, expected: '', heard: heardShown[j], heardIndex: j, heardCount: 1 });
    } else {
      const heard = heardShown.slice(j - step.dj, j).join(' ');
      // Emit consumed expected words last-to-first; the list is reversed below.
      for (let idx = i - 1; idx >= i - step.di; idx--) {
        out.push({ status: step.kind, index: idx, expected: expectedDisplay[idx]!, heard, heardIndex: j - step.dj, heardCount: step.dj });
      }
      i -= step.di;
      j -= step.dj;
    }
  }
  return out.reverse();
}
