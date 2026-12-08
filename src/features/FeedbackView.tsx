import { Text, View } from 'react-native';
import { splitDisplayWords, type RecitationResult, type WordStatus } from '../core';
import { useT } from '../i18n';
import { Body, Card, ProgressBar, Row } from '../ui/components';
import { useTheme } from '../ui/theme';

export function FeedbackView({ result, expectedText }: { result: RecitationResult; expectedText: string }) {
  const t = useTheme();
  const s = useT();
  const legend: WordStatus[] = ['correct', 'close', 'wrong', 'missed', 'extra'];
  const words = splitDisplayWords(expectedText);
  const extras = result.words.filter((w) => w.status === 'extra' && w.heard);

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Body muted>{s.feedback.score}</Body>
        <Text style={{ fontSize: 36, fontWeight: '800', color: t.colors.primary }}>{result.score}</Text>
      </Row>
      <ProgressBar value={result.score / 100} />
      <Body>{s.feedback[result.grade]}</Body>
      {result.pace ? <Body muted>{s.feedback.pace[result.pace]}</Body> : null}
      {extras.length ? <Body muted>{`${s.feedback.extra}: ${extras.map((e) => e.heard).join('، ')}`}</Body> : null}
      <Row>
        {legend.map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.colors[k] }} />
            <Text style={{ color: t.colors.textMuted, fontSize: t.font.small }}>{`${s.feedback[k]} ${result.counts[k]}`}</Text>
          </View>
        ))}
      </Row>
      {result.melody !== undefined ? (
        <View style={{ gap: 4 }}>
          <Body muted>{`${s.feedback.melody}: ${result.melody}%`}</Body>
          <ProgressBar value={result.melody / 100} />
        </View>
      ) : null}
      {result.tajweed?.length ? (
        <View style={{ gap: 4 }}>
          <Body>{s.feedback.tajweed}</Body>
          {result.tajweed.every((h) => h.issue === 'ok') ? <Body muted>{s.feedback.tajweedOk}</Body> : null}
          {result.tajweed
            .filter((h) => h.issue !== 'ok')
            .map((h) => (
              <Text key={`${h.wordIndex}-${h.rule}`} style={{ color: t.colors.close, fontSize: t.font.small }}>
                {`• ${words[h.wordIndex] ?? ''} — ${s.feedback.rules[h.rule]}: ${s.feedback.tooShort}`}
              </Text>
            ))}
        </View>
      ) : null}
      <Body muted style={{ fontSize: t.font.small }}>{s.feedback.disclaimer}</Body>
    </Card>
  );
}
