import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import type { MaskLevel, PracticeMode, RecitationResult } from '../core';
import { visibilityMask, splitDisplayWords } from '../core';
import { useT } from '../i18n';
import { SpeechUnavailableError } from '../services/speech';
import { useProgress } from '../state/progress';
import { useSettings } from '../state/settings';
import { Body, Button, Card, Row } from '../ui/components';
import { QuranText } from '../ui/QuranText';
import { useTheme } from '../ui/theme';
import { useAyahPlayer, useRecitationRecorder } from './audio';
import { FeedbackView } from './FeedbackView';
import { FeedbackLimitError, useRecitationFeedback } from './useFeedback';

interface Props {
  ayahKey: string;
  expectedText: string;
  referenceUrl: string;
  mode: PracticeMode;
  /** Memorisation masking; hidden text is revealed once feedback arrives. */
  mask?: MaskLevel;
  /** Hide the "listen" button (e.g. Next-Ayah answer must come from memory). */
  allowListen?: boolean;
  onScored?: (score: number) => void;
}

/**
 * The core practice loop shared by every mode:
 * listen → record → transcribe → word-level feedback (or self-check fallback).
 */
export function RecitationPanel({ ayahKey, expectedText, referenceUrl, mode, mask = 0, allowListen = true, onScored }: Props) {
  const s = useT();
  const t = useTheme();
  const player = useAyahPlayer(referenceUrl);
  const autoStop = useSettings((st) => st.autoStop);
  const stopRef = useRef<() => void>(() => undefined);
  const rec = useRecitationRecorder({ onSilence: autoStop ? () => stopRef.current() : undefined });
  const feedback = useRecitationFeedback();
  const recordAttempt = useProgress((st) => st.record);
  const [result, setResult] = useState<RecitationResult | null>(null);
  const [selfCheck, setSelfCheck] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const wordCount = splitDisplayWords(expectedText).length;
  const visible = result || revealed ? undefined : visibilityMask(wordCount, mask);

  const onRecord = async () => {
    setResult(null);
    setSelfCheck(false);
    feedback.reset();
    player.pause();
    if (await rec.start()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  };

  const onStop = async () => {
    if (rec.phase !== 'recording') return; // manual stop and auto-stop may race
    const { uri, durationSec } = await rec.stop();
    if (!uri) return;
    feedback.mutate(
      { audioUri: uri, expectedText, ayahKey, mode, userDurationSec: durationSec, referenceDurationSec: player.durationSec },
      {
        onSuccess: (r) => {
          setResult(r);
          onScored?.(r.score);
          Haptics.notificationAsync(r.score >= 80 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
        },
        onError: (e) => {
          if (e instanceof SpeechUnavailableError) {
            setSelfCheck(true);
            setRevealed(true);
          }
        },
      },
    );
  };

  useEffect(() => {
    stopRef.current = () => void onStop();
  });

  const selfGrade = (score: number) => {
    recordAttempt({ ayahKey, mode, score, grade: score >= 95 ? 'excellent' : score >= 80 ? 'good' : 'fair' });
    setSelfCheck(false);
    onScored?.(score);
  };

  return (
    <>
      <Card>
        <QuranText text={expectedText} visible={visible} feedback={result?.words} />
        {mask > 0 && !revealed && !result ? <Button kind="secondary" label={s.practice.reveal} onPress={() => setRevealed(true)} /> : null}
      </Card>

      <Row style={{ justifyContent: 'center' }}>
        {allowListen ? (
          <Button kind="secondary" icon={player.playing ? '⏸' : '▶︎'} label={s.practice.listen} onPress={player.playing ? player.pause : player.play} />
        ) : null}
        {rec.phase === 'recording' ? (
          <Button kind="danger" icon="■" label={`${s.practice.stop} · ${rec.elapsedSec.toFixed(0)}s`} onPress={onStop} />
        ) : (
          <Button icon="●" label={result ? s.practice.retry : s.practice.record} onPress={onRecord} disabled={feedback.isPending} />
        )}
      </Row>

      {rec.phase === 'denied' ? <Body muted center>{s.practice.micDenied}</Body> : null}
      {feedback.isPending ? <Body muted center>{s.practice.analyzing}</Body> : null}
      {feedback.error instanceof FeedbackLimitError ? (
        <Card>
          <Text style={{ color: t.colors.accent, fontWeight: '700' }}>{s.settings.pro}</Text>
          <Body>{s.practice.limitReached}</Body>
        </Card>
      ) : null}
      {feedback.error && !(feedback.error instanceof FeedbackLimitError) && !(feedback.error instanceof SpeechUnavailableError) ? (
        <Body muted center>{s.common.error}</Body>
      ) : null}

      {selfCheck ? (
        <Card>
          <Body muted>{s.practice.selfCheck}</Body>
          <Row style={{ justifyContent: 'center' }}>
            <Button label={s.practice.selfGrade.perfect} onPress={() => selfGrade(100)} />
            <Button kind="secondary" label={s.practice.selfGrade.minor} onPress={() => selfGrade(80)} />
            <Button kind="secondary" label={s.practice.selfGrade.major} onPress={() => selfGrade(50)} />
          </Row>
        </Card>
      ) : null}

      {result ? <FeedbackView result={result} expectedText={expectedText} /> : null}
    </>
  );
}
