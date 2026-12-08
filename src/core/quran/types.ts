export type SurahId = number; // 1..114

export interface Surah {
  id: SurahId;
  nameAr: string;
  nameEn: string;
  ayahCount: number;
  revelation: 'meccan' | 'medinan';
  /** Global (1..6236) number of this surah's first ayah. */
  firstGlobalAyah: number;
}

/** A stable, serialisable ayah reference, e.g. "2:255". */
export type AyahKey = `${number}:${number}`;

export interface AyahRef {
  surah: SurahId;
  ayah: number;
}

export interface Ayah extends AyahRef {
  key: AyahKey;
  global: number;
  /** Uthmani script, exactly as published by the source (never altered). */
  text: string;
  page?: number;
  juz?: number;
}

export interface Word {
  ayahKey: AyahKey;
  position: number; // 1-based within the ayah
  text: string; // Uthmani
  translation?: string;
  transliteration?: string;
  audioUrl?: string;
}

export interface Reciter {
  id: string; // edition identifier on the audio CDN
  nameAr: string;
  nameEn: string;
  style: 'murattal' | 'mujawwad';
  pro?: boolean;
}
