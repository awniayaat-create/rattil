/**
 * SM-2 spaced repetition (SuperMemo 2), used for both ayah memorisation and
 * vocabulary cards. Dates are ISO day strings (YYYY-MM-DD) in the user's local
 * calendar; the caller owns time-zone handling.
 */
export interface ReviewCard {
  id: string;
  ease: number; // >= 1.3
  intervalDays: number;
  reps: number;
  lapses: number;
  due: string; // YYYY-MM-DD
}

/** 0 = blackout … 5 = perfect. */
export type Quality = 0 | 1 | 2 | 3 | 4 | 5;

export function newCard(id: string, today: string): ReviewCard {
  return { id, ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, due: today };
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function review(card: ReviewCard, q: Quality, today: string): ReviewCard {
  const ease = Math.max(1.3, card.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  if (q < 3) {
    return { ...card, ease, reps: 0, lapses: card.lapses + 1, intervalDays: 1, due: addDays(today, 1) };
  }
  const reps = card.reps + 1;
  const intervalDays = reps === 1 ? 1 : reps === 2 ? 6 : Math.round(card.intervalDays * ease);
  return { ...card, ease, reps, intervalDays, due: addDays(today, intervalDays) };
}

export function isDue(card: ReviewCard, today: string): boolean {
  return card.due <= today;
}

/** Map a 0..100 recitation score onto SM-2 quality. */
export function qualityFromScore(score: number): Quality {
  if (score >= 97) return 5;
  if (score >= 90) return 4;
  if (score >= 75) return 3;
  if (score >= 50) return 2;
  if (score >= 25) return 1;
  return 0;
}
