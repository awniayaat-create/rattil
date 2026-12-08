import { describe, expect, it } from 'vitest';
import { levenshtein, normalizeArabic, similarity, splitDisplayWords, stripLeadingBasmala } from '../text';

describe('normalizeArabic', () => {
  it('strips harakat and unifies alef forms', () => {
    expect(normalizeArabic('ٱلْحَمْدُ لِلَّهِ رَبِّ')).toBe('الحمد لله رب');
    expect(normalizeArabic('أَحَدٌ')).toBe('احد');
  });
  it('maps Uthmani and imlaei spellings onto one skeleton with dropAlef', () => {
    expect(normalizeArabic('ٱلْعَٰلَمِينَ', { dropAlef: true })).toBe(normalizeArabic('العالمين', { dropAlef: true }));
    expect(normalizeArabic('ٱلرَّحْمَٰنِ', { dropAlef: true })).toBe(normalizeArabic('الرحمن', { dropAlef: true }));
  });
  it('drops Quranic pause marks', () => {
    expect(splitDisplayWords('ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ')).toHaveLength(5);
  });
});

describe('basmala handling', () => {
  const ikhlas1 = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ هُوَ ٱللَّهُ أَحَدٌ';
  it('strips a leading basmala from ayah 1', () => {
    expect(stripLeadingBasmala(ikhlas1, 112, 1)).toBe('قُلْ هُوَ ٱللَّهُ أَحَدٌ');
  });
  it('keeps Al-Fatihah 1 intact', () => {
    const f = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
    expect(stripLeadingBasmala(f, 1, 1)).toBe(f);
  });
});

describe('levenshtein', () => {
  it('computes distances', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(similarity('abc', 'abc')).toBe(1);
  });
});
