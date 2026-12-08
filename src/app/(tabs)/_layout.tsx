import { Link } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { Text, type ColorValue } from 'react-native';
import { useT } from '../../i18n';
import { useTheme } from '../../ui/theme';

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 20 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  const t = useTheme();
  const s = useT();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: t.colors.bg },
        headerTitleStyle: { color: t.colors.text },
        tabBarStyle: { backgroundColor: t.colors.surface, borderTopColor: t.colors.border },
        tabBarActiveTintColor: t.colors.primary,
        tabBarInactiveTintColor: t.colors.textMuted,
        headerRight: () => (
          <Link href="/settings" accessibilityLabel={s.settings.title} style={{ paddingHorizontal: 16 }}>
            <Text style={{ fontSize: 20, color: t.colors.primary }}>⚙︎</Text>
          </Link>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: s.tabs.home, tabBarIcon: icon('⌂') }} />
      <Tabs.Screen name="quran" options={{ title: s.tabs.quran, tabBarIcon: icon('📖') }} />
      <Tabs.Screen name="practice" options={{ title: s.tabs.practice, tabBarIcon: icon('🎙') }} />
      <Tabs.Screen name="words" options={{ title: s.tabs.words, tabBarIcon: icon('✦') }} />
      <Tabs.Screen name="progress" options={{ title: s.tabs.progress, tabBarIcon: icon('▲') }} />
    </Tabs>
  );
}
