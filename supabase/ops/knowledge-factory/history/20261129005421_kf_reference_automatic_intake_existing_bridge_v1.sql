create or replace function facodi.kf_pull_reference_intake_v1() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare candidates jsonb; c jsonb; tasks jsonb; task jsonb; k text; db text; headers extensions.http_header[]; resp extensions.http_response; rid uuid; tid integer; relation uuid; why text; tag text;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('facodi.kf_pull_reference_intake_v1',0)) then return jsonb_build_object('ok',true,'reason','busy');end if;
 candidates:=facodi.kf_reference_intake_candidates_v1();
 if jsonb_array_length(candidates)=0 then return jsonb_build_object('ok',true,'reason','empty');end if;
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
 if k is null or length(k)<20 then return jsonb_build_object('ok',false,'reason','credential_unavailable');end if;
 headers:=array[extensions.http_header('Authorization','bearer '||k)];
 select decrypted_secret into db from vault.decrypted_secrets where name='facodi_kf_odoo_database';
 if db is not null and db~'^[a-zA-Z0-9_-]{1,100}$' then headers:=headers||extensions.http_header('X-Odoo-Database',db);end if;
 perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','5000');
 select * into resp from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/project.task/search_read',headers,'application/json',jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('project_id','=',1),jsonb_build_array('company_id','=',1),jsonb_build_array('stage_id','=',15),jsonb_build_array('name','=like','KF · Produção v1 · Referência · %'),jsonb_build_array('description','ilike','KF-REFERENCE-AUTO-v1: ')),'fields',jsonb_build_array('id','name','description'),'limit',2,'order','id asc')::text)::extensions.http_request);
 perform extensions.http_reset_curlopt();
 if resp.status<>200 then return jsonb_build_object('ok',false,'reason','task_http','status',resp.status);end if;
 if length(resp.content)>30000 then return jsonb_build_object('ok',false,'reason','oversize_tasks');end if;
 tasks:=resp.content::jsonb;
 if jsonb_typeof(tasks) is distinct from 'array' or jsonb_array_length(tasks)>1 then return jsonb_build_object('ok',false,'reason','ambiguous_intake');end if;
 if jsonb_array_length(tasks)=0 then return jsonb_build_object('ok',true,'reason','awaiting_mission');end if;
 task:=tasks->0;
 if coalesce(task->>'id','') !~ '^[1-9][0-9]{0,8}$' then return jsonb_build_object('ok',false,'reason','invalid_task');end if;
 tid:=(task->>'id')::integer;
 for c in select value from jsonb_array_elements(candidates) loop
  relation:=(c->>'relation_id')::uuid;
  tag:='KF-REFERENCE-AUTO-v1: '||relation::text;
  if task->>'name' is distinct from 'KF · Produção v1 · Referência · '||(c->>'unit_code')||' · '||(c->>'source_id') or position(tag||'</p>' in coalesce(task->>'description',''))=0 or position('KF-MRP: KF-REFERENCE</p>' in coalesce(task->>'description',''))=0 or position('KF-QTY: 1</p>' in coalesce(task->>'description',''))=0 or position('UC: '||(c->>'unit_code')||' · '||(c->>'course_slug')||'</p>' in coalesce(task->>'description',''))=0 or position('https://www.youtube.com/watch?v='||(c->>'source_id') in coalesce(task->>'description',''))=0 then continue;end if;
  why:=c->>'context';
  begin
   rid:=facodi.kf_prepare_reference_delivery_v1(tid,relation,why);
   return jsonb_build_object('ok',true,'reason','receipt_prepared','task_id',tid,'receipt_id',rid);
  exception when others then
   perform extensions.http_reset_curlopt();
   insert into facodi.kf_bridge_receipts(source_task_id,event_key,status,payload) values(tid,'kf:reference-intake-failed:v1:'||relation::text,'rejected',jsonb_build_object('contract','reference_intake_failure.v1','relation_id',relation,'reason','source_or_scope_unverified','sqlstate',SQLSTATE,'retry_policy','operator_review')) on conflict(event_key) do nothing;
   return jsonb_build_object('ok',false,'reason','source_or_scope_unverified','task_id',tid);
  end;
 end loop;
 return jsonb_build_object('ok',true,'reason','mission_not_currently_eligible');
exception when others then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',false,'reason','intake_outbox_error','sqlstate',SQLSTATE);
end $$;
revoke all on function facodi.kf_pull_reference_intake_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_pull_reference_intake_v1() to postgres;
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
 'kf_reference_intake',facodi.kf_reference_intake_candidates_v1(),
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
CREATE OR REPLACE FUNCTION facodi.kf_run_diagnosis_delivery_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r jsonb; reference_result jsonb; intake_result jsonb;
begin
 r:=facodi.kf_pull_diagnosis_delivery_v1();
 if r->>'ok' is distinct from 'true' then raise exception 'KF diagnosis outbox failed: %',coalesce(r->>'reason','unknown'); end if;
 reference_result:=facodi.kf_pull_reference_delivery_v1();
 if reference_result->>'ok' is distinct from 'true' then raise warning 'KF reference outbox pending: %',coalesce(reference_result->>'reason','unknown'); end if;
 intake_result:=facodi.kf_pull_reference_intake_v1();
 if intake_result->>'ok' is distinct from 'true' then raise warning 'KF reference intake pending: %',coalesce(intake_result->>'reason','unknown'); end if;
 return r||jsonb_build_object('reference_delivery',reference_result,'reference_intake',intake_result);
end $function$
;
