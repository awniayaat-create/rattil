import { router } from 'expo-router';
import { Text } from 'react-native';
import { getSurah, isDue, parseKey, summarize } from '../../core';
import { useT } from '../../i18n';
import { localDay } from '../../services/ids';
import { useProgress } from '../../state/progress';
import { useSettings } from '../../state/settings';
import { Body, Button, Card, ProgressBar, Row, Screen, Stat, Title } from '../../ui/components';
import { useTheme } from '../../ui/theme';

export default function Home() {
  const s = useT();
  const t = useTheme();
  const attempts = useProgress((p) => p.attempts);
  const ayahCards = useProgress((p) => p.ayahCards);
  const goal = useSettings((st) => st.dailyGoal);
  const today = localDay();
  const sum = summarize(attempts, today);
  const last = attempts[attempts.length - 1];
  const due = Object.values(ayahCards).filter((c) => isDue(c, today));
  const ayahsToday = new Set(attempts.filter((a) => a.day === today).map((a) => a.ayahKey)).size;

  const openRecite = (key: string) => {
    const { surah, ayah } = parseKey(key);
    router.push({ pathname: '/recite/[surah]/[ayah]', params: { surah: String(surah), ayah: String(ayah) } });
  };

  return (
    <Screen>
      <Card style={{ backgroundColor: t.colors.primary }}>
        <Text style={{ color: t.colors.primaryText, fontSize: 28, fontWeight: '800' }}>{s.appName}</Text>
        <Text style={{ color: t.colors.primaryText, opacity: 0.85 }}>{s.tagline}</Text>
      </Card>

      <Row>
        <Stat label={s.home.streak} value={`${sum.streak} 🔥`} />
        <Stat label={s.home.ayahsToday} value={`${ayahsToday}/${goal}`} />
        <Stat label={s.progress.league} value={s.leagues[sum.league]} />
      </Row>

      <Card>
        <Body>{s.home.dailyGoal}</Body>
        <ProgressBar value={ayahsToday / Math.max(1, goal)} />
      </Card>

      {last ? (
        <Card onPress={() => openRecite(last.ayahKey)}>
          <Body muted>{s.home.continue}</Body>
          <Title>{`${getSurah(parseKey(last.ayahKey).surah).nameAr} · ${last.ayahKey}`}</Title>
        </Card>
      ) : null}

      {due.length ? (
        <Card onPress={() => openRecite(due[0]!.id)}>
          <Body muted>{s.home.reviewDue}</Body>
          <Title>{due.length}</Title>
        </Card>
      ) : null}

      <Title>{s.home.quickStart}</Title>
      <Button label={s.practice.recite} icon="🎙" onPress={() => openRecite('1:1')} />
      <Button kind="secondary" label={s.practice.nextAyah} icon="↪︎" onPress={() => router.push('/next-ayah')} />
      <Button kind="secondary" label={s.practice.together} icon="👥" onPress={() => router.push('/together')} />
    </Screen>
  );
}
