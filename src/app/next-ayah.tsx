import { useMemo, useState } from 'react';
import { buildNextAyahQuiz, parseKey, seededRng, type NextAyahItem } from '../core';
import { useServices } from '../container';
import { useAyahPlayer } from '../features/audio';
import { RangePicker, type Range } from '../features/RangePicker';
import { RecitationPanel } from '../features/RecitationPanel';
import { useSurahAyahs } from '../features/useQuran';
import { useT } from '../i18n';
import { useSettings } from '../state/settings';
import { Body, Button, Card, ErrorView, Loading, ProgressBar, Screen, Title } from '../ui/components';
import { QuranText } from '../ui/QuranText';

const QUIZ_LENGTH = 5;

export default function NextAyahScreen() {
  const s = useT();
  const { quran } = useServices();
  const reciterId = useSettings((st) => st.reciterId);
  const [range, setRange] = useState<Range>({ surah: 67, from: 1, to: 10 });
  const [quiz, setQuiz] = useState<NextAyahItem[] | null>(null);
  const [i, setI] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const q = useSurahAyahs(range.surah);

  const item = quiz?.[i];
  const prompt = item ? q.data?.[parseKey(item.prompt).ayah - 1] : undefined;
  const answer = item ? q.data?.[parseKey(item.answer).ayah - 1] : undefined;
  const promptUrl = useMemo(() => (item ? quran.audioUrl(parseKey(item.prompt), reciterId) : null), [item, quran, reciterId]);
  const promptPlayer = useAyahPlayer(promptUrl, { autoPlay: true });

  const start = () => {
    setQuiz(buildNextAyahQuiz({ surah: range.surah, ayah: range.from }, { surah: range.surah, ayah: range.to }, QUIZ_LENGTH, seededRng(Date.now())));
    setI(0);
    setScores([]);
  };

  if (!quiz) {
    return (
      <Screen>
        <Body muted>{s.practice.nextAyahDesc}</Body>
        <RangePicker value={range} onChange={setRange} />
        <Button label={s.practice.start} onPress={start} disabled={range.to <= range.from} />
      </Screen>
    );
  }

  if (i >= quiz.length) {
    const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    return (
      <Screen>
        <Title>{`${s.feedback.score}: ${avg}`}</Title>
        <ProgressBar value={avg / 100} />
        <Button label={s.practice.retry} onPress={start} />
        <Button kind="secondary" label={s.common.done} onPress={() => setQuiz(null)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ProgressBar value={i / quiz.length} />
      {q.isLoading ? <Loading /> : null}
      {q.isError ? <ErrorView onRetry={() => q.refetch()} /> : null}
      {prompt && answer ? (
        <>
          <Card>
            <Body muted>{`${s.common.ayah} ${prompt.ayah}`}</Body>
            <QuranText text={prompt.text} size={20} />
            <Button kind="secondary" icon={promptPlayer.playing ? '⏸' : '▶︎'} label={s.practice.listen} onPress={promptPlayer.playing ? promptPlayer.pause : promptPlayer.play} />
          </Card>
          <Body center>{`${s.practice.yourTurn} — ${s.common.ayah} ${answer.ayah}`}</Body>
          <RecitationPanel
            key={answer.key}
            ayahKey={answer.key}
            expectedText={answer.text}
            referenceUrl={quran.audioUrl(answer, reciterId)}
            mode="next-ayah"
            mask={3}
            allowListen={false}
            onScored={(score) => setScores((x) => [...x, score])}
          />
          <Button kind="secondary" label={s.practice.next} onPress={() => setI(i + 1)} />
        </>
      ) : null}
    </Screen>
  );
}
