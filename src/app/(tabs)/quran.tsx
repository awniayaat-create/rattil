import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { SURAHS, normalizeArabic } from '../../core';
import { useT } from '../../i18n';
import { Card } from '../../ui/components';
import { useTheme } from '../../ui/theme';

export default function QuranIndex() {
  const s = useT();
  const t = useTheme();
  const [q, setQ] = useState('');
  const data = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return SURAHS;
    const ar = normalizeArabic(needle);
    return SURAHS.filter((x) => String(x.id) === needle || x.nameEn.toLowerCase().includes(needle) || (ar && normalizeArabic(x.nameAr).includes(ar)));
  }, [q]);

  return (
    <FlatList
      style={{ backgroundColor: t.colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 8 }}
      data={data}
      keyExtractor={(x) => String(x.id)}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={s.quran.search}
          placeholderTextColor={t.colors.textMuted}
          style={{ backgroundColor: t.colors.surface, color: t.colors.text, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: t.colors.border, marginBottom: 8 }}
        />
      }
      renderItem={({ item }) => (
        <Card onPress={() => router.push({ pathname: '/surah/[id]', params: { id: String(item.id) } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ color: t.colors.accent, fontWeight: '800', width: 32, textAlign: 'center' }}>{item.id}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.colors.text, fontWeight: '600' }}>{item.nameEn}</Text>
            <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>{`${item.ayahCount} ${s.quran.ayahs} · ${s.quran[item.revelation]}`}</Text>
          </View>
          <Text style={{ color: t.colors.text, fontSize: 22 }}>{item.nameAr}</Text>
        </Card>
      )}
    />
  );
}
