create or replace function facodi.kf_prepare_curation_receipts_from_odoo_v1()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare k text; db text; hdr extensions.http_header[]; resp extensions.http_response; records jsonb; task jsonb; manifest jsonb; candidate jsonb; mid integer; des text; result jsonb; created integer:=0; matched integer:=0;
begin
 if not pg_try_advisory_xact_lock(391726,25) then return jsonb_build_object('ok',true,'reason','busy'); end if;
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
 if k is null then return jsonb_build_object('ok',false,'reason','credential_missing'); end if;
 hdr:=array[extensions.http_header('Authorization','bearer '||k)];
 select decrypted_secret into db from vault.decrypted_secrets where name='facodi_kf_odoo_database';
 if db is not null and db ~ '^[a-zA-Z0-9_-]{1,100}$' then hdr:=hdr||extensions.http_header('X-Odoo-Database',db); end if;
 if not extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','5000') then return jsonb_build_object('ok',false,'reason','timeout_config'); end if;
 select * into resp from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/project.task/search_read',hdr,'application/json',jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('project_id','=',1),jsonb_build_array('company_id','=',1),jsonb_build_array('stage_id','in',jsonb_build_array(17,18,19)),jsonb_build_array('name','=like','KF · Produção v1 · Curadoria · %'),jsonb_build_array('id','not in',coalesce((select jsonb_agg(distinct source_task_id) from facodi.kf_bridge_receipts where payload->>'contract'='curation_association.v1'),'[]'::jsonb))),'fields',jsonb_build_array('id','name','description','stage_id'),'limit',20,'order','id asc')::text)::extensions.http_request);
 perform extensions.http_reset_curlopt();
 if resp.status<>200 or length(resp.content)>1000000 then return jsonb_build_object('ok',false,'reason','odoo_read_failed','http_status',resp.status); end if;
 records:=resp.content::jsonb;
 if jsonb_typeof(records) is distinct from 'array' then return jsonb_build_object('ok',false,'reason','invalid_response'); end if;
 if jsonb_array_length(records)>20 then return jsonb_build_object('ok',false,'reason','invalid_scope'); end if;
 for task in select x from jsonb_array_elements(records) x loop
   if coalesce(task->>'id','') !~ '^[1-9][0-9]{0,8}$' or task->'stage_id'->>0 not in ('17','18','19') then continue; end if;
   mid:=(task->>'id')::int; des:=task->>'description';
   if des is null or length(des)>100000 or strpos(des,'KF-MRP: KF-CURATION<')=0 or strpos(des,'KF-QTY: 1<')=0 then continue; end if;
   for manifest in select x from jsonb_array_elements(facodi.kf_curation_manufacturing_manifest_v1()) x where x->>'supplementary'='1' and x->>'scope'='curation_report_only' loop
     if task->>'name' is distinct from 'KF · Produção v1 · Curadoria · '||(manifest->>'unit_title') or strpos(des,'KF-CURATION-REPORT-v1: '||(manifest->>'digest')||'<')=0 or strpos(des,'Supabase UC UUID: '||(manifest->>'unit_id')||'<')=0 then continue; end if;
     select x into candidate from jsonb_array_elements(manifest->'assessments') x where x->>'decision'='supplementary_candidate';
     if candidate is null or strpos(des,candidate->>'resource_id')=0 or strpos(des,candidate->>'job_id')=0 or strpos(des,candidate->>'url')=0 then continue; end if;
     matched:=matched+1;
     result:=facodi.kf_prepare_curation_release_v1(mid,(manifest->>'unit_id')::uuid,(candidate->>'resource_id')::uuid);
     if result->>'ok'='true' then created:=created+1; end if;
     exit;
   end loop;
   if created>=3 then exit;end if;
 end loop;
 return jsonb_build_object('ok',true,'reason',case when created>0 then 'curation_receipts_prepared' else 'empty' end,'matched',matched,'prepared',created);
exception when others then perform extensions.http_reset_curlopt(); return jsonb_build_object('ok',false,'reason','curation_intake_transport_error');
end $$;
revoke all on function facodi.kf_prepare_curation_receipts_from_odoo_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_prepare_curation_receipts_from_odoo_v1() to postgres;
create or replace function facodi.kf_curation_pending_receipts_v1()
returns jsonb language sql stable security invoker set search_path='' as $$
select coalesce(jsonb_agg(to_jsonb(q) order by q.mission_id,q.receipt_id),'[]'::jsonb) from (
 select id receipt_id,source_task_id mission_id,payload->>'manifest_digest' manifest_digest,payload->>'unit_id' unit_id,payload->>'resource_id' resource_id,payload->>'job_id' job_id,status
 from facodi.kf_bridge_receipts where payload->>'contract'='curation_association.v1' and status in ('received','reviewed') order by created_at,id limit 100
) q;
$$;
revoke all on function facodi.kf_curation_pending_receipts_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_curation_pending_receipts_v1() to postgres;
CREATE OR REPLACE FUNCTION facodi.kf_pull_odoo_outbox_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare api_key text; response extensions.http_response; records jsonb; t jsonb; notes jsonb; draft jsonb; qa jsonb; tid integer; kind text; event text; rid uuid; db_name text; headers extensions.http_header[];
begin
 if not pg_try_advisory_xact_lock(391726,2) then return jsonb_build_object('ok',true,'reason','busy'); end if;
 select decrypted_secret into api_key from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
 if api_key is null or length(api_key)<20 then return jsonb_build_object('ok',false,'reason','read_credential_not_configured'); end if;
 headers:=array[extensions.http_header('Authorization','bearer '||api_key)];
 select decrypted_secret into db_name from vault.decrypted_secrets where name='facodi_kf_odoo_database';
 if db_name is not null and db_name ~ '^[a-zA-Z0-9_-]{1,100}$' then headers:=headers||extensions.http_header('X-Odoo-Database',db_name); end if;
 select * into response from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/project.task/search_read',headers,'application/json',jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('id','not in',coalesce((select jsonb_agg(distinct source_task_id) from facodi.kf_bridge_receipts),'[]'::jsonb)),jsonb_build_array('project_id','=',1),jsonb_build_array('company_id','=',1),jsonb_build_array('parent_id','in',jsonb_build_array(111,120)),jsonb_build_array('stage_id','in',jsonb_build_array(18,19,20,21)),'|',jsonb_build_array('name','=like','KF · Checkpoint v1 · %'),jsonb_build_array('name','=like','KF · Course lesson v1 · %')),'fields',jsonb_build_array('id','name','parent_id','stage_id'),'limit',40,'order','id asc')::text)::extensions.http_request);
 if response.status<>200 then return jsonb_build_object('ok',false,'reason','odoo_task_http','status',response.status); end if;
 records:=response.content::jsonb;
 if jsonb_typeof(records) is distinct from 'array' then return jsonb_build_object('ok',false,'reason','invalid_odoo_response'); end if;
 for t in select x from jsonb_array_elements(records) x loop
   if coalesce(t->>'id','') !~ '^[0-9]{1,9}$' then continue; end if;
   tid:=(t->>'id')::integer;
   if exists(select 1 from facodi.kf_bridge_receipts where source_task_id=tid) then continue; end if;
   if t->'parent_id'->>0='111' and t->>'name' like 'KF · Checkpoint v1 · %' then kind:='checkpoint_question.v1';
   elsif t->'parent_id'->>0='120' and t->>'name' like 'KF · Course lesson v1 · %' then kind:='community_course_generation.v1';
   else continue; end if;
   select * into response from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/mail.message/search_read',headers,'application/json',jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('model','=','project.task'),jsonb_build_array('res_id','=',tid),jsonb_build_array('subject','in',case when kind='checkpoint_question.v1' then jsonb_build_array('KF-CHECKPOINT-DRAFT-v1','KF-CHECKPOINT-QA-v1','KF-CHECKPOINT-EXCEPTION-v1') else jsonb_build_array('KF-COURSE-LESSON-DRAFT-v1','KF-COURSE-LESSON-QA-v1','KF-COURSE-LESSON-EXCEPTION-v1') end)),'fields',jsonb_build_array('id','subject','body','res_id','date'),'limit',6,'order','id asc')::text)::extensions.http_request);
   if response.status<>200 then return jsonb_build_object('ok',false,'reason','odoo_note_http','status',response.status); end if;
   notes:=response.content::jsonb;
   if jsonb_typeof(notes) is distinct from 'array' or length(notes::text)>40000 then return jsonb_build_object('ok',false,'reason','invalid_notes'); end if;
   if exists(select 1 from jsonb_array_elements(notes) x where x->>'res_id' is distinct from tid::text) then return jsonb_build_object('ok',false,'reason','note_scope_mismatch'); end if;
   if jsonb_array_length(notes)=0 then continue; end if;
   if t->'stage_id'->>0 <> '21' and (not exists(select 1 from jsonb_array_elements(notes) x where x->>'subject' in ('KF-CHECKPOINT-DRAFT-v1','KF-COURSE-LESSON-DRAFT-v1')) or not exists(select 1 from jsonb_array_elements(notes) x where x->>'subject' in ('KF-CHECKPOINT-QA-v1','KF-COURSE-LESSON-QA-v1'))) then continue; end if;
   event:='odoo:edu-facodi:outbox-v1:'||tid;
   insert into facodi.kf_bridge_receipts(source_task_id,event_key,payload,status) values(tid,event,jsonb_build_object('contract',kind,'task_name',t->>'name','parent_id',t->'parent_id'->>0,'odoo_stage',t->'stage_id'->>0,'notes',notes,'source','odoo_json2_read','editorial_decision',case when t->'stage_id'->>0='21' then 'reject' else 'pending' end),case when t->'stage_id'->>0='21' then 'rejected' else 'received' end) on conflict(event_key) do nothing returning id into rid;
   return jsonb_build_object('ok',true,'reason','received','receipt_id',rid,'task_id',tid);
 end loop;
 return facodi.kf_prepare_curation_receipts_from_odoo_v1();
exception when others then return jsonb_build_object('ok',false,'reason','outbox_transport_error');
end $function$
;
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
    'schema_version',1,
 'kf_demand_plan',facodi.kf_demand_plan_v1(), 'kf_curation_manifest',facodi.kf_curation_manufacturing_manifest_v1(), 'kf_curation_release_receipts',facodi.kf_curation_release_receipts_v1(), 'kf_curation_pending_receipts',facodi.kf_curation_pending_receipts_v1(),
 'kf_remote_audit',coalesce((select result||jsonb_build_object('age_hours',greatest(0,floor(extract(epoch from (clock_timestamp()-observed_at))/3600)::int)) from facodi.kf_mirror_remote_audit order by audit_day desc limit 1),jsonb_build_object('reason','not_run','age_hours',0)),
 'kf_assurance_v1',jsonb_build_object('mirror',facodi.kf_mirror_health_v1(),'resource_av_batches',facodi.kf_mrp_resource_av_assurance_v1(),'resource_av',jsonb_build_object('task_id',125,'expected',5,'scope','partial_av_cross_provider','job_ids',(select coalesce(jsonb_agg(distinct a.id::text),'[]'::jsonb) from facodi.analysis_jobs a join facodi.video_classifications v on v.video_id=a.video_id and v.metadata->>'kf_av_evidence_job_id'=a.id::text join facodi.learning_objects o on o.id=a.learning_object_id where a.request_source='kf_private_candidate_review_v1' and a.status='needs_review' and a.result_payload->'kf_av_async'->>'outcome'='partial_av_evidence' and v.metadata->>'kf_av_consensus'='cross_provider_strong_match' and v.status='needs_review' and v.needs_review and o.status='draft' and not o.published and o.metadata->>'editorial_batch'='facodi-kf-legacy-studio-20261127'))),
 'kf_av_health',(select jsonb_build_object('total',count(*),'running',count(*) filter(where outcome='running'),'partial',count(*) filter(where outcome='partial_av_evidence'),'metadata_only',count(*) filter(where outcome='metadata_only_or_no_av'),'failed',count(*) filter(where outcome not in ('running','partial_av_evidence','metadata_only_or_no_av','not_attempted')),'not_attempted',count(*) filter(where outcome='not_attempted')) from (select case when result_payload->'kf_av_async'->>'outcome'='running' and (result_payload->'kf_av_async'->>'expires_at')::timestamptz<now() then 'expired' else coalesce(result_payload->'kf_av_async'->>'outcome',result_payload->'kf_av_review'->>'outcome','not_attempted') end outcome from facodi.analysis_jobs where request_source='kf_private_candidate_review_v1') av),
 'kf_mrp_source_evidence',facodi.kf_mrp_source_evidence_v1(),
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

