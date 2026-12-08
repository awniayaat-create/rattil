# Data sources & licensing

| Content | Source | Terms (summary) | Attribution in app |
|---|---|---|---|
| Quran text (Uthmani, Hafs) | [Tanzil Project](https://tanzil.net) via [api.alquran.cloud](https://alquran.cloud/api) | Free to use and store. The text must be kept **exactly** as published and must not be mixed with other text in a way that could be mistaken for the Quran. Credit the source. | Settings → Data sources |
| Per-ayah recitations | [Islamic Network CDN](https://alquran.cloud/cdn) (`cdn.islamic.network/quran/audio/{bitrate}/{edition}/{n}.mp3`) | Free to stream and download for personal and educational use. Recitations remain the reciters' copyright, and reciters may ask a **commercial** product to remove them. Cache audio on your side. | Settings → Data sources |
| Word-by-word meanings & word audio | [Quran.com API v4](https://api-docs.quran.foundation) | Check the Quran Foundation developer terms before a commercial launch. Production may need a registered client. | Settings → Data sources |
| ASR model | [`tarteel-ai/whisper-base-ar-quran`](https://huggingface.co/tarteel-ai/whisper-base-ar-quran) | Apache-2.0 | README |
| Surah metadata | Embedded in `src/core/quran/surahs.ts` (counts verified by unit test: 114 surahs, 6236 ayahs) | Public-domain facts | – |

## Integrity rules enforced in code
- The displayed Uthmani text is **never** modified. Normalisation is applied only
  to an internal comparison copy (`src/core/text/arabic.ts`).
- The one transformation applied to the text source is removing the basmala that
  alquran.cloud prefixes to ayah 1 of every surah except Al-Fatihah and At-Tawbah.
  The basmala is then shown as the surah header, as in a printed mushaf.

## Before a commercial launch
1. Mirror the audio you ship (the terms ask you to cache it) or license recitations directly.
2. Contact Islamic Network if traffic exceeds their soft rate limits.
3. Register with the Quran Foundation API if its terms require it for your use.
