import { getSurah, rangeRefs, toGlobal, type AyahRef, type SurahId } from '../quran';

export interface AudioAsset {
  ref: AyahRef;
  /** Stable relative path inside the app's audio directory. */
  path: string;
  url: string;
}

/** ~128 kbps per-ayah MP3s average roughly this size; used only for UI estimates. */
const AVG_BYTES_PER_AYAH_128K = 160_000;

export function audioPath(reciterId: string, ref: AyahRef): string {
  return `${reciterId}/${String(ref.surah).padStart(3, '0')}${String(ref.ayah).padStart(3, '0')}.mp3`;
}

export function surahAssets(surahId: SurahId, reciterId: string, urlFor: (ref: AyahRef, reciterId: string) => string): AudioAsset[] {
  const s = getSurah(surahId);
  return rangeRefs({ surah: s.id, ayah: 1 }, { surah: s.id, ayah: s.ayahCount }).map((ref) => ({
    ref,
    path: audioPath(reciterId, ref),
    url: urlFor(ref, reciterId),
  }));
}

/** Which assets still need downloading. */
export function missingAssets(assets: readonly AudioAsset[], present: ReadonlySet<string>): AudioAsset[] {
  return assets.filter((a) => !present.has(a.path));
}

export function estimateBytes(ayahCount: number, bitrate = 128): number {
  return Math.round(ayahCount * AVG_BYTES_PER_AYAH_128K * (bitrate / 128));
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

/** Sort key so downloads follow mushaf order. */
export const byMushafOrder = (a: AudioAsset, b: AudioAsset) => toGlobal(a.ref) - toGlobal(b.ref);
