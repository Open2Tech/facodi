-- CANDIDATE ONLY: exercise in disposable PostgreSQL CI; not a deployable migration.
-- Keep v1 IFES and community functions/policies intact.
-- Explicit opt-in is the JSON boolean study_progress on a visible curricular relation.
create function facodi.list_trackable_curricular_modules_v2(p_course_slug text, p_module_id uuid default null)
returns table(module_id uuid, module_slug text, unit_slug text, school_year integer)
language sql stable security invoker set search_path = ''
as $$
  select distinct m.id,m.slug,u.slug,u.year
  from facodi.courses c
  join facodi.curricular_units u on u.course_id=c.id
  join facodi.learning_objects parent on parent.id=u.learning_object_id
  join facodi.learning_object_relations e on e.parent_object_id=parent.id and e.relation_type='contains'
  join facodi.learning_objects m on m.id=e.child_object_id
  where (p_course_slug is not null or p_module_id is not null)
    and (p_course_slug is null or c.slug=p_course_slug)
    and (p_module_id is null or m.id=p_module_id)
    and c.published and c.status='active'
    and u.published and u.status='active' and u.slug is not null
    and parent.object_type='curricular_unit' and parent.published and parent.status='active'
    and m.object_type='module' and m.published and m.status='active'
    and (e.metadata @> '{"study_progress":true}'::jsonb
      or (c.id=md5('facodi:ifes:cariacica:administracao:2026:course:record')::uuid
          and m.metadata->>'batch'='facodi_ifes_adm26_public_practical_learning_20261115'
          and m.metadata->>'associated_unit_id'=u.id::text))
    and (select auth.uid()) is not null
    and not coalesce((select auth.jwt()->>'is_anonymous')='true',false)
$$;

create function facodi.get_my_curricular_module_progress_v2(p_course_slug text)
returns table(module_id uuid,module_slug text,unit_slug text,school_year integer,status text,completed_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select e.module_id,e.module_slug,e.unit_slug,e.school_year,p.status,p.completed_at
  from facodi.list_trackable_curricular_modules_v2(p_course_slug,null) e
  left join facodi.study_module_progress p on p.module_id=e.module_id and p.user_id=(select auth.uid())
  where nullif(btrim(p_course_slug),'') is not null
  order by e.school_year nulls last,e.unit_slug,e.module_slug,e.module_id
$$;

-- Additional permissive policies only for explicitly eligible curricular modules.
-- Existing owner SELECT/DELETE and legacy IFES/community write policies remain unchanged.
create policy curricular_module_progress_insert_v2 on facodi.study_module_progress
for insert to authenticated with check (
  user_id=(select auth.uid()) and exists (
    select 1 from facodi.list_trackable_curricular_modules_v2(null,module_id)
  )
);
create policy curricular_module_progress_update_v2 on facodi.study_module_progress
for update to authenticated using (user_id=(select auth.uid())) with check (
  user_id=(select auth.uid()) and exists (
    select 1 from facodi.list_trackable_curricular_modules_v2(null,module_id)
  )
);

create function facodi.set_my_curricular_module_progress_v2(p_course_slug text,p_module_id uuid,p_completed boolean)
returns table(module_id uuid,completed boolean,updated_at timestamptz)
language plpgsql security invoker set search_path = ''
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null or coalesce(auth.jwt()->>'is_anonymous'='true',false) then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if p_completed is null then raise exception 'Completion flag required' using errcode='22004'; end if;
  if nullif(btrim(p_course_slug),'') is null or p_module_id is null or not exists (
    select 1 from facodi.list_trackable_curricular_modules_v2(p_course_slug,p_module_id)
  ) then raise exception 'Unknown or unavailable curricular module' using errcode='22023'; end if;
  return query insert into facodi.study_module_progress as st
    (user_id,module_id,status,completed_at,completion_source)
    values (v_user,p_module_id,case when p_completed then 'completed' else 'in_progress' end,
      case when p_completed then now() else null end,'self_reported')
    on conflict on constraint study_module_progress_pkey do update
      set status=excluded.status,completed_at=excluded.completed_at
    returning st.module_id,st.status='completed',st.updated_at;
end
$$;

revoke all on function facodi.list_trackable_curricular_modules_v2(text,uuid) from public,anon;
revoke all on function facodi.get_my_curricular_module_progress_v2(text) from public,anon;
revoke all on function facodi.set_my_curricular_module_progress_v2(text,uuid,boolean) from public,anon;
grant execute on function facodi.list_trackable_curricular_modules_v2(text,uuid) to authenticated;
grant execute on function facodi.get_my_curricular_module_progress_v2(text) to authenticated;
grant execute on function facodi.set_my_curricular_module_progress_v2(text,uuid,boolean) to authenticated;
