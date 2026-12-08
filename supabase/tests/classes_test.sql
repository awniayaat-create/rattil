-- Teacher dashboard RLS & RPC checks.
begin;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 't@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 's1@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'authenticated', 'authenticated', 's2@test.local');

set local role authenticated;

-- teacher creates a class
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
insert into public.classes (name, join_code) values ('حلقة الفجر', 'HALQA2');

-- student 1 joins and practises
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
update public.profiles set display_name = 'Bilal' where id = auth.uid();
select public.join_class('halqa2');
insert into public.attempts (id, ayah_key, mode, score, grade, day, at) values
  ('s1-1', '1:1', 'recite', 96, 'excellent', current_date, now()),
  ('s1-2', '1:2', 'recite', 70, 'fair', current_date, now());
do $$ begin
  if (select count(*) from public.classes) <> 1 then raise exception 'student cannot see joined class'; end if;
  begin
    perform * from public.class_progress((select id from public.classes limit 1));
    raise exception 'student could read class progress';
  exception when insufficient_privilege then null;
  end;
end $$;

-- student 2 does not join; their attempts must stay private
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
insert into public.attempts (id, ayah_key, mode, score, grade, day, at) values ('s2-1', '1:1', 'recite', 99, 'excellent', current_date, now());
do $$ begin
  if exists (select 1 from public.classes) then raise exception 'non-member sees class'; end if;
end $$;

-- teacher reads aggregates only for members
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$ declare r record; n int; begin
  select count(*) into n from public.class_progress((select id from public.classes where join_code = 'HALQA2'));
  if n <> 1 then raise exception 'expected 1 student, got %', n; end if;
  select * into r from public.class_progress((select id from public.classes where join_code = 'HALQA2'));
  if r.display_name <> 'Bilal' or r.attempts_7d <> 2 or r.avg_score_7d <> 83.0 or r.mastered_ayahs <> 1 then
    raise exception 'unexpected aggregates: % % % %', r.display_name, r.attempts_7d, r.avg_score_7d, r.mastered_ayahs;
  end if;
  if exists (select 1 from public.attempts where user_id <> auth.uid()) then raise exception 'teacher can read raw student attempts'; end if;
  begin
    perform public.join_class('HALQA2');
    raise exception 'teacher joined own class';
  exception when invalid_parameter_value then null;
  end;
end $$;

rollback;
\echo 'class tests passed'
