import { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { getSurah, seededRng, shuffle, SURAHS, type Word } from '../../core';
import { useAyahPlayer } from '../../features/audio';
import { useSurahWords } from '../../features/useQuran';
import { useT } from '../../i18n';
import { useProgress } from '../../state/progress';
import { Body, Button, Card, Chip, ErrorView, Loading, Row, Screen, Stat, Title } from '../../ui/components';
import { useTheme } from '../../ui/theme';

const SHORT_SURAHS = SURAHS.filter((x) => x.id === 1 || x.id >= 78).map((x) => x.id);

function wordId(w: Word) {
  return `${w.ayahKey}:${w.position}`;
}

/** Vocabulary: word cards with audio + a multiple-choice meaning quiz backed by SM-2. */
export default function Words() {
  const s = useT();
  const t = useTheme();
  const [surahId, setSurahId] = useState(1);
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const q = useSurahWords(surahId);
  const wordCards = useProgress((p) => p.wordCards);
  const reviewWord = useProgress((p) => p.reviewWord);

  const learned = Object.values(wordCards).filter((c) => c.reps >= 2).length;

  const question = useMemo(() => {
    const words = (q.data ?? []).filter((w) => w.translation);
    if (words.length < 4) return null;
    const rng = seededRng(surahId * 1000 + round);
    // Prefer words not yet learned.
    const pool = words.filter((w) => (wordCards[wordId(w)]?.reps ?? 0) < 2);
    const target = shuffle(pool.length ? pool : words, rng)[0]!;
    const distractors = shuffle(
      words.filter((w) => w.translation !== target.translation),
      rng,
    )
      .map((w) => w.translation!)
      .filter((v, i, a) => a.indexOf(v) === i)
      .slice(0, 3);
    return { target, options: shuffle([target.translation!, ...distractors], rng) };
    // wordCards intentionally excluded: a question must not change while answering.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, surahId, round]);

  const audio = useAyahPlayer(question?.target.audioUrl ?? null);

  const answer = (opt: string) => {
    if (!question || picked) return;
    setPicked(opt);
    reviewWord(wordId(question.target), opt === question.target.translation ? 4 : 1);
  };

  return (
    <Screen>
      <Row>
        <Stat label={s.words.learned} value={learned} />
      </Row>
      <Body muted>{s.words.pickSurah}</Body>
      <Row>
        {SHORT_SURAHS.slice(0, 14).map((id) => (
          <Chip key={id} label={getSurah(id).nameAr} selected={surahId === id} onPress={() => { setSurahId(id); setPicked(null); }} />
        ))}
      </Row>
      {q.isLoading ? <Loading /> : null}
      {q.isError ? <ErrorView onRetry={() => q.refetch()} /> : null}
      {question ? (
        <Card>
          <Body muted>{s.words.whatMeans}</Body>
          <Text style={{ fontSize: 40, textAlign: 'center', color: t.colors.text, writingDirection: 'rtl' }}>{question.target.text}</Text>
          {question.target.transliteration ? <Body muted center>{question.target.transliteration}</Body> : null}
          {question.target.audioUrl ? <Button kind="secondary" icon="🔊" label={s.practice.listen} onPress={audio.play} /> : null}
          {question.options.map((opt) => {
            const isRight = opt === question.target.translation;
            const kind = picked ? (isRight ? 'primary' : opt === picked ? 'danger' : 'secondary') : 'secondary';
            return <Button key={opt} kind={kind} label={opt} onPress={() => answer(opt)} />;
          })}
          {picked ? (
            <>
              <Title style={{ fontSize: 16 }}>{picked === question.target.translation ? s.words.correct : `${s.words.wrong} ${question.target.translation}`}</Title>
              <Button label={s.practice.next} onPress={() => { setPicked(null); setRound((r) => r + 1); }} />
            </>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
