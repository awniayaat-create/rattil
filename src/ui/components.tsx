import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsRTL, useT } from '../i18n';
import { useTheme } from './theme';

export function Screen({ children, scroll = true, style }: { children: ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const rtl = useIsRTL();
  const inner = [{ padding: t.space(4), gap: t.space(3), direction: rtl ? 'rtl' : 'ltr' } as ViewStyle, style];
  return (
    <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: t.colors.bg }}>
      {scroll ? <ScrollView contentContainerStyle={inner}>{children}</ScrollView> : <View style={[{ flex: 1 }, inner]}>{children}</View>}
    </SafeAreaView>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[{ color: t.colors.text, fontSize: t.font.title, fontWeight: '700' }, style]}>{children}</Text>;
}

export function Body({ children, muted, style, center, onPress }: { children: ReactNode; muted?: boolean; center?: boolean; style?: StyleProp<TextStyle>; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Text onPress={onPress} style={[{ color: muted ? t.colors.textMuted : t.colors.text, fontSize: t.font.body, lineHeight: 24, textAlign: center ? 'center' : undefined }, style]}>
      {children}
    </Text>
  );
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const s = [{ backgroundColor: t.colors.surface, borderRadius: t.radius.md, borderColor: t.colors.border, borderWidth: StyleSheet.hairlineWidth, padding: t.space(4), gap: t.space(2) }, style];
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  ) : (
    <View style={s}>{children}</View>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger';

export function Button({ label, onPress, kind = 'primary', disabled, icon }: { label: string; onPress: () => void; kind?: ButtonKind; disabled?: boolean; icon?: string }) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.colors.primary : kind === 'danger' ? t.colors.wrong : t.colors.surfaceAlt;
  const fg = kind === 'secondary' ? t.colors.text : t.colors.primaryText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, borderRadius: t.radius.lg, paddingVertical: t.space(3), paddingHorizontal: t.space(5), alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: t.space(2) })}
    >
      {icon ? <Text style={{ color: fg, fontSize: 18 }}>{icon}</Text> : null}
      <Text style={{ color: fg, fontSize: t.font.body, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 90, backgroundColor: t.colors.surfaceAlt, borderRadius: t.radius.md, padding: t.space(3), gap: 4 }}>
      <Text style={{ color: t.colors.primary, fontSize: 24, fontWeight: '800' }}>{value}</Text>
      <Text style={{ color: t.colors.textMuted, fontSize: t.font.small }}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const t = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height: 8, backgroundColor: t.colors.surfaceAlt, borderRadius: 4, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: t.colors.accent }} />
    </View>
  );
}

export function Loading() {
  const t = useTheme();
  const s = useT();
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 8 }}>
      <ActivityIndicator color={t.colors.primary} />
      <Body muted>{s.common.loading}</Body>
    </View>
  );
}

export function ErrorView({ onRetry }: { onRetry?: () => void }) {
  const s = useT();
  return (
    <Card>
      <Body>{s.common.error}</Body>
      {onRetry ? <Button kind="secondary" label={s.common.retry} onPress={onRetry} /> : null}
    </Card>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: selected ? t.colors.primary : t.colors.border, backgroundColor: selected ? t.colors.primary : 'transparent' }}
    >
      <Text style={{ color: selected ? t.colors.primaryText : t.colors.text, fontSize: t.font.small }}>{label}</Text>
    </Pressable>
  );
}

/** Ayah number in an ornamental-free, brand-consistent badge. */
export function AyahNumber({ n }: { n: number }) {
  const t = useTheme();
  return (
    <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: t.colors.text, fontSize: 12, fontWeight: '700' }}>{n}</Text>
    </View>
  );
}
