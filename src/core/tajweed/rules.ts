/**
 * Heuristic tajweed-rule locator over Uthmani (Tanzil) text, riwayat Hafs.
 *
 * It finds *where* a rule applies and how long the sound should be held
 * (in harakat/counts). It is a coaching aid that marks places to listen for,
 * not a ruling engine; the UI labels it accordingly.
 */
import { splitDisplayWords } from '../text';

export type TajweedRule =
  | 'madd-lazim' // 6 counts: madd letter + maddah followed by shadda/sukun
  | 'madd-muttasil' // 4–5: madd + hamza in the same word
  | 'madd-munfasil' // 4–5: madd at word end + hamza starting the next word
  | 'madd' // other maddah-marked madd
  | 'ghunna' // 2: noon/meem with shadda
  | 'ikhfa' // 2: noon sakinah/tanween before an ikhfa letter
  | 'idgham' // 2: noon sakinah/tanween merged into ي ن م و (across words)
  | 'iqlab' // 2: noon sakinah/tanween before ب
  | 'qalqala'; // echo on ق ط ب ج د with sukun

export interface TajweedMark {
  wordIndex: number;
  rule: TajweedRule;
  /** Expected length in harakat (counts); 0 when the rule is not about length. */
  counts: number;
}

const MADDAH = 'ٓ';
const SHADDA = 'ّ';
const SUKUN = new Set(['ْ', 'ۡ']); // standard + Uthmani "small high dotless head of khah"
const SMALL_MEEM = new Set(['ۢ', 'ۭ']); // iqlab marks in Uthmani
const TANWEEN = new Set(['ً', 'ٌ', 'ٍ', 'ࣰ', 'ࣱ', 'ࣲ']);
const HAMZAS = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'ٔ']);
const QALQALA = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const IKHFA = new Set(['ت', 'ث', 'ج', 'د', 'ذ', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ف', 'ق', 'ك']);
const IDGHAM_GHUNNA = new Set(['ي', 'ن', 'م', 'و']);

const isBase = (ch: string) => /[ء-يٱ]/.test(ch);

interface Letter {
  ch: string;
  marks: string[];
}

/** Split a word into base letters with their attached marks. */
export function letters(word: string): Letter[] {
  const out: Letter[] = [];
  for (const ch of word.normalize('NFC')) {
    // NFC composes alef + maddah into آ; keep them apart so the madd is visible.
    if (ch === '\u0622') out.push({ ch: 'ا', marks: [MADDAH] });
    else if (isBase(ch)) out.push({ ch, marks: [] });
    else if (out.length) out[out.length - 1]!.marks.push(ch);
  }
  return out;
}

const hasAny = (marks: string[], set: Set<string>) => marks.some((m) => set.has(m));
const hasVowel = (marks: string[]) => marks.some((m) => /[َ-ِ]/.test(m)) || hasAny(marks, TANWEEN);

/** First pronounced letter of a word (skips a leading hamzat-wasl alef). */
function firstLetter(word: string): string | undefined {
  const ls = letters(word);
  const i = ls[0]?.ch === 'ٱ' ? 1 : 0;
  return ls[i]?.ch;
}

export function findTajweed(uthmani: string): TajweedMark[] {
  const words = splitDisplayWords(uthmani);
  const marks: TajweedMark[] = [];
  const push = (m: TajweedMark) => {
    if (!marks.some((x) => x.wordIndex === m.wordIndex && x.rule === m.rule)) marks.push(m);
  };

  words.forEach((word, wi) => {
    const ls = letters(word);
    const nextWord = words[wi + 1];
    ls.forEach((l, li) => {
      const next = ls[li + 1];
      const isLast = li === ls.length - 1;

      // Madd (marked with maddah in Uthmani script)
      if (l.marks.includes(MADDAH)) {
        if (next && (next.marks.includes(SHADDA) || hasAny(next.marks, SUKUN))) push({ wordIndex: wi, rule: 'madd-lazim', counts: 6 });
        else if (next && HAMZAS.has(next.ch)) push({ wordIndex: wi, rule: 'madd-muttasil', counts: 4 });
        else if ((isLast || next?.ch === 'ا') && nextWord && HAMZAS.has(firstLetter(nextWord) ?? '')) push({ wordIndex: wi, rule: 'madd-munfasil', counts: 4 });
        else if (next?.marks.includes(MADDAH) || l.marks.some((m) => HAMZAS.has(m))) push({ wordIndex: wi, rule: 'madd-muttasil', counts: 4 });
        else push({ wordIndex: wi, rule: 'madd', counts: 4 });
      }

      // Ghunna mushaddadah
      if ((l.ch === 'ن' || l.ch === 'م') && l.marks.includes(SHADDA)) push({ wordIndex: wi, rule: 'ghunna', counts: 2 });

      // Qalqala (sukun, or the word's last letter when stopping)
      if (QALQALA.has(l.ch) && hasAny(l.marks, SUKUN)) push({ wordIndex: wi, rule: 'qalqala', counts: 0 });

      // Noon sakinah / tanween → iqlab, ikhfa, idgham
      const noonSakin = l.ch === 'ن' && !hasVowel(l.marks) && !l.marks.includes(SHADDA) && (hasAny(l.marks, SUKUN) || l.marks.length === 0 || hasAny(l.marks, SMALL_MEEM));
      const tanween = hasAny(l.marks, TANWEEN);
      if (noonSakin || tanween) {
        if (hasAny(l.marks, SMALL_MEEM)) return push({ wordIndex: wi, rule: 'iqlab', counts: 2 });
        // the following letter, in this word or the next (skip silent alef / alef maqsura after tanween)
        let follow = next;
        if (follow && (follow.ch === 'ا' || follow.ch === 'ى') && tanween) follow = ls[li + 2];
        const across = !follow;
        const fch = follow?.ch ?? (nextWord ? firstLetter(nextWord) : undefined);
        if (!fch) return;
        if (fch === 'ب') push({ wordIndex: wi, rule: 'iqlab', counts: 2 });
        else if (IKHFA.has(fch)) push({ wordIndex: wi, rule: 'ikhfa', counts: 2 });
        else if (across && IDGHAM_GHUNNA.has(fch)) push({ wordIndex: wi, rule: 'idgham', counts: 2 });
      }
    });
  });
  return marks.sort((a, b) => a.wordIndex - b.wordIndex);
}
