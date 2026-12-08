import { Text, View } from 'react-native';
import { getSurah, SURAHS } from '../core';
import { useT } from '../i18n';
import { Body, Button, Card, Row } from '../ui/components';
import { useTheme } from '../ui/theme';

export interface Range {
  surah: number;
  from: number;
  to: number;
}

function Stepper({ label, value, min, max, onChange, display }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; display?: string }) {
  const t = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Body muted>{label}</Body>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Button kind="secondary" label="−" onPress={() => onChange(Math.max(min, value - 1))} disabled={value <= min} />
        <Text style={{ color: t.colors.text, minWidth: 90, textAlign: 'center', fontWeight: '600' }}>{display ?? value}</Text>
        <Button kind="secondary" label="+" onPress={() => onChange(Math.min(max, value + 1))} disabled={value >= max} />
      </View>
    </Row>
  );
}

export function RangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const s = useT();
  const surah = getSurah(value.surah);
  return (
    <Card>
      <Body>{s.practice.pickRange}</Body>
      <Stepper
        label={s.common.surah}
        value={value.surah}
        min={1}
        max={SURAHS.length}
        display={`${surah.id}. ${surah.nameAr}`}
        onChange={(id) => {
          const n = getSurah(id).ayahCount;
          onChange({ surah: id, from: 1, to: Math.min(n, 10) });
        }}
      />
      <Stepper label={s.practice.from} value={value.from} min={1} max={value.to} onChange={(from) => onChange({ ...value, from })} />
      <Stepper label={s.practice.to} value={value.to} min={value.from} max={surah.ayahCount} onChange={(to) => onChange({ ...value, to })} />
    </Card>
  );
}
