CREATE OR REPLACE FUNCTION facodi.kf_curricular_reuse_review_metrics_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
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
 'cross_provider_agreement',(select count(*) from assessed where result_payload->'assessment'->>'provider' in ('gemini','openai') and result_payload->'assessment'->'confirmation'->>'provider' in ('gemini','openai') and result_payload->'assessment'->>'provider'<>result_payload->'assessment'->'confirmation'->>'provider' and result_payload->'assessment'->'confirmation'->>'error' is null and exists(select 1 from jsonb_array_elements(result_payload->'assessment'->'matches') m join jsonb_array_elements(result_payload->'assessment'->'confirmation'->'matches') n on n->>'unit_id'=m->>'unit_id' where m->>'fit'='strong' and n->>'fit'='strong' and m->'grounded'='true'::jsonb and n->'grounded'='true'::jsonb)),
 'automatically_released',(select count(*) from assessed a where a.result_payload->'supplementary_release'->>'decision_source'='cross_provider_catalog_review' and exists(select 1 from facodi.learning_object_relations r where r.id::text=a.result_payload->'supplementary_release'->>'relation_id' and r.metadata->>'decision_source'='cross_provider_catalog_review')),
 'released',(select count(*) from assessed a where exists(select 1 from facodi.learning_object_relations r where r.id::text=a.result_payload->'supplementary_release'->>'relation_id' and r.created_by_mechanism='curricular_content_reuse_v1' and r.metadata->>'reuse_scope'='supplementary_catalog_topic_match')),
 'strong_grounded',(select count(*) from assessed where exists(select 1 from jsonb_array_elements(result_payload->'assessment'->'matches') m where m->>'fit'='strong' and m->'grounded'='true'::jsonb)),
 'partial_or_unmatched',(select count(*) from assessed where not exists(select 1 from jsonb_array_elements(result_payload->'assessment'->'matches') m where m->>'fit'='strong' and m->'grounded'='true'::jsonb))
);
$function$
;

