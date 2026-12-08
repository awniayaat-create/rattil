import { getLocales } from 'expo-localization';
import { useSettings } from '../state/settings';
import { ar, en, type Strings } from './strings';

export type Locale = 'ar' | 'en';

export function deviceLocale(): Locale {
  return getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en';
}

export function useLocale(): Locale {
  const pref = useSettings((s) => s.lang);
  return pref === 'system' ? deviceLocale() : pref;
}

export function useT(): Strings {
  return useLocale() === 'ar' ? ar : en;
}

export function useIsRTL(): boolean {
  return useLocale() === 'ar';
}

export type { Strings };
