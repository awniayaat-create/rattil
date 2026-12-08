-- Rattil backend schema: profiles, synced attempts, weekly leaderboard,
-- and realtime "recite together" sessions. Every table has RLS enabled.

-- ─── Profiles ──────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'قارئ' check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles: read all" on public.profiles for select to authenticated using (true);
create policy "profiles: insert own" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles: update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Create a profile automatically for every new user (anonymous included).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Attempts (client-generated ids make uploads idempotent) ────────────────
create table public.attempts (
  id text primary key check (char_length(id) <= 64),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ayah_key text not null check (ayah_key ~ '^[0-9]{1,3}:[0-9]{1,3}$'),
  mode text not null check (mode in ('recite', 'next-ayah', 'together', 'vocab')),
  score smallint not null check (score between 0 and 100),
  grade text not null check (grade in ('excellent', 'good', 'fair', 'retry')),
  day date not null,
  at timestamptz not null,
  created_at timestamptz not null default now()
);
create index attempts_user_at on public.attempts (user_id, at);
alter table public.attempts enable row level security;
create policy "attempts: read own" on public.attempts for select to authenticated using (user_id = auth.uid());
create policy "attempts: insert own" on public.attempts for insert to authenticated with check (user_id = auth.uid());

-- XP rule mirrors src/core/progress/progress.ts (xpFor).
create function public.xp_for(score int, mode text) returns int
language sql immutable as $$
  select case
    when score >= 60 then round(score / 10.0)::int + case mode when 'next-ayah' then 3 when 'together' then 2 else 0 end
    else greatest(1, round(round(score / 10.0) / 2.0)::int)
  end
$$;

-- Weekly leaderboard: exposes only display names and XP totals, never raw attempts.
create function public.weekly_leaderboard(max_rows int default 50)
returns table (user_id uuid, display_name text, xp bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select a.user_id, p.display_name, sum(public.xp_for(a.score, a.mode))::bigint as xp, a.user_id = auth.uid()
  from public.attempts a join public.profiles p on p.id = a.user_id
  where a.at >= now() - interval '7 days'
  group by a.user_id, p.display_name
  order by xp desc
  limit least(max_rows, 200)
$$;
revoke all on function public.weekly_leaderboard(int) from public, anon;
grant execute on function public.weekly_leaderboard(int) to authenticated;

-- ─── Recite together (online) ───────────────────────────────────────────────
create table public.together_sessions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  host_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  queue text[] not null check (cardinality(queue) between 1 and 300),
  created_at timestamptz not null default now()
);
create table public.session_members (
  session_id uuid not null references public.together_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (session_id, user_id)
);
create table public.session_events (
  seq bigint generated always as identity primary key,
  session_id uuid not null references public.together_sessions (id) on delete cascade,
  actor_id uuid not null default auth.uid() references auth.users (id),
  event jsonb not null check (event ? 'type' and pg_column_size(event) < 2048),
  created_at timestamptz not null default now()
);
create index session_events_session on public.session_events (session_id, seq);

create function public.is_member(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.session_members m where m.session_id = sid and m.user_id = auth.uid())
$$;

alter table public.together_sessions enable row level security;
alter table public.session_members enable row level security;
alter table public.session_events enable row level security;

create policy "sessions: members read" on public.together_sessions for select to authenticated using (public.is_member(id) or host_id = auth.uid());
create policy "sessions: host creates" on public.together_sessions for insert to authenticated with check (host_id = auth.uid());
create policy "members: members read" on public.session_members for select to authenticated using (public.is_member(session_id));
create policy "members: host adds self" on public.session_members for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.together_sessions s where s.id = session_id and s.host_id = auth.uid()));
create policy "events: members read" on public.session_events for select to authenticated using (public.is_member(session_id));
create policy "events: members write" on public.session_events for insert to authenticated with check (public.is_member(session_id) and actor_id = auth.uid());

-- Join by code (codes are the only way to discover a session).
create function public.join_session(join_code text)
returns public.together_sessions
language plpgsql security definer set search_path = '' as $$
declare s public.together_sessions;
begin
  select * into s from public.together_sessions where code = upper(join_code) and created_at > now() - interval '1 day';
  if not found then raise exception 'session not found' using errcode = 'P0002'; end if;
  insert into public.session_members (session_id, user_id) values (s.id, auth.uid()) on conflict do nothing;
  return s;
end $$;
revoke all on function public.join_session(text) from public, anon;
grant execute on function public.join_session(text) to authenticated;

alter publication supabase_realtime add table public.session_events;
