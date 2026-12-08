# Architecture

Rattil is an Expo (React Native) app written in strict TypeScript. The code is
layered so the parts that matter most (scoring, memorisation, progress) are
plain TypeScript functions with unit tests, and every external dependency
(content APIs, speech recognition, billing, storage) sits behind an interface.

```
┌──────────────────────────────────────────────────────────────┐
│ src/app/          Expo Router screens (thin, declarative)    │
├──────────────────────────────────────────────────────────────┤
│ src/features/     Feature hooks & composite components       │
│                   (RecitationPanel, useRecitationFeedback…)  │
├───────────────┬──────────────────────────┬───────────────────┤
│ src/state/    │ src/data/                │ src/services/     │
│ zustand +     │ QuranRepository, cache,  │ speech (ASR),     │
│ persistence   │ HTTP, DTO mappers        │ audio, reminders, │
│               │                          │ entitlements      │
├───────────────┴──────────────────────────┴───────────────────┤
│ src/core/         Pure domain — NO React/RN/Expo imports      │
│   quran/  text/  scoring/  memorization/  progress/          │
│   together/  entitlements/                                   │
└──────────────────────────────────────────────────────────────┘
          src/container.ts — composition root (DI)
```

## Dependency rule
Imports point downwards only. `src/core` imports nothing outside itself, so it
can be reused in a web dashboard, the ASR server (via a TS port), or a
teacher's portal.

## The recitation pipeline

```
record (expo-audio, m4a) ─▶ SpeechRecognizer.transcribe() ─▶ transcript
                                                              │
Uthmani ayah text (never altered) ─────────────────────────────┤
                                                              ▼
           scoreRecitation(): normalise → align → classify → score
                                                              │
                     WordFeedback[] + score + grade + pace ◀──┘
                                                              │
           useProgress.record() → attempts + SM-2 card update
```

### Scoring engine (`src/core/scoring`)
1. **Normalisation**: both sides go through `normalizeArabic(..., { dropAlef: true })`,
   which removes harakat and Quranic marks, unifies hamza/alef forms, and drops
   alef so Uthmani spelling (ٱلْعَٰلَمِينَ) and imlāʾī spelling (العالمين) give the same skeleton.
2. **Alignment**: Needleman–Wunsch over words, with 1:1 substitutions and also
   1:2 / 2:1 merges (above a 0.9 similarity bar), because the two orthographies
   split some words differently (يَٰٓأَيُّهَا ↔ يا أيها).
3. **Classification**: `correct` (identical skeleton), `close` (similarity ≥ 0.75, a
   one-letter slip, worth half a point), `wrong`, `missed`, `extra`.
4. **Score**: `(correct + 0.5·close) / expected − min(0.2, 0.05·extras)`, scaled to 0–100.
   Grades: excellent ≥ 95, good ≥ 80, fair ≥ 60.
5. **Pace**: user duration ÷ reference duration (<0.75 fast, >1.5 slow).
6. `followProgress()` drives live word highlighting from a partial transcript.
   `rankCandidates()` detects which ayah was recited.

### Tajweed & melody (`src/core/tajweed`, `src/core/melody`)
- `findTajweed()` reads the Uthmani marks to locate madd (lazim 6, muttasil and munfasil 4–5, other 4), ghunna, ikhfa, idgham, iqlab and qalqala in riwayat Hafs. It is a heuristic coaching aid.
- `checkTiming()` uses the word timestamps from `/v1/analyze`. It measures the reciter's own tempo (seconds per letter on words without length rules) and flags a length rule held for less than 80% of its expected duration.
- Melody: `yin()` gives an f0 estimate on-device, and the server sends pYIN tracks. `melodySimilarity()` converts both tracks to semitones relative to their median (so the key doesn't matter), smooths and downsamples them, then compares them with banded DTW (so tempo doesn't matter). The result is a 0–100 score.
- `analyzeRecitation()` combines accuracy, tajweed and melody. Any part missing from the recogniser is simply skipped.

### On-device recognition & live follow
- `features/capture.ts` exposes one `Capture` interface with two strategies, and the practice UI doesn't know which one is running:
  - **server**: expo-audio records m4a with metering for the VAD, and the file is sent to `/v1/analyze` afterwards.
  - **on-device**: expo-audio's `AudioStream` streams 16 kHz float32 PCM, also written to WAV. Every 1.5 s a single-flight partial decode runs whisper.cpp (via `whisper.rn`) on the last 30 s. `TranscriptStabilizer` commits the words two hypotheses agree on, and `followProgress()` highlights the reached word in the mushaf. On stop, a final decode with token timestamps produces timed words for the tajweed checks.
- `services/modelManager.ts` downloads the ggml model once (through a `.part` file). `whisper.rn` is imported lazily so Expo Go still runs.
- The free-tier quota only applies to server recognition, because on-device recognition costs us nothing.
- Settings → Recitation recognition: auto, on-device or server.

### Why the ASR is remote first
The scoring engine only needs a transcript. A self-hosted Quran-tuned Whisper
(`server/asr`) gives good accuracy today without adding hundreds of MB to the
app. The `SpeechRecognizer` interface lets us add an on-device implementation
(whisper.rn with a quantised model) without touching UI or scoring. When no
ASR is configured, the app falls back to **self-check mode**: the user reveals
the text and grades themselves, so the app still works.

## Recording & offline audio
- **Auto-stop (VAD)**: `core/audio/vad.ts` is a pure, energy-based detector fed with the recorder's metering (dBFS, every 100 ms). It calibrates the noise floor, waits for speech, tolerates waqf pauses, and signals `stop` after 2.2 s of trailing silence once at least 0.7 s of speech was heard. It can be turned off in Settings.
- **Offline library**: `services/audioLibrary.ts` stores per-ayah MP3s under `<documents>/audio/<reciter>/SSSAAA.mp3`. Downloads go through a `.part` temp file so a half-written file is never served, and run four at a time. `resolve()` returns the local file when present, otherwise the CDN URL, so every player works offline without changes.

## Backend (optional, Supabase)
When `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set, `services/backend` enables the following. Without them the app stays fully local and every online entry point is hidden.
- **Accounts**: each device signs in anonymously, so sync works without sign-up. Users can then link an email (`updateUser`) to keep their progress on a new device.
- **Sync**: attempts carry client-generated ids, so uploads are idempotent upserts. `useAutoSync` runs on launch, on foreground, and 3 s after each attempt. `mergeAttempts` de-duplicates.
- **Leaderboard**: the `weekly_leaderboard()` RPC (security definer) returns display names and XP only, never raw attempts. `xp_for()` in SQL mirrors `xpFor()` in TypeScript.
- **Recite together online**: an append-only `session_events` log that clients replay through the same pure `reduceSession` reducer used offline, so every device converges on the same state. Supabase Realtime pushes inserts, and a backfill on (re)subscribe lets late joiners catch up. `EventCursor` drops duplicates. Sessions are discoverable only by their 6-character code (`join_session()` RPC).
- **Security**: RLS is enabled on every table. `supabase/tests/rls_test.sql` checks isolation, constraints, the leaderboard and joining in CI against a real Supabase Postgres (`supabase db start`).
- Known limitation: scores are computed on the client, so a modified client could inflate its XP. Server-side verification belongs to the ASR service (it already sees the audio) and is on the roadmap.

## Subscriptions & classes
- `services/entitlements.ts`: `RevenueCatEntitlementProvider` is used when platform keys exist, otherwise `LocalEntitlementProvider` (demo mode). A `BillingAgent` in the root layout logs into RevenueCat with the Supabase user id and mirrors the tier (`free`, `pro`, `family`) into settings. Tier and feature rules are in `core/entitlements`. See `docs/BILLING.md`.
- **Classes (teacher dashboard)**: `classes` and `class_members` tables (migration 0002). Students join with `join_class(code)`. The `class_progress()` RPC gives the teacher per-student aggregates (weekly attempts and average, mastered ayahs, last active) and never raw attempts. Cross-table policies use security-definer helpers to avoid RLS recursion. `supabase/tests/classes_test.sql` covers this in CI.

## State & persistence
- **Server state** (Quran text, words): TanStack Query in memory, plus a
  versioned `JsonCache` over AsyncStorage. The text never changes, so cache
  entries never expire. Bump the version to invalidate them.
- **Client state** (settings, attempts, SRS cards, feedback quota): zustand
  `persist` stores. Attempts are capped at 5,000 to bound storage.

## Extensibility seams
| Seam | Interface | Today | Next |
|---|---|---|---|
| Content | `QuranRepository` | `RemoteQuranRepository` (alquran.cloud + quran.com) | Bundled SQLite mushaf for offline |
| ASR | `SpeechRecognizer` | `HttpSpeechRecognizer`, `SelfCheckRecognizer` | On-device whisper, streaming |
| Billing | `EntitlementProvider` | Local flag | RevenueCat |
| Realtime | `SessionTransport` | Local pass-the-phone reducer | Supabase Realtime / WebSocket |
| Storage | `KeyValueStore` | AsyncStorage | MMKV / SQLite |

## Quality gates
- `npm run typecheck`: `tsc --noEmit`, strict mode.
- `npm run lint`: eslint-config-expo.
- `npm test`: Vitest over `src/core` and `src/data`.
- CI: `.github/workflows/ci.yml` runs all three on every PR, and also compiles the ASR service.

## Internationalisation
Arabic and English string tables (`src/i18n/strings.ts`), typed so a missing
key is a compile error. RTL is enabled with the `expo-localization` plugin
(`supportsRTL`), and Quran text always renders RTL whatever the UI language.
