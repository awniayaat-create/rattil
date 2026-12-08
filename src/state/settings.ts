import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_RECITER_ID } from '../core';

export type Lang = 'ar' | 'en' | 'system';
export type ThemePref = 'light' | 'dark' | 'system';
export type AsrMode = 'auto' | 'on-device' | 'server';

interface SettingsState {
  reciterId: string;
  lang: Lang;
  theme: ThemePref;
  showTranslation: boolean;
  dailyGoal: number; // ayahs per day
  /** Stop recording automatically after the reciter finishes (VAD). */
  autoStop: boolean;
  /** Where speech recognition runs. 'auto' = on-device when the model is installed, else server. */
  asrMode: AsrMode;
  reminder: { enabled: boolean; hour: number; minute: number };
  /** Dev/local entitlement flag — replaced by the billing provider in production. */
  pro: boolean;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      reciterId: DEFAULT_RECITER_ID,
      lang: 'system',
      theme: 'system',
      showTranslation: true,
      dailyGoal: 5,
      autoStop: true,
      asrMode: 'auto',
      reminder: { enabled: false, hour: 20, minute: 0 },
      pro: false,
      set: (patch) => set(patch),
    }),
    { name: 'rattil.settings', version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
