import { describe, expect, it } from 'vitest';
import { buildNextAyahQuiz, newCard, qualityFromScore, review, seededRng, visibilityMask, isDue } from '../memorization';

describe('next-ayah quiz', () => {
  it('pairs each prompt with the following ayah inside the range', () => {
    const quiz = buildNextAyahQuiz({ surah: 112, ayah: 1 }, { surah: 112, ayah: 4 }, 10, seededRng(1));
    expect(quiz).toHaveLength(3);
    for (const q of quiz) {
      const [ps, pa] = q.prompt.split(':').map(Number);
      const [as, aa] = q.answer.split(':').map(Number);
      expect(as).toBe(ps);
      expect(aa).toBe(pa! + 1);
    }
  });
  it('is deterministic for a seed', () => {
    const a = buildNextAyahQuiz({ surah: 2, ayah: 1 }, { surah: 2, ayah: 20 }, 5, seededRng(42));
    const b = buildNextAyahQuiz({ surah: 2, ayah: 1 }, { surah: 2, ayah: 20 }, 5, seededRng(42));
    expect(a).toEqual(b);
  });
});

describe('visibilityMask', () => {
  it('hides progressively', () => {
    expect(visibilityMask(4, 0)).toEqual([true, true, true, true]);
    expect(visibilityMask(4, 1)).toEqual([true, false, true, false]);
    expect(visibilityMask(4, 2)).toEqual([true, false, false, false]);
    expect(visibilityMask(4, 3)).toEqual([false, false, false, false]);
  });
});

describe('SM-2', () => {
  it('grows intervals on success and resets on failure', () => {
    let c = newCard('2:255', '2026-01-01');
    c = review(c, 5, '2026-01-01');
    expect(c.intervalDays).toBe(1);
    c = review(c, 5, '2026-01-02');
    expect(c.intervalDays).toBe(6);
    expect(c.due).toBe('2026-01-08');
    c = review(c, 4, '2026-01-08');
    expect(c.intervalDays).toBeGreaterThan(6);
    c = review(c, 1, '2026-02-01');
    expect(c.reps).toBe(0);
    expect(c.lapses).toBe(1);
    expect(c.due).toBe('2026-02-02');
    expect(c.ease).toBeGreaterThanOrEqual(1.3);
    expect(isDue(c, '2026-02-02')).toBe(true);
  });
  it('maps scores to quality', () => {
    expect(qualityFromScore(100)).toBe(5);
    expect(qualityFromScore(80)).toBe(3);
    expect(qualityFromScore(10)).toBe(0);
  });
});
