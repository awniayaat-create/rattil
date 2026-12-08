import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { getSurah, isValidRef, nextRef, prevRef, type AyahRef, type MaskLevel } from '../../../core';
import { useServices } from '../../../container';
import { RecitationPanel } from '../../../features/RecitationPanel';
import { useSurahAyahs } from '../../../features/useQuran';
import { useT } from '../../../i18n';
import { useSettings } from '../../../state/settings';
import { Body, Button, Chip, ErrorView, Loading, Row, Screen } from '../../../ui/components';

export default function ReciteScreen() {
  const params = useLocalSearchParams<{ surah: string; ayah: string }>();
  const ref: AyahRef = { surah: Number(params.surah), ayah: Number(params.ayah) };
  const s = useT();
  const { quran } = useServices();
  const reciterId = useSettings((st) => st.reciterId);
  const q = useSurahAyahs(isValidRef(ref) ? ref.surah : 1);
  const [mask, setMask] = useState<MaskLevel>(0);

  if (!isValidRef(ref)) return <ErrorView />;
  const surah = getSurah(ref.surah);
  const ayah = q.data?.[ref.ayah - 1];
  const go = (r: AyahRef | null) =>
    r && router.replace({ pathname: '/recite/[surah]/[ayah]', params: { surah: String(r.surah), ayah: String(r.ayah) } });

  return (
    <Screen>
      <Stack.Screen options={{ title: `${surah.nameAr} · ${ref.ayah}` }} />
      <Row>
        <Body muted>{s.practice.hide}</Body>
        {([0, 1, 2, 3] as const).map((m) => (
          <Chip key={m} label={['0', '½', '1', '∅'][m]!} selected={mask === m} onPress={() => setMask(m)} />
        ))}
      </Row>
      {q.isLoading ? <Loading /> : null}
      {q.isError ? <ErrorView onRetry={() => q.refetch()} /> : null}
      {ayah ? (
        <RecitationPanel
          key={ayah.key + mask}
          ayahKey={ayah.key}
          expectedText={ayah.text}
          referenceUrl={quran.audioUrl(ref, reciterId)}
          mode="recite"
          mask={mask}
        />
      ) : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Button kind="secondary" label="‹" onPress={() => go(prevRef(ref))} disabled={!prevRef(ref)} />
        <Button kind="secondary" label={s.practice.next} onPress={() => go(nextRef(ref))} disabled={!nextRef(ref)} />
      </Row>
    </Screen>
  );
}
