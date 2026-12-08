-- Teacher dashboard: classes that students join by code, and an aggregated
-- progress view the teacher can read. Teachers never see raw attempts, only
-- per-student aggregates for students who chose to join their class.

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  join_code text not null unique check (join_code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);
create table public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index class_members_student on public.class_members (student_id);

-- Helpers are security definer so the two tables' policies don't recurse into each other.
create function public.is_class_teacher(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.classes c where c.id = cid and c.teacher_id = auth.uid())
$$;
create function public.is_class_student(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.class_members m where m.class_id = cid and m.student_id = auth.uid())
$$;

alter table public.classes enable row level security;
alter table public.class_members enable row level security;

create policy "classes: teacher manages" on public.classes for all to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
create policy "classes: students read joined" on public.classes for select to authenticated
  using (public.is_class_student(id));
create policy "members: teacher reads" on public.class_members for select to authenticated
  using (public.is_class_teacher(class_id));
create policy "members: student reads own" on public.class_members for select to authenticated using (student_id = auth.uid());
create policy "members: student leaves" on public.class_members for delete to authenticated using (student_id = auth.uid());

create function public.join_class(code text) returns public.classes
language plpgsql security definer set search_path = '' as $$
declare c public.classes;
begin
  select * into c from public.classes where join_code = upper(code);
  if not found then raise exception 'class not found' using errcode = 'P0002'; end if;
  if c.teacher_id = auth.uid() then raise exception 'teachers cannot join their own class' using errcode = '22023'; end if;
  insert into public.class_members (class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
  return c;
end $$;
revoke all on function public.join_class(text) from public, anon;
grant execute on function public.join_class(text) to authenticated;

-- Per-student aggregates for one class; only its teacher may call it.
create function public.class_progress(cid uuid)
returns table (
  student_id uuid,
  display_name text,
  attempts_7d bigint,
  avg_score_7d numeric,
  mastered_ayahs bigint,
  last_active timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.classes c where c.id = cid and c.teacher_id = auth.uid()) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  return query
    select m.student_id,
           p.display_name,
           count(a.id) filter (where a.at >= now() - interval '7 days'),
           round(avg(a.score) filter (where a.at >= now() - interval '7 days'), 1),
           (select count(*) from (
              select a2.ayah_key from public.attempts a2
              where a2.user_id = m.student_id group by a2.ayah_key having max(a2.score) >= 90) mastered),
           max(a.at)
    from public.class_members m
    join public.profiles p on p.id = m.student_id
    left join public.attempts a on a.user_id = m.student_id
    where m.class_id = cid
    group by m.student_id, p.display_name
    order by p.display_name;
end $$;
revoke all on function public.class_progress(uuid) from public, anon;
grant execute on function public.class_progress(uuid) to authenticated;
