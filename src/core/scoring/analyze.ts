import { melodySimilarity, type F0 } from '../melody';
import { checkTiming, findTajweed, type WordTiming } from '../tajweed';
import { splitDisplayWords } from '../text';
import { isMeaningfulToken } from './align';
import { scoreRecitation } from './score';
import type { RecitationResult } from './types';

export interface TimedWord {
  word: string;
  start: number;
  end: number;
}

export interface AnalysisInput {
  expectedText: string;
  transcript: string;
  /** Word-level timestamps from the recogniser; when present they replace `transcript`. */
  words?: readonly TimedWord[];
  pitch?: { user: F0; reference?: F0 };
  userDurationSec?: number;
  referenceDurationSec?: number;
}

/**
 * Full analysis: word accuracy (always), tajweed length checks (with word
 * timings) and melody similarity (with pitch tracks).
 */
export function analyzeRecitation(input: AnalysisInput): RecitationResult {
  const timed = input.words?.filter((w) => isMeaningfulToken(w.word));
  const transcript = timed?.length ? timed.map((w) => w.word.trim()).join(' ') : input.transcript;
  const result = scoreRecitation({ ...input, transcript });

  if (timed?.length) {
    const timings: WordTiming[] = [];
    for (const f of result.words) {
      // Only single-word matches give a trustworthy duration for that word.
      if (f.index < 0 || f.heardIndex === undefined || f.heardCount !== 1) continue;
      if (f.status !== 'correct' && f.status !== 'close') continue;
      const w = timed[f.heardIndex];
      if (w) timings.push({ index: f.index, start: w.start, end: w.end });
    }
    const expected = splitDisplayWords(input.expectedText);
    const hints = checkTiming(expected, timings, findTajweed(input.expectedText));
    if (hints.length) result.tajweed = hints;
  }

  if (input.pitch?.reference) {
    const m = melodySimilarity(input.pitch.user, input.pitch.reference);
    if (m !== null) result.melody = m;
  }
  return result;
}
