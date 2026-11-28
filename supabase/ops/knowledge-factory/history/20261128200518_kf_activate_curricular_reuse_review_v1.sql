create or replace function facodi.kf_curricular_reuse_review_metrics_v1()
returns jsonb language sql stable security invoker set search_path='' as $$
with jobs as (
 select status,created_at,result_payload from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1'
), assessed as (
 select * from jobs where status='needs_review' and result_payload->>'scope'='catalog_metadata_advisory_only' and result_payload->>'outcome'='assessed'
)
select jsonb_build_object('contract','curricular_reuse_review_metrics.v1','scope','advisory_only',
 'attempts_today',(select count(*) from jobs where created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'),
 'daily_limit',3,'running',(select count(*) from jobs where status='running'),
 'failed',(select count(*) from jobs where status='failed'),
 'assessed',(select count(*) from assessed),
 'strong_grounded',(select count(*) from assessed where exists(select 1 from jsonb_array_elements(result_payload->'assessment'->'matches') m where m->>'fit'='strong' and m->'grounded'='true'::jsonb)),
 'partial_or_unmatched',(select count(*) from assessed where not exists(select 1 from jsonb_array_elements(result_payload->'assessment'->'matches') m where m->>'fit'='strong' and m->'grounded'='true'::jsonb))
);
$$;
revoke all on function facodi.kf_curricular_reuse_review_metrics_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_curricular_reuse_review_metrics_v1() to postgres;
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
'curricular_reuse_review',facodi.kf_curricular_reuse_review_metrics_v1(),
'items',coalesce((select jsonb_agg(item order by case when route='resource_discovery' then 0 when route='modality_review' then 1 else 2 end,reuse_count desc,direct_count,unit_id) from eligible),'[]'::jsonb))
$function$
;
do $$ begin
 if not exists(select 1 from cron.job where jobid=19 and jobname='facodi-kf-production-demands' and command='select facodi.kf_refresh_production_demands_v1();' and active) then raise exception 'Unexpected demand scheduler identity';end if;
 perform cron.alter_job(19,command:='select facodi.kf_refresh_production_demands_v1(); select facodi.kf_dispatch_curricular_reuse_review_v1();');
end $$;
