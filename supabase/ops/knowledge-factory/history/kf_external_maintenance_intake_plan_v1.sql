-- Add bounded current-source external maintenance intake to the existing signed snapshot demand plan.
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
'external_maintenance',jsonb_build_object('contract','external_maintenance_intake.v1','scope','native_triage_only','items',coalesce((
 select jsonb_agg(to_jsonb(x) order by x.affected_units desc,x.subject_id) from (
 select d.subject_id,d.evidence->>'title' title,d.evidence->>'source_url' source_url,d.evidence->>'source_version' source_version,
 d.evidence->>'check_id' check_id,d.evidence->>'check_status' check_status,d.evidence->>'checked_at' checked_at,
 (d.evidence->>'affected_units')::int affected_units,(d.evidence->>'affected_courses')::int affected_courses,
 encode(sha256(convert_to(d.subject_id::text||'|'||(d.evidence->>'source_version')||'|'||extract(epoch from d.first_seen_at)::text,'UTF8')),'hex') incident_key,
 false publication_authorized,false demand_resolved
 from facodi.kf_production_demands d join facodi.learning_objects o on o.id=d.subject_id
 where d.signal_type='external_source_health' and d.route='external_source_maintenance' and d.resolved_at is null and d.last_seen_at>now()-interval '2 hours'
 and o.object_type='external_resource' and o.published and o.status in ('active','published') and o.source_url=d.evidence->>'source_url'
 and encode(sha256(convert_to(o.source_url,'UTF8')),'hex')=d.evidence->>'source_version'
 and length(d.evidence->>'title') between 1 and 250 and length(o.source_url) between 9 and 1000 and o.source_url ~ '^https://[^[:space:]<>]+$'
 order by (d.evidence->>'affected_units')::int desc,d.subject_id limit 6
 ) x),'[]'::jsonb)),
'feedback_review',(select count(*) from facodi.kf_production_demands where signal_type='learner_feedback' and resolved_at is null and last_seen_at>now()-interval '2 hours'),
'feedback_missions',facodi.kf_feedback_review_plan_v1(),
'curricular_reuse',facodi.kf_curricular_reuse_discovery_v1()-'items',
'curricular_reuse_review',facodi.kf_curricular_reuse_review_metrics_v1(),
'learning_usage',facodi.kf_learning_usage_metrics_v1(),
'curricular_depth',facodi.kf_curricular_depth_metrics_v1(),
'av_confirmation_health',facodi.kf_av_confirmation_health_v1(),
'items',coalesce((select jsonb_agg(item order by case when route='resource_discovery' then 0 when route='modality_review' then 1 else 2 end,reuse_count desc,direct_count,unit_id) from eligible),'[]'::jsonb))
$function$;
