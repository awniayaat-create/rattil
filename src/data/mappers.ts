import { stripLeadingBasmala, toKey, type Ayah, type Word } from '../core';

/** api.alquran.cloud — GET /surah/{n}/{edition} */
export interface AlQuranSurahDto {
  code: number;
  data: {
    number: number;
    ayahs: { number: number; text: string; numberInSurah: number; juz: number; page: number }[];
  };
}

export function mapSurahDto(dto: AlQuranSurahDto): Ayah[] {
  const surah = dto.data.number;
  return dto.data.ayahs.map((a) => ({
    surah,
    ayah: a.numberInSurah,
    key: toKey({ surah, ayah: a.numberInSurah }),
    global: a.number,
    // Comparison & display both use the ayah without the prefixed basmala; the
    // basmala is rendered separately as a surah header.
    text: stripLeadingBasmala(a.text, surah, a.numberInSurah),
    juz: a.juz,
    page: a.page,
  }));
}

/** api.quran.com v4 — GET /verses/by_chapter/{n}?words=true */
export interface QuranComVersesDto {
  verses: {
    verse_key: string;
    words: {
      position: number;
      char_type_name: 'word' | 'end' | string;
      text_uthmani?: string;
      text?: string;
      audio_url?: string | null;
      translation?: { text: string };
      transliteration?: { text: string | null };
    }[];
  }[];
  pagination?: { next_page: number | null };
}

export function mapWordsDto(dto: QuranComVersesDto, wordAudioBase: string): Word[] {
  const out: Word[] = [];
  for (const v of dto.verses) {
    for (const w of v.words) {
      if (w.char_type_name !== 'word') continue; // skip ayah-end markers
      out.push({
        ayahKey: v.verse_key as Word['ayahKey'],
        position: w.position,
        text: w.text_uthmani ?? w.text ?? '',
        translation: w.translation?.text,
        transliteration: w.transliteration?.text ?? undefined,
        audioUrl: w.audio_url ? `${wordAudioBase.replace(/\/$/, '')}/${w.audio_url.replace(/^\//, '')}` : undefined,
      });
    }
  }
  return out;
}

export function ayahAudioUrl(cdnBase: string, bitrate: number, reciterId: string, globalAyah: number): string {
  return `${cdnBase.replace(/\/$/, '')}/${bitrate}/${reciterId}/${globalAyah}.mp3`;
}
