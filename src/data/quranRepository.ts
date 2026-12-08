import { getSurah, toGlobal, type Ayah, type AyahRef, type SurahId, type Word } from '../core';
import type { JsonCache } from './cache';
import type { AppConfig } from './config';
import { fetchJson } from './http';
import { ayahAudioUrl, mapSurahDto, mapWordsDto, type AlQuranSurahDto, type QuranComVersesDto } from './mappers';

/**
 * Single entry point for Quran content. UI code depends on this interface, not
 * on any particular API — swapping to a bundled SQLite mushaf later is a
 * one-class change.
 */
export interface QuranRepository {
  getSurahAyahs(id: SurahId): Promise<Ayah[]>;
  getAyah(ref: AyahRef): Promise<Ayah>;
  getSurahWords(id: SurahId): Promise<Word[]>;
  audioUrl(ref: AyahRef, reciterId: string): string;
}

export class RemoteQuranRepository implements QuranRepository {
  constructor(
    private cfg: AppConfig,
    private cache: JsonCache,
    private fetchImpl: typeof fetch = fetch,
  ) {}

  getSurahAyahs(id: SurahId): Promise<Ayah[]> {
    getSurah(id); // validates
    return this.cache.getOrLoad(`text:${this.cfg.textEdition}:${id}`, async () => {
      const dto = await fetchJson<AlQuranSurahDto>(`${this.cfg.textApiBase}/surah/${id}/${this.cfg.textEdition}`, {
        timeoutMs: this.cfg.requestTimeoutMs,
        fetchImpl: this.fetchImpl,
      });
      return mapSurahDto(dto);
    });
  }

  async getAyah(ref: AyahRef): Promise<Ayah> {
    const ayahs = await this.getSurahAyahs(ref.surah);
    const a = ayahs[ref.ayah - 1];
    if (!a) throw new RangeError(`Ayah not found: ${ref.surah}:${ref.ayah}`);
    return a;
  }

  getSurahWords(id: SurahId): Promise<Word[]> {
    const surah = getSurah(id);
    return this.cache.getOrLoad(`words:en:${id}`, async () => {
      const perPage = 50;
      const pages = Math.ceil(surah.ayahCount / perPage);
      const all: Word[] = [];
      for (let page = 1; page <= pages; page++) {
        const url =
          `${this.cfg.wordsApiBase}/verses/by_chapter/${id}?words=true&language=en` +
          `&word_fields=text_uthmani&per_page=${perPage}&page=${page}`;
        const dto = await fetchJson<QuranComVersesDto>(url, { timeoutMs: this.cfg.requestTimeoutMs, fetchImpl: this.fetchImpl });
        all.push(...mapWordsDto(dto, this.cfg.wordAudioBase));
      }
      return all;
    });
  }

  audioUrl(ref: AyahRef, reciterId: string): string {
    return ayahAudioUrl(this.cfg.audioCdnBase, this.cfg.audioBitrate, reciterId, toGlobal(ref));
  }
}
