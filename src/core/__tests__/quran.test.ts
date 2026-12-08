import { describe, expect, it } from 'vitest';
import { SURAHS, TOTAL_AYAHS, fromGlobal, nextRef, parseKey, prevRef, rangeRefs, toGlobal } from '../quran';

describe('surah metadata', () => {
  it('has 114 surahs and 6236 ayahs', () => {
    expect(SURAHS).toHaveLength(114);
    expect(SURAHS.reduce((a, s) => a + s.ayahCount, 0)).toBe(TOTAL_AYAHS);
  });
  it('knows well-known counts', () => {
    expect(SURAHS[1]!.ayahCount).toBe(286);
    expect(SURAHS[35]!.nameEn).toBe('Ya-Sin');
    expect(SURAHS[113]!.firstGlobalAyah + SURAHS[113]!.ayahCount - 1).toBe(6236);
  });
});

describe('ayah references', () => {
  it('converts to and from global numbering', () => {
    expect(toGlobal({ surah: 2, ayah: 255 })).toBe(262);
    expect(fromGlobal(262)).toEqual({ surah: 2, ayah: 255 });
    for (const g of [1, 7, 8, 293, 3000, 6236]) expect(toGlobal(fromGlobal(g))).toBe(g);
  });
  it('walks across surah boundaries', () => {
    expect(nextRef({ surah: 1, ayah: 7 })).toEqual({ surah: 2, ayah: 1 });
    expect(prevRef({ surah: 2, ayah: 1 })).toEqual({ surah: 1, ayah: 7 });
    expect(nextRef({ surah: 114, ayah: 6 })).toBeNull();
    expect(prevRef({ surah: 1, ayah: 1 })).toBeNull();
  });
  it('validates keys', () => {
    expect(parseKey('112:4')).toEqual({ surah: 112, ayah: 4 });
    expect(() => parseKey('112:5')).toThrow(RangeError);
    expect(() => parseKey('abc')).toThrow();
  });
  it('builds ranges', () => {
    expect(rangeRefs({ surah: 113, ayah: 5 }, { surah: 114, ayah: 2 })).toEqual([
      { surah: 113, ayah: 5 },
      { surah: 114, ayah: 1 },
      { surah: 114, ayah: 2 },
    ]);
  });
});
