-- Private learner goals for the FACODI Prepara experience.
-- Goals personalize existing courses and sequences; they do not duplicate catalogue content.
create table facodi.preparation_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_type text not null check (goal_type in ('enem','vestibular','national_exam','public_exam','custom')),
  target_slug text check (char_length(btrim(target_slug)) between 1 and 160),
  target_label text not null check (char_length(btrim(target_label)) between 2 and 160),
  target_date date,
  weekly_minutes integer not null check (weekly_minutes between 30 and 2400),
  knowledge_level text not null check (knowledge_level in ('starting','developing','advanced')),
  priority_areas text[] not null default '{}'::text[],
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint preparation_goal_target_matches_type check (
    (target_slug is not null and goal_type in ('enem','national_exam'))
    or (target_slug is null)
  )
);

create unique index preparation_goals_one_active_per_user
  on facodi.preparation_goals (user_id)
  where status = 'active';

alter table facodi.preparation_goals enable row level security;

revoke all on facodi.preparation_goals from public, anon, authenticated;
grant select, insert (user_id,goal_type,target_slug,target_label,target_date,weekly_minutes,knowledge_level,priority_areas,status) on facodi.preparation_goals to authenticated;
grant update (goal_type,target_slug,target_label,target_date,weekly_minutes,knowledge_level,priority_areas,status) on facodi.preparation_goals to authenticated;
grant delete on facodi.preparation_goals to authenticated;
grant select,insert,update,delete on facodi.preparation_goals to service_role;

create policy preparation_goals_select_own
  on facodi.preparation_goals for select to authenticated
  using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');

create policy preparation_goals_insert_own
  on facodi.preparation_goals for insert to authenticated
  with check ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');

create policy preparation_goals_update_own
  on facodi.preparation_goals for update to authenticated
  using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false')
  with check ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');

create policy preparation_goals_delete_own
  on facodi.preparation_goals for delete to authenticated
  using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');

create function facodi.preparation_goal_stamp_v1() returns trigger
language plpgsql
security invoker
set search_path=''
as $$
begin
  new.target_label := btrim(new.target_label);
  new.target_slug := nullif(btrim(coalesce(new.target_slug,'')), '');
  new.priority_areas := coalesce(new.priority_areas, '{}'::text[]);
  new.updated_at := now();
  return new;
end $$;

revoke execute on function facodi.preparation_goal_stamp_v1() from public, anon, authenticated;

create trigger preparation_goal_stamp
  before insert or update on facodi.preparation_goals
  for each row execute function facodi.preparation_goal_stamp_v1();

comment on table facodi.preparation_goals is 'Private personalized preparation goals. It references existing FACODI courses or sequences by slug only when applicable; no duplicate curricular content.';
