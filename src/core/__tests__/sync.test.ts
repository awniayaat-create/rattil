import { describe, expect, it } from 'vitest';
import { seededRng } from '../memorization';
import type { AttemptRecord } from '../progress';
import { batches, EventCursor, isSessionCode, mergeAttempts, pendingUploads, sessionCode } from '../sync';

const rec = (id: string, at: number): AttemptRecord => ({ id, at, ayahKey: '1:1', mode: 'recite', score: 90, grade: 'good', day: '2026-12-08' });

describe('attempt sync', () => {
  it('merges without duplicates, oldest first', () => {
    const m = mergeAttempts([rec('a', 2), rec('c', 3)], [rec('a', 2), rec('b', 1)]);
    expect(m.map((x) => x.id)).toEqual(['b', 'a', 'c']);
  });
  it('finds pending uploads and batches them', () => {
    expect(pendingUploads([rec('a', 1), rec('b', 2)], new Set(['a'])).map((x) => x.id)).toEqual(['b']);
    expect(batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe('session codes', () => {
  it('generates valid unambiguous codes', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 50; i++) {
      const c = sessionCode(rng);
      expect(isSessionCode(c)).toBe(true);
      expect(c).not.toMatch(/[01IO]/);
    }
    expect(isSessionCode('abc')).toBe(false);
    expect(isSessionCode('ab2cde')).toBe(true);
  });
});

describe('EventCursor', () => {
  it('drops duplicates and replays in order', () => {
    const c = new EventCursor<string>();
    expect(c.accept(5, 'e5')).toEqual(['e5']);
    expect(c.accept(5, 'e5')).toEqual([]);
    expect(c.accept(3, 'old')).toEqual([]);
    expect(c.accept(9, 'e9')).toEqual(['e9']);
    expect(c.position).toBe(9);
  });
  it('can require contiguous sequences', () => {
    const c = new EventCursor<string>();
    expect(c.accept(2, 'b', true)).toEqual([]);
    expect(c.accept(1, 'a', true)).toEqual(['a', 'b']);
  });
});
