import { describe, expect, it } from 'vitest';
import { followProgress, paceFor, rankCandidates, scoreRecitation } from '../scoring';

const FATIHA_2 = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ';

describe('scoreRecitation', () => {
  it('gives full marks for a perfect imlaei transcript', () => {
    const r = scoreRecitation({ expectedText: FATIHA_2, transcript: 'الحمد لله رب العالمين' });
    expect(r.score).toBe(100);
    expect(r.grade).toBe('excellent');
    expect(r.completion).toBe(1);
    expect(r.words.every((w) => w.status === 'correct')).toBe(true);
  });

  it('flags a missed word', () => {
    const r = scoreRecitation({ expectedText: FATIHA_2, transcript: 'الحمد لله العالمين' });
    expect(r.counts.missed).toBe(1);
    expect(r.words.find((w) => w.status === 'missed')?.index).toBe(2);
    expect(r.score).toBe(75);
  });

  it('flags a wrong word and an extra word', () => {
    const r = scoreRecitation({ expectedText: FATIHA_2, transcript: 'الحمد لله رب الناس جميعا' });
    expect(r.counts.wrong + r.counts.close).toBeGreaterThanOrEqual(1);
    expect(r.counts.extra).toBe(1);
    expect(r.score).toBeLessThan(80);
  });

  it('treats a one-letter slip as close, not wrong', () => {
    const r = scoreRecitation({ expectedText: 'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ', transcript: 'قل اعوذ برب الفلك' });
    expect(r.words[3]!.status).toBe('close');
  });

  it('handles Uthmani words that imlaei splits in two', () => {
    const r = scoreRecitation({ expectedText: 'يَٰٓأَيُّهَا ٱلنَّاسُ ٱعْبُدُوا۟ رَبَّكُمُ', transcript: 'يا ايها الناس اعبدوا ربكم' });
    expect(r.counts.extra).toBe(0);
    expect(r.score).toBe(100);
  });

  it('reports partial completion when the reciter stops early', () => {
    const r = scoreRecitation({ expectedText: FATIHA_2, transcript: 'الحمد لله' });
    expect(r.completion).toBe(0.5);
    expect(r.counts.missed).toBe(2);
  });

  it('handles an empty transcript', () => {
    const r = scoreRecitation({ expectedText: FATIHA_2, transcript: '' });
    expect(r.score).toBe(0);
    expect(r.grade).toBe('retry');
  });

  it('adds pace feedback when durations are known', () => {
    expect(scoreRecitation({ expectedText: FATIHA_2, transcript: 'الحمد', userDurationSec: 2, referenceDurationSec: 6 }).pace).toBe('fast');
    expect(paceFor(6, 6)).toBe('balanced');
    expect(paceFor(12, 6)).toBe('slow');
  });
});

describe('followProgress', () => {
  it('tracks the furthest reached word', () => {
    expect(followProgress(FATIHA_2, '')).toBe(-1);
    expect(followProgress(FATIHA_2, 'الحمد لله')).toBe(1);
    expect(followProgress(FATIHA_2, 'الحمد لله رب العالمين')).toBe(3);
  });
});

describe('rankCandidates', () => {
  it('identifies the recited ayah', () => {
    const ranked = rankCandidates('قل هو الله احد', [
      { key: '112:2', text: 'ٱللَّهُ ٱلصَّمَدُ' },
      { key: '112:1', text: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ' },
      { key: '113:1', text: 'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ' },
    ]);
    expect(ranked[0]!.key).toBe('112:1');
  });
});
