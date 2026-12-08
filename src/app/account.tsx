import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { useServices } from '../container';
import { useSyncNow } from '../features/useSync';
import { useT } from '../i18n';
import { Body, Button, Card, ErrorView, Loading, Row, Screen, Title } from '../ui/components';
import { useTheme } from '../ui/theme';

export default function AccountScreen() {
  const s = useT();
  const t = useTheme();
  const { backend } = useServices();
  const sync = useSyncNow();
  const [nameDraft, setName] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [linkSent, setLinkSent] = useState(false);

  const profile = useQuery({
    queryKey: ['profile'],
    enabled: !!backend,
    queryFn: async () => {
      const user = await backend!.account.ensureSignedIn();
      return { user, name: (await backend!.account.getDisplayName()) ?? '' };
    },
  });
  const board = useQuery({ queryKey: ['leaderboard'], enabled: !!backend && profile.isSuccess, queryFn: () => backend!.sync.leaderboard(50) });

  const name = nameDraft ?? profile.data?.name ?? '';

  if (!backend) {
    return (
      <Screen>
        <Body muted>{s.account.offline}</Body>
      </Screen>
    );
  }

  const input = { backgroundColor: t.colors.surfaceAlt, color: t.colors.text, borderRadius: 10, padding: 10 } as const;

  return (
    <Screen>
      {profile.isLoading ? <Loading /> : null}
      {profile.isError ? <ErrorView onRetry={() => profile.refetch()} /> : null}
      {profile.data ? (
        <Card>
          <Body muted>{s.account.name}</Body>
          <TextInput value={name} onChangeText={setName} maxLength={40} style={input} />
          <Button label={s.account.save} disabled={!name.trim()} onPress={() => backend.account.setDisplayName(name).then(() => board.refetch())} />
          {profile.data.user.is_anonymous ? (
            <>
              <Body muted>{s.account.linkEmail}</Body>
              <TextInput value={email} onChangeText={setEmail} placeholder={s.account.email} placeholderTextColor={t.colors.textMuted} keyboardType="email-address" autoCapitalize="none" style={input} />
              <Button
                kind="secondary"
                label={s.account.save}
                disabled={!/^\S+@\S+\.\S+$/.test(email)}
                onPress={() => backend.account.linkEmail(email.trim()).then(() => setLinkSent(true))}
              />
              {linkSent ? <Body muted>{s.account.linkSent}</Body> : null}
            </>
          ) : (
            <Body muted>{profile.data.user.email}</Body>
          )}
          <Row style={{ justifyContent: 'space-between' }}>
            <Button kind="secondary" label={sync.isPending ? '…' : s.account.sync} onPress={() => sync.mutate()} disabled={sync.isPending} />
            {sync.isSuccess ? <Body muted>{`✓ ${s.account.synced}`}</Body> : null}
          </Row>
        </Card>
      ) : null}

      <Title>{s.account.leaderboard}</Title>
      {board.isLoading ? <Loading /> : null}
      {board.data?.map((r, i) => (
        <Card key={r.userId} style={r.isMe ? { borderColor: t.colors.accent, borderWidth: 1 } : undefined}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{`${i + 1}. ${r.displayName}${r.isMe ? ` (${s.account.you})` : ''}`}</Body>
            <Body>{`${r.xp} XP`}</Body>
          </Row>
        </Card>
      ))}

      {profile.data && !profile.data.user.is_anonymous ? (
        <Button kind="secondary" label={s.account.signOut} onPress={() => backend.account.signOut().then(() => profile.refetch())} />
      ) : null}
    </Screen>
  );
}
