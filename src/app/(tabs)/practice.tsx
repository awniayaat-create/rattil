import { router } from 'expo-router';
import { Text } from 'react-native';
import { useServices } from '../../container';
import { useT } from '../../i18n';
import { Body, Card, Screen } from '../../ui/components';
import { useTheme } from '../../ui/theme';

export default function Practice() {
  const s = useT();
  const t = useTheme();
  const { backend } = useServices();
  const modes = [
    { icon: '🎙', title: s.practice.recite, desc: s.practice.reciteDesc, go: () => router.push('/quran') },
    { icon: '↪︎', title: s.practice.nextAyah, desc: s.practice.nextAyahDesc, go: () => router.push('/next-ayah') },
    { icon: '👥', title: s.practice.together, desc: s.practice.togetherDesc, go: () => router.push('/together') },
    ...(backend ? [{ icon: '🌐', title: s.online.title, desc: s.online.share, go: () => router.push('/together-online') }] : []),
  ];
  return (
    <Screen>
      {modes.map((m) => (
        <Card key={m.title} onPress={m.go}>
          <Text style={{ fontSize: 28 }}>{m.icon}</Text>
          <Text style={{ color: t.colors.text, fontSize: 18, fontWeight: '700' }}>{m.title}</Text>
          <Body muted>{m.desc}</Body>
        </Card>
      ))}
    </Screen>
  );
}
