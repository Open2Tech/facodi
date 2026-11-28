create or replace function facodi.kf_curricular_reuse_discovery_v1()
returns jsonb language sql stable security invoker set search_path='' as $$
with units as materialized (
 select u.id,u.learning_object_id,u.code,u.title,c.institution,c.slug course_slug,lower(btrim(u.title)) norm
 from facodi.curricular_units u join facodi.courses c on c.id=u.course_id
 join facodi.learning_objects p on p.id=u.learning_object_id
 where u.published and c.published and p.published and u.status='active' and c.status='active' and p.status='active'
 and nullif(btrim(c.institution),'') is not null and nullif(btrim(u.code),'') is not null
 and length(btrim(u.title))>=5
), candidates as materialized (
 select distinct on(t.id,r.child_object_id) t.id unit_id,t.course_slug,t.code unit_code,t.title unit_title,
 r.child_object_id resource_id,o.object_type,o.title resource_title,d.id donor_unit_id,d.code donor_code,d.course_slug donor_course,
 case when t.code=d.code then 'same_code_title' else 'same_title_different_code' end basis,
 case when o.object_type in ('playlist','external_resource') and o.source_url ~ '^https://' and exists(
 select 1 from facodi.learning_object_relations x join facodi.learning_objects other on other.id=x.child_object_id
 where x.parent_object_id=t.learning_object_id and x.relation_type='contains' and other.published and other.status='active'
 and other.object_type=o.object_type and rtrim(other.source_url,'/')=rtrim(o.source_url,'/')
 ) then 'duplicate_source'
 when o.object_type='playlist' and o.source_url is not null and o.source_url !~ '^https://(www[.])?youtube[.]com/playlist[?]list=[A-Za-z0-9_-]+$'
 and o.metadata->>'playlist_type' is distinct from 'facodi_owned_editorial_sequence' then 'source_review'
 else 'topic_review' end decision
 from units t join units d on d.id<>t.id and d.institution=t.institution and d.norm=t.norm
 join facodi.learning_object_relations r on r.parent_object_id=d.learning_object_id and r.relation_type='contains'
 join facodi.learning_objects o on o.id=r.child_object_id
 where o.published and o.status='active' and o.object_type in ('playlist','module','document','external_resource')
 and nullif(o.metadata->>'canonical_playlist_slug','') is null
 and (r.created_by_mechanism='structured_catalog_import' or (r.metadata->>'review_status'='approved' and (r.metadata->>'review_scope' in ('title_and_channel_only','external_landing_page','uc_programme_topic_match','facodi_original_or_structured_curriculum') or r.created_by_mechanism='existing_public_playlist_mapping')))
 and not exists(select 1 from facodi.learning_object_relations x where x.parent_object_id=t.learning_object_id and x.child_object_id=r.child_object_id and x.relation_type='contains')
 order by t.id,r.child_object_id,(t.code=d.code) desc,d.course_slug,d.id
), sample as (
 select * from candidates order by (decision='duplicate_source'),(basis='same_code_title') desc,course_slug,unit_code,resource_id limit 50
)
select jsonb_build_object('contract','curricular_reuse_discovery.v1','scope','advisory_only',
 'total',(select count(*) from candidates),
 'same_code',(select count(*) from candidates where basis='same_code_title'),
 'different_code',(select count(*) from candidates where basis='same_title_different_code'),
 'duplicate_source',(select count(*) from candidates where decision='duplicate_source'),
 'source_review',(select count(*) from candidates where decision='source_review'),
 'topic_review',(select count(*) from candidates where decision='topic_review'),
 'items',coalesce((select jsonb_agg(to_jsonb(sample) order by (decision='duplicate_source'),(basis='same_code_title') desc,course_slug,unit_code,resource_id) from sample),'[]'::jsonb)
);
$$;
revoke all on function facodi.kf_curricular_reuse_discovery_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_curricular_reuse_discovery_v1() to postgres;

CREATE OR REPLACE FUNCTION facodi.kf_demand_plan_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with live as materialized (
 select d.subject_id::text unit_id,t.unit_title title,t.course_slug,u.code unit_code,t.route,t.public_direct_relations direct_count,
 (select count(*) from facodi.kf_resource_candidates_v1 r where r.unit_id=t.unit_id and r.candidate_rank<=5) reuse_count
 from facodi.kf_production_demands d join facodi.kf_curricular_triage_v1 t on t.unit_id=d.subject_id and t.route=d.route
 join facodi.curricular_units u on u.id=t.unit_id and u.status='active'
 join facodi.courses c on c.id=u.course_id and c.status='active'
 where d.signal_type='curricular_gap' and d.resolved_at is null and d.last_seen_at>now()-interval '2 hours'
), eligible as (
 select to_jsonb(l)||jsonb_build_object('digest',encode(sha256(convert_to(to_jsonb(l)::text,'UTF8')),'hex')) item,route,reuse_count,direct_count,unit_id from live l
 where length(title) between 1 and 250 and title !~ '[<>]' and course_slug ~ '^[a-zA-Z0-9_-]{1,120}$' and unit_code ~ '^[a-zA-Z0-9_.-]{1,40}$'
 order by case when route='resource_discovery' then 0 when route='modality_review' then 1 else 2 end,reuse_count desc,direct_count asc,unit_id limit 200
)
select jsonb_build_object('contract','curricular_demand_plan.v1','curation_advisory',facodi.kf_curation_planning_v1(),'source_health',facodi.kf_youtube_source_health_v1(),'source_maintenance',coalesce((select jsonb_agg(to_jsonb(m) order by m.subject_id) from (select d.subject_id,d.evidence,d.first_seen_at,d.last_seen_at,encode(sha256(convert_to(d.subject_id::text||'|'||(d.evidence->>'youtube_id')||'|'||extract(epoch from d.first_seen_at)::text,'UTF8')),'hex') incident_key from facodi.kf_production_demands d where d.signal_type='source_health' and d.route='source_maintenance' and d.resolved_at is null and d.last_seen_at>now()-interval '2 hours' order by d.first_seen_at,d.subject_id limit 100)m),'[]'::jsonb),'source_recoveries',coalesce((select jsonb_agg(to_jsonb(m) order by m.subject_id) from (select d.subject_id,d.evidence->>'youtube_id' youtube_id,encode(sha256(convert_to(d.subject_id::text||'|'||(d.evidence->>'youtube_id')||'|'||extract(epoch from d.first_seen_at)::text,'UTF8')),'hex') incident_key,h.observed_at from facodi.kf_production_demands d join facodi.kf_youtube_source_scope_v1 v on v.learning_object_id=d.subject_id and v.youtube_id=d.evidence->>'youtube_id' join facodi.kf_youtube_source_health h on h.learning_object_id=v.learning_object_id and h.youtube_id=v.youtube_id where d.signal_type='source_health' and d.route='source_maintenance' and d.resolved_at is not null and d.resolved_at>now()-interval '30 days' and h.outcome='available' and h.http_status=200 and h.consecutive_unavailable_days=0 and h.observed_at>d.first_seen_at order by d.resolved_at desc,d.subject_id limit 100)m),'[]'::jsonb),'scope','catalog_observation_only','total',(select count(*) from live),
'feedback_review',(select count(*) from facodi.kf_production_demands where signal_type='learner_feedback' and resolved_at is null and last_seen_at>now()-interval '2 hours'),
'feedback_missions',facodi.kf_feedback_review_plan_v1(),
'curricular_reuse',facodi.kf_curricular_reuse_discovery_v1()-'items',
'items',coalesce((select jsonb_agg(item order by case when route='resource_discovery' then 0 when route='modality_review' then 1 else 2 end,reuse_count desc,direct_count,unit_id) from eligible),'[]'::jsonb))
$function$
;

