-- Read-only paged resource maintenance queue; no changes to publication or evidence.
create or replace function facodi.kf_resource_maintenance_v1(p_course_slug text,p_institution text,p_status text,p_type text,p_limit integer,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare result jsonb;
begin
 if auth.uid() is null or facodi.kf_editor_live_role_v1() is null then raise exception 'Editorial role required' using errcode='42501'; end if;
 if p_status is null or p_status not in ('all','attention','unchecked','stale') or p_type is null or p_type not in ('all','video','external_resource') or p_limit is null or p_limit not between 1 and 50 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'Invalid maintenance filters' using errcode='22023'; end if;
 with depth as materialized (
select * from facodi.kf_curricular_depth_rows_v1
where (p_course_slug is null or course_slug=p_course_slug) and (p_institution is null or exists(select 1 from facodi.courses c where c.slug=kf_curricular_depth_rows_v1.course_slug and coalesce(c.institution,'')=p_institution))
), health_scope as materialized (
    select distinct unnest(material_ids) id from depth
  ), external_latest as (
    select distinct on (learning_object_id) learning_object_id,check_status,checked_at
    from facodi.external_url_checks order by learning_object_id,checked_at desc nulls last,id desc
  ), video_latest as (
    select distinct on (youtube_video_id) youtube_video_id,verification_result,checked_at
    from facodi.youtube_video_metadata_checks order by youtube_video_id,checked_at desc nulls last,id desc
  ), health_resources as materialized (
    select o.id,o.object_type,o.title, o.source_url, coalesce(e.checked_at,v.checked_at) checked_at,
      case when coalesce(e.checked_at,v.checked_at) is null then 'unchecked'
        when e.check_status='page_resolved' or v.verification_result='metadata_found' then 'positive'
        when e.check_status='requires_review' then 'review'
        when e.check_status='timeout_inconclusive' then 'inconclusive'
        else 'other' end health_status
    from health_scope s join facodi.learning_objects o on o.id=s.id
    left join external_latest e on e.learning_object_id=o.id and o.object_type='external_resource'
    left join video_latest v on o.object_type='video' and v.youtube_video_id=coalesce(
      substring(o.source_url from '^https?://(?:www\.|m\.)?youtube\.com/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#]|$)'),
      substring(o.source_url from '^https?://youtu\.be/([A-Za-z0-9_-]{11})(?:[?&#/]|$)'),
      case when o.source_id ~ '^[A-Za-z0-9_-]{11}$' then o.source_id end)
    where o.object_type in ('video','external_resource')
  ), impact as (
select h.id,h.object_type,h.title,h.source_url,h.checked_at,h.health_status,
 count(distinct d.unit_id) unit_count,count(distinct d.course_slug) course_count,
 case when h.health_status in ('review','inconclusive','other') then 0 when h.health_status='unchecked' then 1 else 2 end priority
from health_resources h join depth d on h.id=any(d.material_ids)
where h.health_status<>'positive' or h.checked_at < now()-interval '14 days'
group by h.id,h.object_type,h.title,h.source_url,h.checked_at,h.health_status
), filtered as materialized (
select * from impact where (p_status='all' or (p_status='attention' and priority=0) or (p_status='unchecked' and health_status='unchecked') or (p_status='stale' and checked_at < now()-interval '14 days'))
and (p_type='all' or object_type=p_type)
), page as (
select f.*,coalesce((select jsonb_agg(to_jsonb(x) order by x.course_slug,x.unit_title,x.unit_id) from (
 select d.unit_id,d.unit_title,d.course_slug,d.unit_code from depth d where f.id=any(d.material_ids) order by d.course_slug,d.unit_title,d.unit_id limit 5
 ) x),'[]'::jsonb) examples
from (select * from filtered order by priority,unit_count desc,course_count desc,checked_at asc nulls last,id limit p_limit offset p_offset) f
)
select jsonb_build_object('contract','kf_resource_maintenance.v1','total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(to_jsonb(page) order by priority,unit_count desc,course_count desc,checked_at asc nulls last,id) from page),'[]'::jsonb)) into result;
 return result;
end;
$function$;
revoke all on function facodi.kf_resource_maintenance_v1(text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function facodi.kf_resource_maintenance_v1(text,text,text,text,integer,integer) to authenticated;
