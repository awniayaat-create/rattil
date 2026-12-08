import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  mergeAttempts,
  newCard,
  qualityFromScore,
  review,
  type AttemptRecord,
  type Quality,
  type ReviewCard,
} from '../core';
import { localDay, uid } from '../services/ids';

const MAX_ATTEMPTS = 5000; // keep storage bounded

interface ProgressState {
  attempts: AttemptRecord[];
  ayahCards: Record<string, ReviewCard>;
  wordCards: Record<string, ReviewCard>;
  feedbackUsage: { day: string; count: number };
  /** Attempt ids confirmed by the backend, and the newest remote attempt time seen. */
  syncedIds: string[];
  lastPullAt: number;
  applySync: (pushedIds: string[], remote: AttemptRecord[]) => void;
  record: (a: Omit<AttemptRecord, 'id' | 'day' | 'at'>) => AttemptRecord;
  reviewWord: (wordId: string, q: Quality) => void;
  consumeFeedback: () => void;
  feedbackUsedToday: () => number;
  reset: () => void;
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      attempts: [],
      ayahCards: {},
      wordCards: {},
      feedbackUsage: { day: localDay(), count: 0 },
      syncedIds: [],
      lastPullAt: 0,
      applySync: (pushedIds, remote) =>
        set((s) => {
          const merged = mergeAttempts(s.attempts, remote).slice(-MAX_ATTEMPTS);
          const keep = new Set(merged.map((a) => a.id));
          const synced = new Set([...s.syncedIds, ...pushedIds, ...remote.map((a) => a.id)]);
          return {
            attempts: merged,
            syncedIds: [...synced].filter((id) => keep.has(id)),
            lastPullAt: Math.max(s.lastPullAt, ...remote.map((a) => a.at)),
          };
        }),
      record: (a) => {
        const day = localDay();
        const rec: AttemptRecord = { ...a, id: uid(), day, at: Date.now() };
        const prevCard = get().ayahCards[a.ayahKey] ?? newCard(a.ayahKey, day);
        set((s) => ({
          attempts: [...s.attempts, rec].slice(-MAX_ATTEMPTS),
          ayahCards: { ...s.ayahCards, [a.ayahKey]: review(prevCard, qualityFromScore(a.score), day) },
        }));
        return rec;
      },
      reviewWord: (wordId, q) => {
        const day = localDay();
        const prev = get().wordCards[wordId] ?? newCard(wordId, day);
        set((s) => ({ wordCards: { ...s.wordCards, [wordId]: review(prev, q, day) } }));
      },
      consumeFeedback: () => {
        const day = localDay();
        set((s) => ({ feedbackUsage: { day, count: s.feedbackUsage.day === day ? s.feedbackUsage.count + 1 : 1 } }));
      },
      feedbackUsedToday: () => {
        const u = get().feedbackUsage;
        return u.day === localDay() ? u.count : 0;
      },
      reset: () => set({ attempts: [], ayahCards: {}, wordCards: {}, feedbackUsage: { day: localDay(), count: 0 }, syncedIds: [], lastPullAt: 0 }),
    }),
    { name: 'rattil.progress', version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
