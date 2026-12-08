import type { Reciter } from './types';

/**
 * Reference reciters. Ids are audio edition identifiers served per-ayah by
 * the Islamic Network CDN (https://alquran.cloud/cdn). Recitations remain the
 * copyright of their reciters — see docs/DATA_SOURCES.md before shipping
 * commercially.
 */
export const RECITERS: readonly Reciter[] = [
  { id: 'ar.alafasy', nameAr: 'مشاري راشد العفاسي', nameEn: 'Mishary Alafasy', style: 'murattal' },
  { id: 'ar.husary', nameAr: 'محمود خليل الحصري', nameEn: 'Mahmoud Al-Husary', style: 'murattal' },
  { id: 'ar.minshawi', nameAr: 'محمد صديق المنشاوي', nameEn: 'Al-Minshawi', style: 'murattal' },
  { id: 'ar.abdulbasitmurattal', nameAr: 'عبد الباسط عبد الصمد', nameEn: 'Abdul Basit', style: 'murattal', pro: true },
  { id: 'ar.minshawimujawwad', nameAr: 'المنشاوي (مجوّد)', nameEn: 'Al-Minshawi (Mujawwad)', style: 'mujawwad', pro: true },
  { id: 'ar.husarymujawwad', nameAr: 'الحصري (مجوّد)', nameEn: 'Al-Husary (Mujawwad)', style: 'mujawwad', pro: true },
];

export const DEFAULT_RECITER_ID = 'ar.alafasy';

export function findReciter(id: string): Reciter {
  return RECITERS.find((r) => r.id === id) ?? RECITERS[0]!;
}
