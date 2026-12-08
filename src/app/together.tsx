import { useMemo, useReducer, useState } from 'react';
import { TextInput } from 'react-native';
import { createSession, currentTurn, leaderboard, parseKey, rangeRefs, reduceSession, toKey } from '../core';
import { useServices } from '../container';
import { RangePicker, type Range } from '../features/RangePicker';
import { RecitationPanel } from '../features/RecitationPanel';
import { useSurahAyahs } from '../features/useQuran';
import { useT } from '../i18n';
import { uid } from '../services/ids';
import { useSettings } from '../state/settings';
import { Body, Button, Card, Row, Screen, Title } from '../ui/components';
import { useTheme } from '../ui/theme';

/**
 * Local pass-the-phone mode. The same reducer can be driven by a realtime
 * transport (SessionTransport) for remote sessions.
 */
export default function TogetherScreen() {
  const s = useT();
  const t = useTheme();
  const { quran } = useServices();
  const reciterId = useSettings((st) => st.reciterId);
  const [range, setRange] = useState<Range>({ surah: 1, from: 1, to: 7 });
  const [name, setName] = useState('');
  const initial = useMemo(() => createSession(uid(), []), []);
  const [session, dispatch] = useReducer(reduceSession, initial);
  const live = session;
  const q = useSurahAyahs(range.surah);
  const turn = currentTurn(live);
  const player = turn ? live.participants.find((p) => p.id === turn.participantId) : undefined;
  const ayah = turn ? q.data?.[parseKey(turn.ayahKey).ayah - 1] : undefined;

  if (live.status === 'lobby') {
    return (
      <Screen>
        <Card>
          <Title>{s.together.players}</Title>
          {live.participants.map((p) => (
            <Row key={p.id} style={{ justifyContent: 'space-between' }}>
              <Body>{p.name}</Body>
              <Button kind="secondary" label="✕" onPress={() => dispatch({ type: 'leave', participantId: p.id })} />
            </Row>
          ))}
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={s.together.name}
            placeholderTextColor={t.colors.textMuted}
            style={{ backgroundColor: t.colors.surfaceAlt, color: t.colors.text, borderRadius: 10, padding: 10 }}
          />
          <Button
            kind="secondary"
            label={s.together.addPlayer}
            disabled={!name.trim()}
            onPress={() => {
              dispatch({ type: 'join', participant: { id: uid(), name: name.trim() } });
              setName('');
            }}
          />
        </Card>
        <RangePicker value={range} onChange={setRange} />
        <Button
          label={s.practice.start}
          disabled={!live.participants.length}
          onPress={() => {
            const queue = rangeRefs({ surah: range.surah, ayah: range.from }, { surah: range.surah, ayah: range.to }).map(toKey);
            dispatch({ type: 'setQueue', queue });
            dispatch({ type: 'start' });
          }}
        />
      </Screen>
    );
  }

  if (live.status === 'finished' || !turn) {
    return (
      <Screen>
        <Title>{s.together.finished}</Title>
        {leaderboard(live).map((r, idx) => (
          <Card key={r.participant.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Body>{`${idx + 1}. ${r.participant.name}`}</Body>
              <Body>{r.turns ? Math.round(r.total / r.turns) : 0}</Body>
            </Row>
          </Card>
        ))}
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>{`${s.practice.yourTurn}: ${player?.name ?? ''}`}</Title>
      {ayah ? (
        <RecitationPanel
          key={`${live.cursor}`}
          ayahKey={ayah.key}
          expectedText={ayah.text}
          referenceUrl={quran.audioUrl(ayah, reciterId)}
          mode="together"
          onScored={(score) => dispatch({ type: 'submit', score })}
        />
      ) : null}
      <Button kind="secondary" label={s.together.skip} onPress={() => dispatch({ type: 'skip' })} />
    </Screen>
  );
}
