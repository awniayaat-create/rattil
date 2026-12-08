import { splitDisplayWords, tokenize } from '../text';
import { alignWords } from './align';
import type { Grade, Pace, RecitationResult, WordFeedback, WordStatus } from './types';

export interface ScoreInput {
  /** Uthmani text of the ayah (or ayahs, space-joined) the user meant to recite. */
  expectedText: string;
  /** Raw recogniser transcript. */
  transcript: string;
  /** Optional timing used for pace feedback. */
  userDurationSec?: number;
  referenceDurationSec?: number;
}

const WEIGHT: Record<'correct' | 'close', number> = { correct: 1, close: 0.5 };
const EXTRA_PENALTY = 0.05;
const MAX_EXTRA_PENALTY = 0.2;

export function gradeFor(score: number): Grade {
  if (score >= 95) return 'excellent';
  if (score >= 80) return 'good';
  if (score >= 60) return 'fair';
  return 'retry';
}

export function paceFor(userSec: number, refSec: number): Pace {
  if (!(userSec > 0 && refSec > 0)) return 'balanced';
  const ratio = userSec / refSec;
  if (ratio < 0.75) return 'fast';
  if (ratio > 1.5) return 'slow';
  return 'balanced';
}

function countStatuses(words: readonly WordFeedback[]): Record<WordStatus, number> {
  const c: Record<WordStatus, number> = { correct: 0, close: 0, wrong: 0, missed: 0, extra: 0 };
  for (const w of words) c[w.status]++;
  return c;
}

export function scoreRecitation(input: ScoreInput): RecitationResult {
  const expected = splitDisplayWords(input.expectedText);
  const heard = input.transcript.trim() ? input.transcript.trim().split(/\s+/) : [];
  const words = alignWords(expected, heard);
  const counts = countStatuses(words);

  const n = expected.length || 1;
  const earned = counts.correct * WEIGHT.correct + counts.close * WEIGHT.close;
  const penalty = Math.min(MAX_EXTRA_PENALTY, counts.extra * EXTRA_PENALTY);
  const score = Math.max(0, Math.min(100, Math.round((earned / n - penalty) * 100)));

  let lastReached = -1;
  for (const w of words) if (w.index >= 0 && w.status !== 'missed') lastReached = Math.max(lastReached, w.index);
  const completion = expected.length ? (lastReached + 1) / expected.length : 0;

  const result: RecitationResult = { words, counts, score, completion, grade: gradeFor(score) };
  if (input.userDurationSec && input.referenceDurationSec) {
    result.pace = paceFor(input.userDurationSec, input.referenceDurationSec);
  }
  return result;
}

/**
 * Live "follow along" — given a growing partial transcript, returns the index
 * of the furthest expected word the reciter has reached, so the mushaf view can
 * highlight word-by-word while the user is still reciting.
 */
export function followProgress(expectedText: string, partialTranscript: string): number {
  const expected = splitDisplayWords(expectedText);
  const heard = partialTranscript.trim() ? partialTranscript.trim().split(/\s+/) : [];
  if (!heard.length) return -1;
  let last = -1;
  for (const w of alignWords(expected, heard)) {
    if (w.index >= 0 && (w.status === 'correct' || w.status === 'close')) last = Math.max(last, w.index);
  }
  return last;
}

export interface Candidate {
  key: string;
  text: string;
}

/**
 * Identify which ayah the user recited among candidates (used by "Next Ayah"
 * mode and free recitation). Returns candidates ranked by match score.
 */
export function rankCandidates(transcript: string, candidates: readonly Candidate[]): { key: string; score: number }[] {
  if (!tokenize(transcript).length) return candidates.map((c) => ({ key: c.key, score: 0 }));
  return candidates
    .map((c) => ({ key: c.key, score: scoreRecitation({ expectedText: c.text, transcript }).score }))
    .sort((a, b) => b.score - a.score);
}
