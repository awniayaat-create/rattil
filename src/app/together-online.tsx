import { useMutation } from '@tanstack/react-query';
import { useEffect, useReducer, useState } from 'react';
import { TextInput } from 'react-native';
import {
  createSession,
  currentTurn,
  isSessionCode,
  leaderboard,
  parseKey,
  rangeRefs,
  reduceSession,
  toKey,
  type SessionEvent,
  type TogetherSession,
} from '../core';
import { useServices } from '../container';
import { RangePicker, type Range } from '../features/RangePicker';
import { RecitationPanel } from '../features/RecitationPanel';
import { useSurahAyahs } from '../features/useQuran';
import { useT } from '../i18n';
import type { OnlineSession } from '../services/backend';
import { useSettings } from '../state/settings';
import { Body, Button, Card, ErrorView, Row, Screen, Title } from '../ui/components';
import { useTheme } from '../ui/theme';

type Action = { type: 'reset'; session: TogetherSession } | { type: 'event'; event: SessionEvent };

function reducer(s: TogetherSession | null, a: Action): TogetherSession | null {
  if (a.type === 'reset') return a.session;
  return s ? reduceSession(s, a.event) : s;
}

/** Online "recite together": each participant on their own phone, synced through Supabase Realtime. */
export default function TogetherOnline() {
  const s = useT();
  const t = useTheme();
  const { backend, audio } = useServices();
  const reciterId = useSettings((st) => st.reciterId);
  const [range, setRange] = useState<Range>({ surah: 1, from: 1, to: 7 });
  const [code, setCode] = useState('');
  const [online, setOnline] = useState<OnlineSession | null>(null);
  const [me, setMe] = useState<{ id: string; name: string } | null>(null);
  const [state, dispatch] = useReducer(reducer, null);

  const surah = online ? parseKey(online.queue[0]!).surah : range.surah;
  const ayahs = useSurahAyahs(surah);

  const enter = useMutation({
    mutationFn: async (mode: 'create' | 'join') => {
      const user = await backend!.account.ensureSignedIn();
      const name = (await backend!.account.getDisplayName()) ?? 'قارئ';
      const session =
        mode === 'create'
          ? await backend!.together.create(rangeRefs({ surah: range.surah, ayah: range.from }, { surah: range.surah, ayah: range.to }).map(toKey))
          : await backend!.together.join(code);
      return { session, user: { id: user.id, name } };
    },
    onSuccess: ({ session, user }) => {
      dispatch({ type: 'reset', session: createSession(session.id, session.queue) });
      setMe(user);
      setOnline(session);
    },
  });

  // Subscribe to the event log, then announce ourselves.
  useEffect(() => {
    if (!backend || !online || !me) return;
    const unsubscribe = backend.together.subscribe(online.id, (event) => dispatch({ type: 'event', event }));
    void backend.together.publish(online.id, { type: 'join', participant: me });
    return unsubscribe;
  }, [backend, online, me]);

  const publish = (event: SessionEvent) => online && backend?.together.publish(online.id, event);

  if (!backend) {
    return (
      <Screen>
        <Body muted>{s.account.offline}</Body>
      </Screen>
    );
  }

  if (!online || !state || !me) {
    return (
      <Screen>
        <Title>{s.online.title}</Title>
        <RangePicker value={range} onChange={setRange} />
        <Button label={s.online.create} onPress={() => enter.mutate('create')} disabled={enter.isPending} />
        <Card>
          <TextInput
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            placeholder={s.online.code}
            placeholderTextColor={t.colors.textMuted}
            autoCapitalize="characters"
            maxLength={6}
            style={{ backgroundColor: t.colors.surfaceAlt, color: t.colors.text, borderRadius: 10, padding: 10, letterSpacing: 4, textAlign: 'center', fontSize: 20 }}
          />
          <Button kind="secondary" label={s.online.join} disabled={!isSessionCode(code) || enter.isPending} onPress={() => enter.mutate('join')} />
        </Card>
        {enter.isError ? <ErrorView /> : null}
      </Screen>
    );
  }

  const turn = currentTurn(state);
  const isHost = online.hostId === me.id;

  if (state.status === 'lobby') {
    return (
      <Screen>
        <Card>
          <Body muted>{s.online.share}</Body>
          <Title style={{ textAlign: 'center', letterSpacing: 6, fontSize: 32 }}>{online.code}</Title>
        </Card>
        <Title>{s.together.players}</Title>
        {state.participants.map((p) => (
          <Body key={p.id}>{`• ${p.name}${p.id === me.id ? ` (${s.account.you})` : ''}`}</Body>
        ))}
        {isHost ? <Button label={s.online.start} onPress={() => publish({ type: 'start' })} /> : <Body muted>{s.online.onlyHost}</Body>}
      </Screen>
    );
  }

  if (state.status === 'finished' || !turn) {
    return (
      <Screen>
        <Title>{s.together.finished}</Title>
        {leaderboard(state).map((r, i) => (
          <Card key={r.participant.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Body>{`${i + 1}. ${r.participant.name}`}</Body>
              <Body>{r.turns ? Math.round(r.total / r.turns) : 0}</Body>
            </Row>
          </Card>
        ))}
      </Screen>
    );
  }

  const current = state.participants.find((p) => p.id === turn.participantId);
  const ayah = ayahs.data?.[parseKey(turn.ayahKey).ayah - 1];
  const mine = turn.participantId === me.id;

  return (
    <Screen>
      <Title>{mine ? s.practice.yourTurn : `${s.online.waitingFor}: ${current?.name ?? ''}`}</Title>
      {ayah && mine ? (
        <RecitationPanel
          key={state.cursor}
          ayahKey={ayah.key}
          expectedText={ayah.text}
          referenceUrl={audio.resolve(ayah, reciterId)}
          mode="together"
          onScored={(score) => publish({ type: 'submit', score })}
        />
      ) : null}
      {ayah && !mine ? <Body muted>{`${s.common.ayah} ${ayah.ayah}`}</Body> : null}
      {mine || isHost ? <Button kind="secondary" label={s.together.skip} onPress={() => publish({ type: 'skip' })} /> : null}
    </Screen>
  );
}
