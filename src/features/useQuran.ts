import { useQuery } from '@tanstack/react-query';
import type { SurahId } from '../core';
import { useServices } from '../container';

export function useSurahAyahs(id: SurahId) {
  const { quran } = useServices();
  return useQuery({ queryKey: ['surah', id], queryFn: () => quran.getSurahAyahs(id), staleTime: Infinity, gcTime: 30 * 60_000 });
}

export function useSurahWords(id: SurahId, enabled = true) {
  const { quran } = useServices();
  return useQuery({ queryKey: ['words', id], queryFn: () => quran.getSurahWords(id), staleTime: Infinity, enabled });
}
