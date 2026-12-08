import { Text, View } from 'react-native';
import { splitDisplayWords, type WordFeedback, type WordStatus } from '../core';
import { useTheme } from './theme';

interface Props {
  text: string;
  /** Per-word feedback colouring (after scoring). */
  feedback?: readonly WordFeedback[];
  /** Per-word visibility (memorisation masking). */
  visible?: readonly boolean[];
  /** Live-follow highlight: words up to this index are marked as reached. */
  reachedIndex?: number;
  size?: number;
  onWordPress?: (index: number) => void;
}

/**
 * Renders an ayah word-by-word (RTL) so individual words can be coloured,
 * hidden or tapped. The Uthmani text itself is never modified.
 */
export function QuranText({ text, feedback, visible, reachedIndex = -1, size, onWordPress }: Props) {
  const t = useTheme();
  const words = splitDisplayWords(text);
  const statusByIndex = new Map<number, WordStatus>();
  feedback?.forEach((f) => f.index >= 0 && statusByIndex.set(f.index, f.status));
  const colorFor = (s?: WordStatus) => (s ? t.colors[s] : t.colors.text);

  return (
    <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-start' }}>
      {words.map((w, i) => {
        const hidden = visible ? !visible[i] : false;
        const status = statusByIndex.get(i);
        return (
          <Text
            key={i}
            onPress={onWordPress ? () => onWordPress(i) : undefined}
            accessibilityLabel={hidden ? '…' : w}
            style={{
              fontSize: size ?? t.font.quran,
              lineHeight: (size ?? t.font.quran) * 1.9,
              writingDirection: 'rtl',
              color: hidden ? 'transparent' : colorFor(status),
              backgroundColor: hidden ? t.colors.surfaceAlt : i <= reachedIndex ? t.colors.surfaceAlt : undefined,
              borderRadius: 6,
              textDecorationLine: status === 'missed' ? 'line-through' : 'none',
            }}
          >
            {w}
          </Text>
        );
      })}
    </View>
  );
}
