-- FACODI-only additive changes; no changes to existing grants, policies or data.
set local lock_timeout = '3s';

-- Existing partial indexes only cover suggestion jobs / active goals.
-- Cascades and archived goals must also find referencing rows.
create index if not exists analysis_jobs_resource_suggestion_fk_idx
  on facodi.analysis_jobs (resource_suggestion_id) where resource_suggestion_id is not null;
create index if not exists preparation_goals_user_id_idx
  on facodi.preparation_goals (user_id);

-- PostgREST cannot express the predicate of the existing partial unique index.
-- Keep RLS and column grants authoritative; resolve simultaneous saves atomically.
create or replace function facodi.save_preparation_goal_v1(
  p_user_id uuid,
  p_goal_type text,
  p_target_label text,
  p_weekly_minutes integer,
  p_knowledge_level text,
  p_priority_areas text[],
  p_target_slug text default null,
  p_target_date date default null
)
returns setof facodi.preparation_goals
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_user_id is null or (select auth.uid()) is distinct from p_user_id
     or coalesce((select auth.jwt())->>'is_anonymous', 'false') <> 'false' then
    raise exception 'Permanent owner session required' using errcode = '42501';
  end if;

  return query
  insert into facodi.preparation_goals as goal (
    user_id, goal_type, target_label, weekly_minutes, knowledge_level,
    priority_areas, target_slug, target_date, status
  ) values (
    p_user_id, p_goal_type, p_target_label, p_weekly_minutes, p_knowledge_level,
    p_priority_areas, p_target_slug, p_target_date, 'active'
  )
  on conflict (user_id) where status = 'active'
  do update set
    goal_type = excluded.goal_type,
    target_label = excluded.target_label,
    weekly_minutes = excluded.weekly_minutes,
    knowledge_level = excluded.knowledge_level,
    priority_areas = excluded.priority_areas,
    target_slug = excluded.target_slug,
    target_date = excluded.target_date
  returning goal.*;
end;
$$;

revoke all on function facodi.save_preparation_goal_v1(uuid,text,text,integer,text,text[],text,date)
  from public, anon, authenticated, service_role;
grant execute on function facodi.save_preparation_goal_v1(uuid,text,text,integer,text,text[],text,date)
  to authenticated;
comment on function facodi.save_preparation_goal_v1(uuid,text,text,integer,text,text[],text,date)
  is 'Atomic owner-only active goal upsert; preserves archived goals and existing column grants/RLS.';
