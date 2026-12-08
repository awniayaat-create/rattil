import { SURAHS, TOTAL_AYAHS } from './surahs';
import type { AyahKey, AyahRef, Surah, SurahId } from './types';

export function getSurah(id: SurahId): Surah {
  const s = SURAHS[id - 1];
  if (!s) throw new RangeError(`Invalid surah id: ${id}`);
  return s;
}

export function isValidRef({ surah, ayah }: AyahRef): boolean {
  const s = SURAHS[surah - 1];
  return !!s && Number.isInteger(ayah) && ayah >= 1 && ayah <= s.ayahCount;
}

export function toKey({ surah, ayah }: AyahRef): AyahKey {
  return `${surah}:${ayah}`;
}

export function parseKey(key: string): AyahRef {
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(key.trim());
  if (!m) throw new Error(`Malformed ayah key: ${key}`);
  const ref = { surah: Number(m[1]), ayah: Number(m[2]) };
  if (!isValidRef(ref)) throw new RangeError(`Ayah out of range: ${key}`);
  return ref;
}

export function toGlobal(ref: AyahRef): number {
  if (!isValidRef(ref)) throw new RangeError(`Ayah out of range: ${toKey(ref)}`);
  return getSurah(ref.surah).firstGlobalAyah + ref.ayah - 1;
}

export function fromGlobal(global: number): AyahRef {
  if (!Number.isInteger(global) || global < 1 || global > TOTAL_AYAHS) {
    throw new RangeError(`Global ayah out of range: ${global}`);
  }
  // Binary search over surah start offsets.
  let lo = 0;
  let hi = SURAHS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SURAHS[mid]!.firstGlobalAyah <= global) lo = mid;
    else hi = mid - 1;
  }
  const s = SURAHS[lo]!;
  return { surah: s.id, ayah: global - s.firstGlobalAyah + 1 };
}

/** Next ayah in mushaf order (crosses surah boundaries); null after An-Nas 6. */
export function nextRef(ref: AyahRef): AyahRef | null {
  const g = toGlobal(ref);
  return g >= TOTAL_AYAHS ? null : fromGlobal(g + 1);
}

export function prevRef(ref: AyahRef): AyahRef | null {
  const g = toGlobal(ref);
  return g <= 1 ? null : fromGlobal(g - 1);
}

/** Inclusive range of refs in mushaf order. */
export function rangeRefs(from: AyahRef, to: AyahRef): AyahRef[] {
  const a = toGlobal(from);
  const b = toGlobal(to);
  if (b < a) throw new RangeError('Range end precedes start');
  const out: AyahRef[] = [];
  for (let g = a; g <= b; g++) out.push(fromGlobal(g));
  return out;
}
