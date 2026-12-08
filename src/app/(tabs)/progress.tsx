import { getSurah, parseKey, summarize } from '../../core';
import { router } from 'expo-router';
import { useServices } from '../../container';
import { useT } from '../../i18n';
import { localDay } from '../../services/ids';
import { useProgress } from '../../state/progress';
import { Body, Button, Card, ProgressBar, Row, Screen, Stat, Title } from '../../ui/components';

export default function ProgressScreen() {
  const s = useT();
  const attempts = useProgress((p) => p.attempts);
  const { backend } = useServices();
  const sum = summarize(attempts, localDay());
  const recent = attempts.slice(-20).reverse();

  return (
    <Screen>
      <Row>
        <Stat label={s.progress.avg} value={sum.averageScore} />
        <Stat label={s.progress.mastered} value={sum.masteredAyahs} />
        <Stat label={s.progress.attempts} value={sum.attempts} />
      </Row>
      <Row>
        <Stat label={s.home.streak} value={`${sum.streak} 🔥`} />
        <Stat label={s.progress.weeklyXp} value={sum.weeklyXp} />
        <Stat label={s.progress.league} value={s.leagues[sum.league]} />
      </Row>
      {backend ? <Button kind="secondary" icon="🏆" label={s.account.leaderboard} onPress={() => router.push('/account')} /> : null}
      <Title>{s.progress.history}</Title>
      {recent.length === 0 ? <Body muted>{s.progress.empty}</Body> : null}
      {recent.map((a) => (
        <Card key={a.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{`${getSurah(parseKey(a.ayahKey).surah).nameAr} · ${a.ayahKey}`}</Body>
            <Body>{a.score}</Body>
          </Row>
          <ProgressBar value={a.score / 100} />
        </Card>
      ))}
    </Screen>
  );
}
