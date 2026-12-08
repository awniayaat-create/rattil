import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { getSurah, type Ayah } from '../../core';
import { useServices } from '../../container';
import { useAyahPlayer } from '../../features/audio';
import { DownloadBar } from '../../features/DownloadBar';
import { useSurahAyahs } from '../../features/useQuran';
import { useT } from '../../i18n';
import { useSettings } from '../../state/settings';
import { AyahNumber, Button, Card, ErrorView, Loading, Row } from '../../ui/components';
import { QuranText } from '../../ui/QuranText';
import { useTheme } from '../../ui/theme';

export default function SurahScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const surahId = Number(id);
  const surah = getSurah(surahId);
  const s = useT();
  const t = useTheme();
  const { audio } = useServices();
  const reciterId = useSettings((st) => st.reciterId);
  const q = useSurahAyahs(surahId);
  const [playing, setPlaying] = useState<Ayah | null>(null);
  const player = useAyahPlayer(playing ? audio.resolve(playing, reciterId) : null, { autoPlay: true });

  const toggle = (a: Ayah) => {
    if (playing?.key === a.key) return player.playing ? player.pause() : void player.play();
    setPlaying(a); // autoPlay starts it once the new source has loaded
  };

  return (
    <>
      <Stack.Screen options={{ title: `${surah.nameAr} · ${surah.nameEn}` }} />
      {q.isLoading ? <Loading /> : null}
      {q.isError ? <ErrorView onRetry={() => q.refetch()} /> : null}
      {q.data ? (
        <FlatList
          style={{ backgroundColor: t.colors.bg }}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          data={q.data}
          keyExtractor={(a) => a.key}
          initialNumToRender={8}
          ListHeaderComponent={
            <View style={{ gap: 10 }}>
              <DownloadBar surah={surahId} />
              {surahId !== 1 && surahId !== 9 ? (
                <Text style={{ textAlign: 'center', fontSize: 24, color: t.colors.text, marginBottom: 8 }}>{s.quran.basmala}</Text>
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <Card>
              <QuranText text={item.text} />
              <Row style={{ justifyContent: 'space-between' }}>
                <AyahNumber n={item.ayah} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button kind="secondary" icon={playing?.key === item.key && player.playing ? '⏸' : '▶︎'} label={s.practice.listen} onPress={() => toggle(item)} />
                  <Button
                    icon="🎙"
                    label={s.practice.record}
                    onPress={() => router.push({ pathname: '/recite/[surah]/[ayah]', params: { surah: String(item.surah), ayah: String(item.ayah) } })}
                  />
                </View>
              </Row>
            </Card>
          )}
        />
      ) : null}
    </>
  );
}
