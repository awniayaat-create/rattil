import { describe, expect, it } from 'vitest';
import { canRequestFeedback, FREE_DAILY_FEEDBACK } from '../entitlements';
import { computeStreak, leagueFor, summarize, type AttemptRecord } from '../progress';
import { createSession, currentTurn, leaderboard, reduceSession } from '../together';

describe('streaks', () => {
  it('counts consecutive days and survives until the day ends', () => {
    expect(computeStreak(['2026-03-01', '2026-03-02', '2026-03-03'], '2026-03-03')).toBe(3);
    expect(computeStreak(['2026-03-01', '2026-03-02'], '2026-03-03')).toBe(2);
    expect(computeStreak(['2026-03-01'], '2026-03-03')).toBe(0);
  });
});

describe('summary & leagues', () => {
  it('aggregates attempts', () => {
    const rec = (ayahKey: string, score: number, day: string): AttemptRecord => ({
      id: `${ayahKey}-${day}-${score}`, ayahKey, score, day, mode: 'recite', grade: 'good', at: 0,
    });
    const s = summarize([rec('1:1', 95, '2026-03-03'), rec('1:1', 70, '2026-03-02'), rec('1:2', 60, '2026-03-03')], '2026-03-03');
    expect(s.attempts).toBe(3);
    expect(s.masteredAyahs).toBe(1);
    expect(s.streak).toBe(2);
    expect(s.todayAttempts).toBe(2);
    expect(leagueFor(0)).toBe('bronze');
    expect(leagueFor(450)).toBe('gold');
  });
});

describe('recite together', () => {
  it('rotates turns and ranks participants', () => {
    let s = createSession('s1', []);
    s = reduceSession(s, { type: 'join', participant: { id: 'x', name: 'X' } });
    s = reduceSession(s, { type: 'start' });
    expect(s.status).toBe('lobby'); // empty queue cannot start
    s = reduceSession(s, { type: 'leave', participantId: 'x' });
    s = reduceSession(s, { type: 'setQueue', queue: ['1:1', '1:2', '1:3'] });
    s = reduceSession(s, { type: 'join', participant: { id: 'a', name: 'A' } });
    s = reduceSession(s, { type: 'join', participant: { id: 'b', name: 'B' } });
    s = reduceSession(s, { type: 'join', participant: { id: 'a', name: 'A' } });
    expect(s.participants).toHaveLength(2);
    s = reduceSession(s, { type: 'start' });
    expect(currentTurn(s)).toEqual({ participantId: 'a', ayahKey: '1:1' });
    s = reduceSession(s, { type: 'submit', score: 90 });
    expect(currentTurn(s)?.participantId).toBe('b');
    s = reduceSession(s, { type: 'submit', score: 95 });
    s = reduceSession(s, { type: 'skip' });
    expect(s.status).toBe('finished');
    expect(currentTurn(s)).toBeNull();
    expect(leaderboard(s)[0]!.participant.id).toBe('b');
  });
});

describe('entitlements', () => {
  it('limits free feedback per day', () => {
    expect(canRequestFeedback({ pro: false }, FREE_DAILY_FEEDBACK - 1)).toBe(true);
    expect(canRequestFeedback({ pro: false }, FREE_DAILY_FEEDBACK)).toBe(false);
    expect(canRequestFeedback({ pro: true }, 999)).toBe(true);
  });
});

describe('tiers', async () => {
  const { annualSavingsPercent, hasFeature, remainingFeedback, tierFromEntitlements } = await import('../entitlements');
  it('maps entitlements to tiers and features', () => {
    expect(tierFromEntitlements([])).toBe('free');
    expect(tierFromEntitlements(['pro'])).toBe('pro');
    expect(tierFromEntitlements(['pro', 'family'])).toBe('family');
    expect(hasFeature({ pro: true, tier: 'family' }, 'family-sharing')).toBe(true);
    expect(hasFeature({ pro: true }, 'family-sharing')).toBe(false);
    expect(hasFeature({ pro: false }, 'all-reciters')).toBe(false);
    expect(remainingFeedback({ pro: false }, 20)).toBe(0);
    expect(remainingFeedback({ pro: true, tier: 'pro' }, 20)).toBe('unlimited');
  });
  it('computes annual savings', () => {
    expect(annualSavingsPercent(2.99, 24.99)).toBe(30);
    expect(annualSavingsPercent(0, 10)).toBe(0);
  });
});
