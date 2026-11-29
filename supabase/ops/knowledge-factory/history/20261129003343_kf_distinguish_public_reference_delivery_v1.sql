CREATE OR REPLACE FUNCTION facodi.kf_backend_trace_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with manifests as (
 select jsonb_build_object('task_id',a.task_id,'count',a.expected_qty,'receipt_id',a.receipt_id,'evidence_hash',a.evidence_hash,'current_mrp_projection',exists(select 1 from jsonb_array_elements(facodi.kf_mrp_source_evidence_v1()) v where v->>'receipt_id'=a.receipt_id::text)) m
 from facodi.kf_mrp_evidence_manifest a join facodi.kf_bridge_receipts r on r.id=a.receipt_id
 where a.enabled and a.recipe_code='KF-BOM-RESOURCE' and a.product_code='KF-RESOURCE' and a.expected_qty between 1 and 20
 and r.source_task_id=a.task_id and r.payload->>'contract'='resource_source_evidence.v1' and r.payload->>'source'='supabase_oembed_verified'
 and a.evidence_hash=encode(sha256(convert_to(r.payload::text,'UTF8')),'hex') and jsonb_typeof(r.payload->'items')='array'
 and jsonb_array_length(r.payload->'items')=a.expected_qty
 and (select count(distinct x->>'video_id') from jsonb_array_elements(r.payload->'items') x where x->>'video_id' ~ '^[A-Za-z0-9_-]{11}$' and x->'source_evidence'->>'status'='200' and x->'source_evidence'->>'title_match'='true')=a.expected_qty
 order by a.task_id,a.receipt_id limit 20
), batches as (
 select m || jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object(
 'video_id',x->>'video_id','reference_scope_delivered',coalesce(facodi.kf_resource_public_review_scope_v1(o.id),false),'catalog_published',coalesce(o.published and o.status='active',false),'job_id',j.id,'lexical',j.result_payload->>'outcome','title_support',j.result_payload->'verified_title_support'->>'outcome',
 'av',coalesce(j.result_payload->'kf_av_async'->>'outcome',j.result_payload->'kf_av_review'->>'outcome','not_attempted'),
 'provider',j.result_payload->'kf_av_async'->'matching'->>'provider','model',j.result_payload->'kf_av_async'->'matching'->>'model',
 'usage',j.result_payload->'kf_av_async'->'usage','started_at',j.result_payload->'kf_av_async'->>'started_at','finished_at',j.result_payload->'kf_av_async'->>'finished_at','confirmation_model',j.result_payload->'kf_av_async'->'confirmation'->>'model',
 'confirmation_provider',j.result_payload->'kf_av_async'->'confirmation'->>'provider','confirmation_error',j.result_payload->'kf_av_async'->'confirmation'->>'error',
 'consensus',coalesce(jsonb_array_length(case when jsonb_typeof(j.result_payload->'kf_av_async'->'confirmation'->'agreed_unit_ids')='array' then j.result_payload->'kf_av_async'->'confirmation'->'agreed_unit_ids' else '[]'::jsonb end)>0,false)
 ) order by x->>'video_id') from jsonb_array_elements(r.payload->'items') x
 left join facodi.learning_objects o on o.id::text=x->>'object_id' and o.source_id=x->>'video_id'
 left join lateral (select a.id,a.result_payload from facodi.analysis_jobs a where a.learning_object_id::text=x->>'object_id' and a.request_source='kf_private_candidate_review_v1' order by a.created_at desc,a.id desc limit 1) j on true),'[]'::jsonb)) batch
 from manifests join facodi.kf_bridge_receipts r on r.id::text=m->>'receipt_id'
)
select jsonb_build_object('contract','kf_backend_trace.v1','scope','observed_resource_evidence_only','batches',coalesce(jsonb_agg(batch order by (batch->>'task_id')::int),'[]'::jsonb)) from batches;
$function$
;
