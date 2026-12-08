import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { isSessionCode } from '../core';
import { useServices } from '../container';
import { useT } from '../i18n';
import { Body, Button, Card, Chip, ErrorView, Loading, ProgressBar, Row, Screen, Title } from '../ui/components';
import { useTheme } from '../ui/theme';

/** Classes: teachers create and follow a class; students join one by code. */
export default function TeacherScreen() {
  const s = useT();
  const t = useTheme();
  const qc = useQueryClient();
  const { backend } = useServices();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const classes = useQuery({
    queryKey: ['classes'],
    enabled: !!backend,
    queryFn: async () => {
      await backend!.account.ensureSignedIn();
      return backend!.classes.list();
    },
  });
  const teaching = classes.data?.filter((c) => c.isTeacher) ?? [];
  const joined = classes.data?.filter((c) => !c.isTeacher) ?? [];
  const current = selected ?? teaching[0]?.id ?? null;

  const progress = useQuery({ queryKey: ['class-progress', current], enabled: !!backend && !!current, queryFn: () => backend!.classes.progress(current!) });
  const create = useMutation({ mutationFn: () => backend!.classes.create(name), onSuccess: (c) => { setName(''); setSelected(c.id); qc.invalidateQueries({ queryKey: ['classes'] }); } });
  const join = useMutation({ mutationFn: () => backend!.classes.join(code), onSuccess: () => { setCode(''); qc.invalidateQueries({ queryKey: ['classes'] }); } });
  const leave = useMutation({ mutationFn: (id: string) => backend!.classes.leave(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['classes'] }) });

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
      {classes.isLoading ? <Loading /> : null}
      {classes.isError ? <ErrorView onRetry={() => classes.refetch()} /> : null}

      <Title>{s.teacher.myClasses}</Title>
      <Row>
        {teaching.map((c) => (
          <Chip key={c.id} label={c.name} selected={current === c.id} onPress={() => setSelected(c.id)} />
        ))}
      </Row>
      <Card>
        <TextInput value={name} onChangeText={setName} placeholder={s.teacher.className} placeholderTextColor={t.colors.textMuted} maxLength={60} style={input} />
        <Button kind="secondary" label={s.teacher.create} disabled={!name.trim() || create.isPending} onPress={() => create.mutate()} />
      </Card>

      {current ? (
        <>
          <Card>
            <Body muted>{s.teacher.shareCode}</Body>
            <Title style={{ textAlign: 'center', letterSpacing: 6, fontSize: 28 }}>{teaching.find((c) => c.id === current)?.joinCode}</Title>
          </Card>
          {progress.isLoading ? <Loading /> : null}
          {progress.data?.length === 0 ? <Body muted>{s.teacher.noStudents}</Body> : null}
          {progress.data?.map((p) => (
            <Card key={p.studentId}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Body>{p.displayName}</Body>
                <Body muted>{p.lastActive ? new Date(p.lastActive).toLocaleDateString() : '—'}</Body>
              </Row>
              <Body muted>{`${s.teacher.attempts7d}: ${p.attempts7d} · ${s.progress.mastered}: ${p.masteredAyahs}`}</Body>
              {p.avgScore7d !== null ? <ProgressBar value={p.avgScore7d / 100} /> : null}
            </Card>
          ))}
        </>
      ) : null}

      <Title>{s.teacher.joinTitle}</Title>
      {joined.map((c) => (
        <Row key={c.id} style={{ justifyContent: 'space-between' }}>
          <Body>{c.name}</Body>
          <Button kind="secondary" label={s.teacher.leave} onPress={() => leave.mutate(c.id)} />
        </Row>
      ))}
      <Card>
        <Body muted>{s.teacher.joinDesc}</Body>
        <TextInput
          value={code}
          onChangeText={(v) => setCode(v.toUpperCase())}
          placeholder={s.online.code}
          placeholderTextColor={t.colors.textMuted}
          autoCapitalize="characters"
          maxLength={6}
          style={[input, { textAlign: 'center', letterSpacing: 4, fontSize: 18 }]}
        />
        <Button kind="secondary" label={s.teacher.join} disabled={!isSessionCode(code) || join.isPending} onPress={() => join.mutate()} />
        {join.isError ? <Body muted>{s.common.error}</Body> : null}
      </Card>
    </Screen>
  );
}
