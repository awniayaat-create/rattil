import { rangeRefs, toKey, type AyahKey, type AyahRef } from '../quran';
import { shuffle, type Rng } from './random';

export interface NextAyahItem {
  /** Ayah played/shown to the user. */
  prompt: AyahKey;
  /** Ayah the user must recite from memory. */
  answer: AyahKey;
}

/**
 * "Next Ayah" drill: the app recites/shows an ayah and the user continues with
 * the one that follows. Pairs never leave the selected range.
 */
export function buildNextAyahQuiz(from: AyahRef, to: AyahRef, count: number, rng: Rng): NextAyahItem[] {
  const refs = rangeRefs(from, to);
  const pairs: NextAyahItem[] = [];
  for (let i = 0; i + 1 < refs.length; i++) pairs.push({ prompt: toKey(refs[i]!), answer: toKey(refs[i + 1]!) });
  return shuffle(pairs, rng).slice(0, Math.max(0, count));
}

export type MaskLevel = 0 | 1 | 2 | 3;

/**
 * Progressive hiding for memorisation:
 *  0 – show everything
 *  1 – hide every other word
 *  2 – show only the first word (a cue)
 *  3 – hide everything
 * Returns a boolean per word: true = visible.
 */
export function visibilityMask(wordCount: number, level: MaskLevel): boolean[] {
  return Array.from({ length: wordCount }, (_, i) => {
    switch (level) {
      case 0:
        return true;
      case 1:
        return i % 2 === 0;
      case 2:
        return i === 0;
      default:
        return false;
    }
  });
}
