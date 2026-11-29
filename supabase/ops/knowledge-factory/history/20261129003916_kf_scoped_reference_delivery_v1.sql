-- Explicit low-risk original-link reconciliation; not a validated-content recipe.
create or replace function facodi.kf_prepare_reference_delivery_v1(p_task integer,p_relation uuid,p_context text) returns uuid
language plpgsql security invoker set search_path='' as $$
declare src record; resp extensions.http_response; info jsonb; receipt uuid; key text; previous integer;
begin
 if p_task is null or p_task<=0 or p_context is null or length(btrim(p_context)) not between 40 and 1000 then raise exception 'Invalid reference scope';end if;
 key:='kf:reference-delivery:v1:'||p_relation::text;
 perform pg_advisory_xact_lock(hashtextextended(key,0));
 select id,source_task_id into receipt,previous from facodi.kf_bridge_receipts where event_key=key;
 if found then if previous<>p_task then raise exception 'Reference already assigned';end if;return receipt;end if;
 select o.id object_id,o.source_id,o.title,o.source_url,o.language,u.id unit_id,u.code,u.title unit_title,c.slug course_slug
 into strict src from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id
 join facodi.curricular_units u on u.learning_object_id=r.parent_object_id join facodi.courses c on c.id=u.course_id join facodi.learning_objects parent on parent.id=u.learning_object_id
 where r.id=p_relation and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only'
 and o.object_type='video' and o.published and o.status='active' and o.source_id~'^[A-Za-z0-9_-]{11}$' and o.source_url='https://www.youtube.com/watch?v='||o.source_id
 and u.published and u.status='active' and length(btrim(coalesce(u.summary,'')))>30 and c.published and c.status='active' and parent.published and parent.status='active'
 and (select count(*) from facodi.learning_objects z where z.source_id=o.source_id or z.source_url=o.source_url)=1;
 perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','3000');
 select * into resp from extensions.http_get('https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||src.source_id);
 perform extensions.http_reset_curlopt();
 if resp.status<>200 or length(resp.content)>30000 then raise exception 'Original source not verified';end if;
 info:=resp.content::jsonb;
 if info->>'type' is distinct from 'video' or info->>'title' is distinct from src.title or length(btrim(coalesce(info->>'author_name',''))) not between 1 and 250 then raise exception 'Original metadata mismatch';end if;
 insert into facodi.kf_bridge_receipts(source_task_id,event_key,status,payload) values(p_task,key,'received',jsonb_build_object(
 'contract','reference_delivery.v1','scope','original_link_only','relation_id',p_relation,'object_id',src.object_id,'unit_id',src.unit_id,'unit_code',src.code,'course_slug',src.course_slug,
 'source_id',src.source_id,'title',src.title,'url',src.source_url,'author',info->>'author_name','language',src.language,'context',p_context,'source_status',200,'source_checked_at',clock_timestamp(),
 'review_scope','title_and_channel_only','full_content_reviewed',false,'rehosting_authorized',false,'institutional_approval',false,'catalog_change',false)) returning id into receipt;
 return receipt;
end $$;
revoke all on function facodi.kf_prepare_reference_delivery_v1(integer,uuid,text) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_prepare_reference_delivery_v1(integer,uuid,text) to postgres;

create or replace function facodi.kf_reference_delivery_manifest_v1() returns jsonb language sql stable security invoker set search_path='' as $$
select coalesce(jsonb_agg(x.m order by x.task_id),'[]'::jsonb) from (
 select b.source_task_id task_id,jsonb_build_object('contract','reference_delivery.v1','scope','original_link_only','task_id',b.source_task_id,'receipt_id',b.id,'digest',encode(sha256(convert_to(b.payload::text,'UTF8')),'hex'),
 'source_id',o.source_id,'unit_code',u.code,'relation_id',r.id,'author',b.payload->>'author','context',b.payload->>'context','source_status',200,'full_content_reviewed',false,'catalog_change',false) m
 from facodi.kf_bridge_receipts b join facodi.learning_object_relations r on r.id::text=b.payload->>'relation_id' and r.relation_type='contains'
 join facodi.learning_objects o on o.id=r.child_object_id and o.id::text=b.payload->>'object_id'
 join facodi.curricular_units u on u.learning_object_id=r.parent_object_id and u.id::text=b.payload->>'unit_id'
 join facodi.courses c on c.id=u.course_id join facodi.learning_objects parent on parent.id=u.learning_object_id
 where b.status in ('received','applied') and b.payload->>'contract'='reference_delivery.v1' and b.payload->>'scope'='original_link_only'
 and b.event_key='kf:reference-delivery:v1:'||r.id::text and b.payload->>'source_status'='200' and b.payload->>'review_scope'='title_and_channel_only'
 and b.payload->'full_content_reviewed'='false'::jsonb and b.payload->'rehosting_authorized'='false'::jsonb and b.payload->'institutional_approval'='false'::jsonb and b.payload->'catalog_change'='false'::jsonb
 and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only'
 and o.object_type='video' and o.published and o.status='active' and o.source_id~'^[A-Za-z0-9_-]{11}$' and o.source_id=b.payload->>'source_id' and o.source_url='https://www.youtube.com/watch?v='||o.source_id and o.source_url=b.payload->>'url' and o.title=b.payload->>'title'
 and u.published and u.status='active' and u.code=b.payload->>'unit_code' and c.slug=b.payload->>'course_slug' and c.published and c.status='active' and parent.published and parent.status='active'
 and length(btrim(coalesce(b.payload->>'context',''))) between 40 and 1000 and length(btrim(coalesce(b.payload->>'author',''))) between 1 and 250
 and (select count(*) from facodi.learning_objects z where z.source_id=o.source_id or z.source_url=o.source_url)=1
 order by b.source_task_id limit 20
) x;
$$;
revoke all on function facodi.kf_reference_delivery_manifest_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_reference_delivery_manifest_v1() to postgres;
CREATE OR REPLACE FUNCTION facodi.kf_push_operational_snapshot(p_curation_probe jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare target text; metrics jsonb; result_status integer; reconciliation jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('facodi.kf_push_operational_snapshot',0));
  select decrypted_secret into target from vault.decrypted_secrets where name='facodi_kf_snapshot_webhook';
  if target is null or target !~ '^https://edu-facodi[.]odoo[.]com/web/hook/[A-Za-z0-9_-]+$' then raise exception 'KF webhook not configured'; end if;
  reconciliation:=facodi.kf_release_reconciliation_v1();
  select jsonb_build_object(
    'schema_version',1, 'kf_daily_history',jsonb_build_object('contract','kf_daily_history.v1','observation',(select to_jsonb(h)||jsonb_build_object('observed_at',to_char(h.observed_at at time zone 'UTC','YYYY-MM-DD HH24:MI:SS')) from facodi.kf_daily_indicators h where observation_day=(now() at time zone 'UTC')::date)), 'kf_operational_indicators',facodi.kf_operational_indicators_v1(),
 'kf_demand_plan',facodi.kf_demand_plan_v1(), 'kf_curation_manifest',facodi.kf_curation_manufacturing_manifest_v1(), 'kf_curation_release_receipts',facodi.kf_curation_release_receipts_v1(), 'kf_curation_pending_receipts',facodi.kf_curation_pending_receipts_v1(),
 'kf_remote_audit',coalesce((select result||jsonb_build_object('age_hours',greatest(0,floor(extract(epoch from (clock_timestamp()-observed_at))/3600)::int)) from facodi.kf_mirror_remote_audit order by audit_day desc limit 1),jsonb_build_object('reason','not_run','age_hours',0)),
 'kf_assurance_v1',jsonb_build_object('mirror',facodi.kf_mirror_health_v1(),'resource_av_batches',facodi.kf_mrp_resource_av_assurance_v1(),'resource_av',jsonb_build_object('task_id',125,'expected',5,'scope','partial_av_cross_provider','job_ids',(select coalesce(jsonb_agg(distinct a.id::text),'[]'::jsonb) from facodi.analysis_jobs a join facodi.video_classifications v on v.video_id=a.video_id and v.metadata->>'kf_av_evidence_job_id'=a.id::text join facodi.learning_objects o on o.id=a.learning_object_id where a.request_source='kf_private_candidate_review_v1' and a.status='needs_review' and a.result_payload->'kf_av_async'->>'outcome'='partial_av_evidence' and v.metadata->>'kf_av_consensus'='cross_provider_strong_match' and v.status='needs_review' and v.needs_review and o.status='draft' and not o.published and o.metadata->>'editorial_batch'='facodi-kf-legacy-studio-20261127'))),
 'kf_av_health',(select jsonb_build_object('total',count(*),'running',count(*) filter(where outcome='running'),'partial',count(*) filter(where outcome='partial_av_evidence'),'metadata_only',count(*) filter(where outcome='metadata_only_or_no_av'),'failed',count(*) filter(where outcome not in ('running','partial_av_evidence','metadata_only_or_no_av','not_attempted')),'not_attempted',count(*) filter(where outcome='not_attempted')) from (select case when result_payload->'kf_av_async'->>'outcome'='running' and (result_payload->'kf_av_async'->>'expires_at')::timestamptz<now() then 'expired' else coalesce(result_payload->'kf_av_async'->>'outcome',result_payload->'kf_av_review'->>'outcome','not_attempted') end outcome from facodi.analysis_jobs where request_source='kf_private_candidate_review_v1') av),
 'kf_mrp_source_evidence',facodi.kf_mrp_source_evidence_v1(),
 'kf_backend_trace',facodi.kf_backend_trace_v1(),
 'kf_reference_delivery',facodi.kf_reference_delivery_manifest_v1(),
'release_editions',jsonb_array_length(reconciliation),
'release_structure_ok',(select count(*) from jsonb_array_elements(reconciliation) e where e->>'structure_ok'='true' and e->>'approved_links'=e->>'expected'),
'release_mirror_ok',(select count(*) from jsonb_array_elements(reconciliation) e where e->>'mirror_released'='true' and e->>'mirrored'=e->>'expected'),
'release_receipts_ok',(select count(*) from jsonb_array_elements(reconciliation) e where (e->>'applied_receipts')::integer>=case when e->>'product'='001' then 2 else 3 end),
 'kf_cron_health',(select coalesce(jsonb_agg(jsonb_build_object('name',j.jobname,'active',j.active,'status',coalesce(h.latest,'unknown'),'failures',coalesce(h.failures,0)) order by j.jobname),'[]'::jsonb) from cron.job j left join lateral (select (array_agg(z.status order by z.start_time desc))[1] latest,count(*) filter(where z.status='failed') failures from (select d.status,d.start_time from cron.job_run_details d where d.jobid=j.jobid and d.status in ('failed','succeeded') order by d.start_time desc limit 3) z) h on true where j.jobname like 'facodi-kf-%'),
 'curation_modality',(select count(*) from facodi.kf_curricular_triage_v1 where route='modality_review'),
 'curation_discovery',(select count(*) from facodi.kf_curricular_triage_v1 where route='resource_discovery'),
 'curation_existing_relations',(select count(*) from facodi.kf_curricular_triage_v1 where public_direct_relations>0),
 'curation_units_with_candidates',(select count(distinct unit_id) from facodi.kf_resource_candidates_v1 where candidate_rank<=5),
 'curation_candidates',(select count(*) from facodi.kf_resource_candidates_v1 where candidate_rank<=5),
    'mirror_channels',(select count(*) from facodi.kf_odoo_mirror_channels_v1),
    'mirror_channels_published',(select count(*) from facodi.kf_odoo_mirror_channels_v1 d join facodi.kf_odoo_mirror_state m on m.external_id=d.external_id and m.active and m.released),
    'mirror_slides_expected',(select count(*) from facodi.kf_odoo_mirror_slides_v1),
    'mirror_slides_synced',(select count(*) from facodi.kf_odoo_mirror_slides_v1 d join facodi.kf_odoo_mirror_state m on m.external_id=d.external_id and m.active),
    'receipts_received',(select count(*) from facodi.kf_bridge_receipts where status='received'),
    'receipts_reviewed',(select count(*) from facodi.kf_bridge_receipts where status='reviewed'),
    'receipts_applied',(select count(*) from facodi.kf_bridge_receipts where status='applied'),
    'receipts_rejected',(select count(*) from facodi.kf_bridge_receipts where status='rejected'),
    'drafts_assembled',(select count(*) from facodi.kf_bridge_receipts where payload->>'assembly_state'='draft_assembled'),
    'published_objects',(select count(*) from facodi.learning_objects where published),
    'courses',(select count(*) from facodi.courses where published),
    'units',(select count(*) from facodi.curricular_units where published),
    'sequences',(select count(*) from facodi.learning_objects where published and object_type='playlist'),
    'pending_suggestions',(select count(*) from facodi.resource_suggestions where status='pending'),
    'candidates',(select count(*) from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where u.published and c.published and not exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=u.learning_object_id and r.relation_type='contains' and o.object_type='playlist' and o.published) and not exists(select 1 from facodi.unit_videos v where v.curricular_unit_id=u.id))
  ) into metrics;
  if p_curation_probe is not null then metrics:=metrics||jsonb_build_object('kf_curation_preflight',p_curation_probe); end if;
  select status into result_status from extensions.http_post(target, metrics::text, 'application/json');
  if result_status < 200 or result_status >= 300 then raise exception 'KF webhook HTTP status %',result_status; end if;
  return result_status;
exception when others then
  raise exception 'KF snapshot delivery failed; inspect the Odoo automation and network configuration';
end;
$function$
;
select facodi.kf_prepare_reference_delivery_v1(134,'ae1ee0de-9cd2-492a-95c5-a7882abbf1c0','A cerâmica de Ossonoba constitui um exemplo complementar de cultura material e produção no mundo romano, temas do resumo curricular de Arqueologia Romana. A associação já é pública; a referência não demonstra revisão integral nem cobre a UC.');
