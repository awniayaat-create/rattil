export type WordStatus = 'correct' | 'close' | 'wrong' | 'missed' | 'extra';

export interface WordFeedback {
  status: WordStatus;
  /** Index into the expected words, or -1 for an extra (inserted) word. */
  index: number;
  /** Expected word as displayed (Uthmani). Empty for extras. */
  expected: string;
  /** What the recogniser heard, if anything. */
  heard?: string;
  /** Position of the heard token(s) in the (meaningful) recogniser output. */
  heardIndex?: number;
  heardCount?: number;
}

export type Grade = 'excellent' | 'good' | 'fair' | 'retry';
export type Pace = 'fast' | 'balanced' | 'slow';

export interface RecitationResult {
  words: WordFeedback[];
  counts: Record<WordStatus, number>;
  /** 0..100 */
  score: number;
  /** 0..1 share of the expected words that were reached. */
  completion: number;
  grade: Grade;
  pace?: Pace;
  /** Tajweed length checks (needs word timings from the recogniser). */
  tajweed?: import('../tajweed').TajweedHint[];
  /** 0–100 melody similarity to the reference reciter (needs pitch tracks). */
  melody?: number;
}
