/**
 * Arabic normalisation for *comparison only*. The Quran text shown to users is
 * never altered; these helpers build a comparable "skeleton" so that Uthmani
 * script (from the text source) and plain imlāʾī script (typical ASR output)
 * can be matched word-for-word.
 */

// Harakat, tanween, shadda, sukun, Quranic small marks and annotation signs.
const DIACRITICS = /[ؐ-ًؚ-ٟۖ-ۜ۟-۪ۨ-ۭ࣓-ࣿ]/g;
const TATWEEL = /ـ/g;
const DAGGER_ALEF = /ٰ/g;
const ALEF_VARIANTS = /[آأإٱٲٳٵ]/g; // آ أ إ ٱ …
const NON_ARABIC = /[^ء-ي\s]/g;
const WHITESPACE = /\s+/g;

export interface NormalizeOptions {
  /** Remove every alef. Collapses Uthmani/imlāʾī spelling differences (e.g. ٱلْكِتَٰبُ vs الكتاب). */
  dropAlef?: boolean;
}

export function stripDiacritics(input: string): string {
  return input.replace(DIACRITICS, '').replace(TATWEEL, '');
}

export function normalizeArabic(input: string, opts: NormalizeOptions = {}): string {
  let s = input.normalize('NFC');
  s = s.replace(DAGGER_ALEF, opts.dropAlef ? '' : 'ا');
  s = stripDiacritics(s);
  s = s
    .replace(ALEF_VARIANTS, 'ا')
    .replace(/ى/g, 'ي') // ى → ي
    .replace(/ة/g, 'ه') // ة → ه
    .replace(/[ؤئ]/g, 'ء'); // ؤ ئ → ء
  s = s.replace(NON_ARABIC, ' ');
  if (opts.dropAlef) s = s.replace(/ا/g, '');
  return s.replace(WHITESPACE, ' ').trim();
}

export function tokenize(input: string, opts?: NormalizeOptions): string[] {
  const n = normalizeArabic(input, opts);
  return n ? n.split(' ') : [];
}

/** Split displayed Uthmani text into words, dropping standalone pause marks. */
export function splitDisplayWords(uthmani: string): string[] {
  return uthmani
    .split(/\s+/)
    .filter((w) => w.length > 0 && normalizeArabic(w).length > 0);
}

const BASMALA_SKELETON = 'بسم الله الرحمن الرحيم';

/**
 * Some text sources prefix ayah 1 of each surah (except Al-Fatihah and
 * At-Tawbah) with the basmala. Detect and strip it so the ayah is matched
 * against what the reciter actually counts as that ayah.
 */
export function stripLeadingBasmala(text: string, surah: number, ayah: number): string {
  if (ayah !== 1 || surah === 1 || surah === 9) return text;
  const words = text.trim().split(/\s+/);
  if (words.length <= 4) return text;
  const head = normalizeArabic(words.slice(0, 4).join(' '), { dropAlef: true });
  return head === normalizeArabic(BASMALA_SKELETON, { dropAlef: true }) ? words.slice(4).join(' ') : text;
}
