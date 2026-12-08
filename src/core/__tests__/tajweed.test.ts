import { describe, expect, it } from 'vitest';
import { checkTiming, findTajweed, letters } from '../tajweed';
import { dtwDistance, melodySimilarity, pitchTrack, toRelativeSemitones, yin } from '../melody';

const rulesOf = (t: string) => findTajweed(t).map((m) => `${m.wordIndex}:${m.rule}`);

describe('tajweed rule locator', () => {
  it('splits letters with their marks', () => {
    expect(letters('رَبِّ').map((l) => l.ch).join('')).toBe('رب');
  });
  it('finds madd lazim in Al-Fatihah 1:7 (ٱلضَّآلِّينَ)', () => {
    expect(rulesOf('غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ')).toContain('4:madd-lazim');
  });
  it('finds madd muttasil (ٱلسَّمَآءِ)', () => {
    expect(rulesOf('مِنَ ٱلسَّمَآءِ')).toContain('1:madd-muttasil');
  });
  it('finds madd munfasil across words (إِنَّآ أَعْطَيْنَٰكَ)', () => {
    expect(rulesOf('إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ')).toContain('0:madd-munfasil');
  });
  it('finds ghunna on a doubled noon/meem', () => {
    expect(rulesOf('إِنَّآ أَعْطَيْنَٰكَ')).toContain('0:ghunna');
    expect(rulesOf('ثُمَّ')).toContain('0:ghunna');
  });
  it('finds ikhfa, idgham and iqlab after noon sakinah/tanween', () => {
    expect(rulesOf('مِن شَرِّ')).toContain('0:ikhfa');
    expect(rulesOf('مِن وَالٍ')).toContain('0:idgham');
    expect(rulesOf('مِنۢ بَعْدِ')).toContain('0:iqlab');
    expect(rulesOf('عَلِيمٌۢ بِذَاتِ')).toContain('0:iqlab');
  });
  it('finds qalqala on sukun', () => {
    expect(rulesOf('ٱلْفَلَقِ وَقَبْ')).toContain('1:qalqala');
    expect(rulesOf('يَجْعَلُ')).toContain('0:qalqala');
  });
  it('does not flag izhar (noon before a throat letter)', () => {
    expect(rulesOf('مَنْ ءَامَنَ').filter((r) => r.startsWith('0:'))).toEqual([]);
  });
});

describe('tajweed timing', () => {
  const words = ['وَلَا', 'ٱلضَّآلِّينَ'];
  const marks = findTajweed(words.join(' '));
  it('flags a madd held too short relative to the reciter tempo', () => {
    const hints = checkTiming(words, [{ index: 0, start: 0, end: 0.4 }, { index: 1, start: 0.4, end: 1.1 }], marks);
    expect(hints.find((h) => h.rule === 'madd-lazim')?.issue).toBe('too-short');
  });
  it('accepts a properly held madd', () => {
    const hints = checkTiming(words, [{ index: 0, start: 0, end: 0.4 }, { index: 1, start: 0.4, end: 2.4 }], marks);
    expect(hints.find((h) => h.rule === 'madd-lazim')?.issue).toBe('ok');
  });
  it('returns nothing without a tempo reference', () => {
    expect(checkTiming(words, [], marks)).toEqual([]);
  });
});

describe('melody', () => {
  const sr = 16000;
  const sine = (hz: number, sec: number) => Float32Array.from({ length: Math.floor(sr * sec) }, (_, i) => Math.sin((2 * Math.PI * hz * i) / sr));

  it('YIN recovers the frequency of a sine', () => {
    const f = yin(sine(220, 0.1), sr)!;
    expect(Math.abs(f - 220)).toBeLessThan(2);
  });
  it('returns null on silence', () => {
    expect(yin(new Float32Array(2048), sr)).toBeNull();
  });
  it('tracks pitch over time', () => {
    const track = pitchTrack(sine(300, 0.3), sr);
    expect(track.length).toBeGreaterThan(5);
    expect(track.every((x) => x !== null && Math.abs(x - 300) < 3)).toBe(true);
  });
  it('is key-invariant and tempo-tolerant', () => {
    const tune = [200, 220, 247, 262, 247, 220, 200];
    const expand = (xs: number[], k: number, mul = 1) => xs.flatMap((x) => Array(k).fill(x * mul));
    const ref = expand(tune, 10);
    const sameTuneHigherSlower = expand(tune, 14, 1.5); // a fifth up, 40% slower
    const otherTune = expand([262, 200, 262, 200, 262, 200, 262], 10);
    expect(melodySimilarity(sameTuneHigherSlower, ref)).toBeGreaterThan(90);
    expect(melodySimilarity(otherTune, ref)!).toBeLessThan(melodySimilarity(sameTuneHigherSlower, ref)!);
  });
  it('ignores unvoiced frames and handles too-short input', () => {
    expect(toRelativeSemitones([null, 100, null, 200])).toHaveLength(2);
    expect(melodySimilarity([100, 110], [100, 110])).toBeNull();
    expect(dtwDistance([1, 2, 3], [1, 2, 3])).toBe(0);
  });
});

describe('analyzeRecitation', () => {
  it('combines accuracy, tajweed timing and melody', async () => {
    const { analyzeRecitation } = await import('../scoring');
    const r = analyzeRecitation({
      expectedText: 'وَلَا ٱلضَّآلِّينَ',
      transcript: '',
      words: [
        { word: 'ولا', start: 0, end: 0.4 },
        { word: 'الضالين', start: 0.4, end: 1.1 },
      ],
      pitch: { user: Array(40).fill(200), reference: Array(40).fill(150) },
    });
    expect(r.score).toBe(100);
    expect(r.tajweed?.[0]).toMatchObject({ rule: 'madd-lazim', issue: 'too-short', wordIndex: 1 });
    expect(r.melody).toBe(100);
  });
  it('works without timings or pitch', async () => {
    const { analyzeRecitation } = await import('../scoring');
    const r = analyzeRecitation({ expectedText: 'وَلَا ٱلضَّآلِّينَ', transcript: 'ولا الضالين' });
    expect(r.tajweed).toBeUndefined();
    expect(r.melody).toBeUndefined();
  });
});
