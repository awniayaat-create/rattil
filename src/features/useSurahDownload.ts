import { useCallback, useEffect, useRef, useState } from 'react';
import type { SurahId } from '../core';
import { useServices } from '../container';
import type { DownloadProgress } from '../services/audioLibrary';

/** Download state for one surah × reciter, with cancel support. Remount with a new `key` when either changes. */
export function useSurahDownload(surah: SurahId, reciterId: string) {
  const { audio } = useServices();
  const [progress, setProgress] = useState<DownloadProgress>(() => audio.surahStatus(surah, reciterId));
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  // Callers remount this hook (via `key`) when surah or reciter change.
  useEffect(() => () => ctrl.current?.abort(), []);

  const start = useCallback(async () => {
    ctrl.current?.abort();
    ctrl.current = new AbortController();
    setRunning(true);
    setError(null);
    try {
      await audio.downloadSurah(surah, reciterId, setProgress, ctrl.current.signal);
    } catch (e) {
      setError(e as Error);
    } finally {
      setRunning(false);
      setProgress(audio.surahStatus(surah, reciterId));
    }
  }, [audio, surah, reciterId]);

  const cancel = useCallback(() => ctrl.current?.abort(), []);
  const remove = useCallback(() => {
    audio.deleteSurah(surah, reciterId);
    setProgress(audio.surahStatus(surah, reciterId));
  }, [audio, surah, reciterId]);

  return { progress, running, error, start, cancel, remove, complete: progress.done === progress.total };
}
