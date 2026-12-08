import { describe, expect, it, vi } from 'vitest';
import { JsonCache, MemoryStore } from '../cache';
import { fetchJson, HttpError } from '../http';
import { ayahAudioUrl, mapSurahDto, mapWordsDto } from '../mappers';
import { RemoteQuranRepository } from '../quranRepository';
import type { AppConfig } from '../config';

const surahDto = {
  code: 200,
  data: {
    number: 112,
    ayahs: [
      { number: 6222, numberInSurah: 1, juz: 30, page: 604, text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ هُوَ ٱللَّهُ أَحَدٌ' },
      { number: 6223, numberInSurah: 2, juz: 30, page: 604, text: 'ٱللَّهُ ٱلصَّمَدُ' },
    ],
  },
};

const cfg = {
  textApiBase: 'https://text.test',
  textEdition: 'quran-uthmani',
  audioCdnBase: 'https://audio.test/quran/audio/',
  audioBitrate: 128,
  wordsApiBase: 'https://words.test',
  wordAudioBase: 'https://wbw.test',
  asrUrl: undefined,
  asrApiKey: undefined,
  requestTimeoutMs: 1000,
} as unknown as AppConfig;

const okJson = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

describe('mappers', () => {
  it('maps surah text and strips the prefixed basmala', () => {
    const ayahs = mapSurahDto(surahDto);
    expect(ayahs[0]).toMatchObject({ key: '112:1', global: 6222, text: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ' });
    expect(ayahs[1]!.text).toBe('ٱللَّهُ ٱلصَّمَدُ');
  });
  it('maps words and skips end markers', () => {
    const words = mapWordsDto(
      {
        verses: [
          {
            verse_key: '1:1',
            words: [
              { position: 1, char_type_name: 'word', text_uthmani: 'بِسْمِ', audio_url: 'wbw/001_001_001.mp3', translation: { text: 'In (the) name' }, transliteration: { text: 'bismi' } },
              { position: 2, char_type_name: 'end', text_uthmani: '١' },
            ],
          },
        ],
      },
      'https://wbw.test/',
    );
    expect(words).toHaveLength(1);
    expect(words[0]!.audioUrl).toBe('https://wbw.test/wbw/001_001_001.mp3');
  });
  it('builds per-ayah audio URLs', () => {
    expect(ayahAudioUrl('https://cdn.islamic.network/quran/audio', 128, 'ar.alafasy', 262)).toBe(
      'https://cdn.islamic.network/quran/audio/128/ar.alafasy/262.mp3',
    );
  });
});

describe('JsonCache', () => {
  it('loads once and serves from cache', async () => {
    const cache = new JsonCache(new MemoryStore());
    const load = vi.fn(async () => ({ a: 1 }));
    expect(await cache.getOrLoad('k', load)).toEqual({ a: 1 });
    expect(await cache.getOrLoad('k', load)).toEqual({ a: 1 });
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('invalidates on version bump', async () => {
    const store = new MemoryStore();
    await new JsonCache(store, 1).getOrLoad('k', async () => 1);
    expect(await new JsonCache(store, 2).getOrLoad('k', async () => 2)).toBe(2);
  });
});

describe('fetchJson', () => {
  it('retries on 5xx then succeeds', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 } as Response)
      .mockResolvedValueOnce(okJson({ ok: 1 }));
    await expect(fetchJson('https://x.test', { fetchImpl: f, retries: 1 })).resolves.toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('does not retry on 404', async () => {
    const f = vi.fn().mockResolvedValue({ ok: false, status: 404 } as Response);
    await expect(fetchJson('https://x.test', { fetchImpl: f, retries: 3 })).rejects.toBeInstanceOf(HttpError);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('RemoteQuranRepository', () => {
  it('fetches, maps and caches surah text', async () => {
    const f = vi.fn().mockResolvedValue(okJson(surahDto));
    const repo = new RemoteQuranRepository(cfg, new JsonCache(new MemoryStore()), f);
    const a = await repo.getAyah({ surah: 112, ayah: 2 });
    expect(a.text).toBe('ٱللَّهُ ٱلصَّمَدُ');
    await repo.getSurahAyahs(112);
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0]![0]).toBe('https://text.test/surah/112/quran-uthmani');
    expect(repo.audioUrl({ surah: 2, ayah: 255 }, 'ar.husary')).toBe('https://audio.test/quran/audio/128/ar.husary/262.mp3');
  });
});
