import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createServices, ServicesContext } from '../container';
import { useAutoSync } from '../features/useSync';
import { useT } from '../i18n';
import { useTheme } from '../ui/theme';

function SyncAgent() {
  useAutoSync();
  return null;
}

function RootStack() {
  const t = useTheme();
  const s = useT();
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.colors.bg },
          headerTintColor: t.colors.primary,
          headerTitleStyle: { color: t.colors.text },
          contentStyle: { backgroundColor: t.colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="surah/[id]" options={{ title: '' }} />
        <Stack.Screen name="recite/[surah]/[ayah]" options={{ title: s.practice.recite }} />
        <Stack.Screen name="next-ayah" options={{ title: s.practice.nextAyah }} />
        <Stack.Screen name="together" options={{ title: s.practice.together }} />
        <Stack.Screen name="settings" options={{ title: s.settings.title, presentation: 'modal' }} />
        <Stack.Screen name="account" options={{ title: s.account.title }} />
        <Stack.Screen name="together-online" options={{ title: s.online.title }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [services] = useState(createServices);
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  return (
    <SafeAreaProvider>
      <ServicesContext.Provider value={services}>
        <QueryClientProvider client={queryClient}>
          <SyncAgent />
          <RootStack />
        </QueryClientProvider>
      </ServicesContext.Provider>
    </SafeAreaProvider>
  );
}
