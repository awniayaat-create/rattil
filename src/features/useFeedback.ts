import { useMutation } from '@tanstack/react-query';
import { analyzeRecitation, canRequestFeedback, parseKey, type PracticeMode, type RecitationResult } from '../core';
import { useServices } from '../container';
import { SpeechUnavailableError } from '../services/speech';
import { useProgress } from '../state/progress';
import { useSettings } from '../state/settings';

export class FeedbackLimitError extends Error {
  constructor() {
    super('Daily free feedback limit reached');
    this.name = 'FeedbackLimitError';
  }
}

interface Args {
  audioUri: string;
  expectedText: string;
  ayahKey: string;
  mode: PracticeMode;
  userDurationSec?: number;
  referenceDurationSec?: number;
}

/**
 * Orchestrates: entitlement check → transcription → scoring → persistence.
 * Errors are typed so the UI can switch to self-check or the upgrade prompt.
 */
export function useRecitationFeedback() {
  const { speech, quran } = useServices();
  const reciterId = useSettings((s) => s.reciterId);
  const pro = useSettings((s) => s.pro);
  const { record, consumeFeedback, feedbackUsedToday } = useProgress.getState();

  return useMutation<RecitationResult, Error, Args>({
    mutationFn: async (a) => {
      if (speech.kind === 'self-check') throw new SpeechUnavailableError();
      if (!canRequestFeedback({ pro }, feedbackUsedToday())) throw new FeedbackLimitError();
      const tr = await speech.transcribe(a.audioUri, { hint: a.ayahKey, referenceUrl: quran.audioUrl(parseKey(a.ayahKey), reciterId) });
      consumeFeedback();
      const result = analyzeRecitation({
        expectedText: a.expectedText,
        transcript: tr.text,
        words: tr.words,
        pitch: tr.pitch,
        userDurationSec: a.userDurationSec ?? tr.durationSec,
        referenceDurationSec: a.referenceDurationSec,
      });
      record({ ayahKey: a.ayahKey, mode: a.mode, score: result.score, grade: result.grade });
      return result;
    },
  });
}
