import { addDays } from '../memorization/srs';
import type { Grade } from '../scoring';

export type PracticeMode = 'recite' | 'next-ayah' | 'together' | 'vocab';

export interface AttemptRecord {
  id: string;
  ayahKey: string;
  mode: PracticeMode;
  score: number;
  grade: Grade;
  /** Local calendar day, YYYY-MM-DD. */
  day: string;
  at: number; // epoch ms
}

/** Consecutive active days ending today (or yesterday, so a streak survives until the day ends). */
export function computeStreak(activeDays: Iterable<string>, today: string): number {
  const set = new Set(activeDays);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function xpFor(score: number, mode: PracticeMode): number {
  const base = Math.round(score / 10);
  const bonus = mode === 'next-ayah' ? 3 : mode === 'together' ? 2 : 0;
  return score >= 60 ? base + bonus : Math.max(1, Math.round(base / 2));
}

export const LEAGUES = [
  { id: 'bronze', minWeeklyXp: 0 },
  { id: 'silver', minWeeklyXp: 150 },
  { id: 'gold', minWeeklyXp: 400 },
  { id: 'emerald', minWeeklyXp: 800 },
  { id: 'diamond', minWeeklyXp: 1500 },
] as const;
export type LeagueId = (typeof LEAGUES)[number]['id'];

export function leagueFor(weeklyXp: number): LeagueId {
  let id: LeagueId = 'bronze';
  for (const l of LEAGUES) if (weeklyXp >= l.minWeeklyXp) id = l.id;
  return id;
}

export interface ProgressSummary {
  attempts: number;
  averageScore: number;
  bestByAyah: Record<string, number>;
  masteredAyahs: number;
  streak: number;
  weeklyXp: number;
  league: LeagueId;
  todayAttempts: number;
}

export const MASTERY_SCORE = 90;

export function summarize(records: readonly AttemptRecord[], today: string): ProgressSummary {
  const bestByAyah: Record<string, number> = {};
  let total = 0;
  let weeklyXp = 0;
  let todayAttempts = 0;
  const weekStart = addDays(today, -6);
  for (const r of records) {
    total += r.score;
    bestByAyah[r.ayahKey] = Math.max(bestByAyah[r.ayahKey] ?? 0, r.score);
    if (r.day >= weekStart && r.day <= today) weeklyXp += xpFor(r.score, r.mode);
    if (r.day === today) todayAttempts++;
  }
  return {
    attempts: records.length,
    averageScore: records.length ? Math.round(total / records.length) : 0,
    bestByAyah,
    masteredAyahs: Object.values(bestByAyah).filter((s) => s >= MASTERY_SCORE).length,
    streak: computeStreak(records.map((r) => r.day), today),
    weeklyXp,
    league: leagueFor(weeklyXp),
    todayAttempts,
  };
}
