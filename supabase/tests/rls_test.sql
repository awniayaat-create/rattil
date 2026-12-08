-- Behavioural checks for RLS and RPCs. Run: psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.local');

-- the trigger created profiles
do $$ begin
  if (select count(*) from public.profiles) < 2 then raise exception 'profiles trigger did not run'; end if;
end $$;

set local role authenticated;

-- ── user A ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
update public.profiles set display_name = 'Aisha' where id = auth.uid();
insert into public.attempts (id, ayah_key, mode, score, grade, day, at) values
  ('a-1', '1:1', 'recite', 95, 'excellent', current_date, now()),
  ('a-2', '1:2', 'next-ayah', 80, 'good', current_date, now());
-- idempotent re-upload
insert into public.attempts (id, ayah_key, mode, score, grade, day, at) values ('a-1', '1:1', 'recite', 95, 'excellent', current_date, now()) on conflict (id) do nothing;

-- cannot insert as someone else
do $$ begin
  begin
    insert into public.attempts (id, user_id, ayah_key, mode, score, grade, day, at)
    values ('x-1', '00000000-0000-0000-0000-00000000000b', '1:1', 'recite', 100, 'excellent', current_date, now());
    raise exception 'RLS allowed inserting for another user';
  exception when insufficient_privilege then null;
  end;
end $$;

-- invalid data rejected by checks
do $$ begin
  begin
    insert into public.attempts (id, ayah_key, mode, score, grade, day, at) values ('a-bad', 'bad', 'recite', 101, 'good', current_date, now());
    raise exception 'check constraints did not fire';
  exception when check_violation then null;
  end;
end $$;

-- A creates a session
insert into public.together_sessions (code, queue) values ('ABC234', array['1:1','1:2']);
insert into public.session_members (session_id, user_id) select id, auth.uid() from public.together_sessions where code = 'ABC234';
insert into public.session_events (session_id, event) select id, '{"type":"start"}'::jsonb from public.together_sessions where code = 'ABC234';

-- ── user B ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.attempts) then raise exception 'B can read A''s attempts'; end if;
  if exists (select 1 from public.together_sessions) then raise exception 'B can see a session before joining'; end if;
  if exists (select 1 from public.session_events) then raise exception 'B can read events before joining'; end if;
end $$;

insert into public.attempts (id, ayah_key, mode, score, grade, day, at) values ('b-1', '1:1', 'recite', 50, 'retry', current_date, now());

-- leaderboard shows names + XP only, A first (10+8+3=21 vs 3)
do $$ declare top record; begin
  select * into top from public.weekly_leaderboard(10) limit 1;
  if top.display_name <> 'Aisha' or top.xp <> 21 then raise exception 'unexpected leaderboard top: % %', top.display_name, top.xp; end if;
  if (select count(*) from public.weekly_leaderboard(10)) <> 2 then raise exception 'leaderboard size'; end if;
end $$;

-- join by code grants access to the event log
select public.join_session('abc234');
do $$ begin
  if (select count(*) from public.session_events) <> 1 then raise exception 'joined member cannot read events'; end if;
end $$;
do $$ begin
  begin
    perform public.join_session('ZZZZZZ');
    raise exception 'joined a non-existent session';
  exception when no_data_found then null;
  end;
end $$;

rollback;
\echo 'RLS tests passed'
