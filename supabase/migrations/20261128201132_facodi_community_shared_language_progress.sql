-- Shared progress for explicitly translated community lessons. Existing progress remains owner-only.
create or replace function facodi.community_module_equivalents_v1(p_module_ids uuid[])
returns table(module_id uuid, equivalent_id uuid)
language sql stable security invoker set search_path = ''
as $$
with members as (
  select distinct p.id course_id, p.slug course_slug, p.language, p.metadata->'edition_slugs' editions,
    m.id mid, nullif(m.metadata->>'translation_group','') tg
  from facodi.learning_objects p
  join facodi.learning_object_relations r on r.parent_object_id=p.id and r.relation_type='contains'
  join facodi.learning_objects m on m.id=r.child_object_id
  where p.object_type='collection' and p.published and p.status in ('active','published')
    and p.metadata @> '{"presentation":{"kind":"community_course","layout":"lesson_reader"}}'::jsonb
    and m.object_type='module' and m.published and m.status='active'
), unique_members as (
  select *, count(*) over(partition by course_id,tg) as group_count from members
)
select distinct a.mid,a.mid from members a where a.mid=any(p_module_ids)
union
select distinct a.mid,b.mid
from unique_members a join unique_members b
 on a.tg=b.tg and a.course_id<>b.course_id and a.language<>b.language
 and a.editions->>b.language=b.course_slug and b.editions->>a.language=a.course_slug
where a.mid=any(p_module_ids) and a.group_count=1 and b.group_count=1;
$$;

create or replace function facodi.get_my_community_progress_v1(p_module_ids uuid[])
returns table(module_id uuid,status text,completed_at timestamptz,updated_at timestamptz)
language sql stable security invoker set search_path=''
as $$
select distinct on (e.module_id) e.module_id,p.status,p.completed_at,p.updated_at
from facodi.community_module_equivalents_v1(p_module_ids) e
join facodi.study_module_progress p on p.module_id=e.equivalent_id
where p.user_id=(select auth.uid())
order by e.module_id,(p.status='completed') desc,p.updated_at desc,p.module_id;
$$;

create or replace function facodi.set_my_community_progress_v1(p_module_id uuid,p_completed boolean default null)
returns void language plpgsql security invoker set search_path=''
as $$
declare ids uuid[]; uid uuid := auth.uid();
begin
 if uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
 select array_agg(distinct e.equivalent_id order by e.equivalent_id) into ids
 from facodi.community_module_equivalents_v1(array[p_module_id]) e;
 if ids is null then raise exception 'Unavailable community lesson' using errcode='22023'; end if;
 if p_completed is null then
   if exists(select 1 from facodi.study_module_progress p where p.user_id=uid and p.module_id=any(ids)) then return; end if;
   insert into facodi.study_module_progress(user_id,module_id,status,completion_source)
   select uid,id,'in_progress','self_reported' from unnest(ids) id
   on conflict (user_id,module_id) do nothing;
 else
   insert into facodi.study_module_progress(user_id,module_id,status,completed_at,completion_source)
   select uid,id,case when p_completed then 'completed' else 'in_progress' end,
     case when p_completed then now() else null end,'self_reported' from unnest(ids) id
   on conflict (user_id,module_id) do update set status=excluded.status,completed_at=excluded.completed_at;
 end if;
end;
$$;

revoke all on function facodi.community_module_equivalents_v1(uuid[]) from public,anon;
revoke all on function facodi.get_my_community_progress_v1(uuid[]) from public,anon;
revoke all on function facodi.set_my_community_progress_v1(uuid,boolean) from public,anon;
grant execute on function facodi.community_module_equivalents_v1(uuid[]) to authenticated;
grant execute on function facodi.get_my_community_progress_v1(uuid[]) to authenticated;
grant execute on function facodi.set_my_community_progress_v1(uuid,boolean) to authenticated;
