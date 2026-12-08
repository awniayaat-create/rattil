/**
 * Runtime configuration. Public (EXPO_PUBLIC_*) values are inlined at build
 * time by Expo; everything has a sensible default so the app runs with zero
 * setup.
 */
// Expo inlines EXPO_PUBLIC_* only for static `process.env.NAME` accesses.
const env = (v: string | undefined): string | undefined => (v && v.trim() ? v.trim() : undefined);

export const config = {
  /** Quran text (Tanzil Uthmani via Islamic Network). */
  textApiBase: env(process.env.EXPO_PUBLIC_TEXT_API) ?? 'https://api.alquran.cloud/v1',
  textEdition: 'quran-uthmani',
  /** Per-ayah recitation audio. */
  audioCdnBase: env(process.env.EXPO_PUBLIC_AUDIO_CDN) ?? 'https://cdn.islamic.network/quran/audio',
  audioBitrate: 128,
  /** Word-by-word meanings (Quran.com public API v4). */
  wordsApiBase: env(process.env.EXPO_PUBLIC_WORDS_API) ?? 'https://api.quran.com/api/v4',
  wordAudioBase: env(process.env.EXPO_PUBLIC_WORD_AUDIO) ?? 'https://audio.qurancdn.com',
  /** Speech-recognition service (see server/asr). Unset = self-check mode. */
  asrUrl: env(process.env.EXPO_PUBLIC_ASR_URL),
  asrApiKey: env(process.env.EXPO_PUBLIC_ASR_KEY),
  /** ggml Whisper model for on-device recognition (see server/asr/CONVERT.md). Unset = on-device mode hidden. */
  whisperModelUrl: env(process.env.EXPO_PUBLIC_WHISPER_MODEL_URL),
  whisperModelBytes: 148_000_000,
  /** Optional backend (accounts, sync, leaderboard, online sessions). Unset = local-only app. */
  supabaseUrl: env(process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: env(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),
  /** RevenueCat public SDK keys. Unset = local (simulated) purchases. */
  revenueCatIosKey: env(process.env.EXPO_PUBLIC_RC_IOS_KEY),
  revenueCatAndroidKey: env(process.env.EXPO_PUBLIC_RC_ANDROID_KEY),
  requestTimeoutMs: 15_000,
} as const;

export type AppConfig = typeof config;
