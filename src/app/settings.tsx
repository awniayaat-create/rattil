import { Alert, Linking, Switch, Text } from 'react-native';
import { useState } from 'react';
import { FREE_DAILY_FEEDBACK, formatBytes, RECITERS } from '../core';
import { useServices } from '../container';
import { useT } from '../i18n';
import { cancelDailyReminder, scheduleDailyReminder } from '../services/reminders';
import { useProgress } from '../state/progress';
import { useSettings, type Lang, type ThemePref } from '../state/settings';
import { Body, Button, Card, Chip, Row, Screen, Title } from '../ui/components';
import { useTheme } from '../ui/theme';

export default function Settings() {
  const s = useT();
  const t = useTheme();
  const st = useSettings();
  const reset = useProgress((p) => p.reset);
  const { audio } = useServices();
  const [bytes, setBytes] = useState(() => audio.totalBytes());

  const toggleReminder = async (enabled: boolean) => {
    if (enabled) {
      const ok = await scheduleDailyReminder(st.reminder.hour, st.reminder.minute, s.appName, s.settings.reminderBody);
      st.set({ reminder: { ...st.reminder, enabled: ok } });
    } else {
      await cancelDailyReminder();
      st.set({ reminder: { ...st.reminder, enabled: false } });
    }
  };

  return (
    <Screen>
      <Card style={{ borderColor: t.colors.accent, borderWidth: 1 }}>
        <Text style={{ color: t.colors.accent, fontWeight: '800', fontSize: 18 }}>{s.settings.pro}</Text>
        <Body muted>{s.settings.proDesc}</Body>
        <Body muted>{`Free: ${FREE_DAILY_FEEDBACK}/day`}</Body>
        {st.pro ? <Body>{s.settings.active}</Body> : <Button label={s.settings.subscribe} onPress={() => st.set({ pro: true })} />}
      </Card>

      <Card>
        <Title style={{ fontSize: 16 }}>{s.settings.reciter}</Title>
        <Row>
          {RECITERS.map((r) => (
            <Chip
              key={r.id}
              label={`${r.nameAr}${r.pro && !st.pro ? ' 🔒' : ''}`}
              selected={st.reciterId === r.id}
              onPress={() => (r.pro && !st.pro ? undefined : st.set({ reciterId: r.id }))}
            />
          ))}
        </Row>
      </Card>

      <Card>
        <Title style={{ fontSize: 16 }}>{s.settings.language}</Title>
        <Row>
          {(['system', 'ar', 'en'] as Lang[]).map((l) => (
            <Chip key={l} label={l === 'system' ? s.settings.system : l === 'ar' ? 'العربية' : 'English'} selected={st.lang === l} onPress={() => st.set({ lang: l })} />
          ))}
        </Row>
        <Title style={{ fontSize: 16 }}>{s.settings.theme}</Title>
        <Row>
          {(['system', 'light', 'dark'] as ThemePref[]).map((th) => (
            <Chip key={th} label={s.settings[th]} selected={st.theme === th} onPress={() => st.set({ theme: th })} />
          ))}
        </Row>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body>{s.settings.reminder}</Body>
          <Switch value={st.reminder.enabled} onValueChange={toggleReminder} />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body>{s.settings.goal}</Body>
          <Row>
            {[3, 5, 10, 20].map((g) => (
              <Chip key={g} label={String(g)} selected={st.dailyGoal === g} onPress={() => st.set({ dailyGoal: g })} />
            ))}
          </Row>
        </Row>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body>{s.settings.autoStop}</Body>
          <Switch value={st.autoStop} onValueChange={(v) => st.set({ autoStop: v })} />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body>{`${s.settings.downloads}: ${formatBytes(bytes)}`}</Body>
          <Button
            kind="secondary"
            label={s.settings.deleteDownloads}
            disabled={bytes === 0}
            onPress={() => {
              audio.deleteAll();
              setBytes(audio.totalBytes());
            }}
          />
        </Row>
      </Card>

      <Card>
        <Title style={{ fontSize: 16 }}>{s.settings.sources}</Title>
        <Body muted onPress={() => Linking.openURL('https://tanzil.net')}>Quran text: Tanzil Project (tanzil.net) via alquran.cloud</Body>
        <Body muted onPress={() => Linking.openURL('https://alquran.cloud/cdn')}>Recitations: Islamic Network CDN</Body>
        <Body muted onPress={() => Linking.openURL('https://quran.com')}>Word-by-word: Quran.com</Body>
      </Card>

      <Button
        kind="danger"
        label={s.settings.reset}
        onPress={() => Alert.alert(s.settings.reset, '', [{ text: s.common.cancel, style: 'cancel' }, { text: s.common.done, style: 'destructive', onPress: reset }])}
      />
    </Screen>
  );
}
