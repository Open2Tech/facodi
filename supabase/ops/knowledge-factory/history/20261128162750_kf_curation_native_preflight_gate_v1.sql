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
 'kf_demand_plan',facodi.kf_demand_plan_v1(), 'kf_curation_manifest',facodi.kf_curation_manufacturing_manifest_v1(), 'kf_curation_release_receipts',facodi.kf_curation_release_receipts_v1(),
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
revoke all on function facodi.kf_push_operational_snapshot(jsonb) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_push_operational_snapshot(jsonb) to postgres;
create or replace function facodi.kf_push_operational_snapshot() returns integer language sql security invoker set search_path='' as $$ select facodi.kf_push_operational_snapshot(null::jsonb) $$;
create or replace function facodi.kf_verify_odoo_curation_preflight_v1(p_receipt uuid,p_order_id text,p_qcs jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r facodi.kf_bridge_receipts%rowtype; nonce text:=gen_random_uuid()::text; ph text; k text; db text; hdr extensions.http_header[]; resp extensions.http_response; rows jsonb; desc_html text; marker text;
begin
 select * into r from facodi.kf_bridge_receipts where id=p_receipt and payload->>'contract'='curation_association.v1';
 if not found then return jsonb_build_object('ok',false,'reason','odoo_preflight_receipt_missing'); end if;
 if coalesce(p_order_id,'') !~ '^[1-9][0-9]{0,8}$' or jsonb_typeof(p_qcs) is distinct from 'array' then return jsonb_build_object('ok',false,'reason','odoo_preflight_invalid_scope'); end if;
 if jsonb_array_length(p_qcs)<>4 or (select count(distinct v) from jsonb_array_elements(p_qcs) v where jsonb_typeof(v)='number' and v::text ~ '^[1-9][0-9]{0,8}$')<>4 then return jsonb_build_object('ok',false,'reason','odoo_preflight_invalid_scope'); end if;
 ph:=encode(sha256(convert_to(r.payload::text,'UTF8')),'hex');
 perform facodi.kf_push_operational_snapshot(jsonb_build_object('nonce',nonce,'receipt_id',r.id,'payload_hash',ph,'mission_id',r.source_task_id,'order_id',p_order_id,'passed_qc_ids',p_qcs,'manifest_digest',r.payload->>'manifest_digest','unit_id',r.payload->>'unit_id','resource_id',r.payload->>'resource_id','job_id',r.payload->>'job_id'));
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
 if k is null then return jsonb_build_object('ok',false,'reason','odoo_preflight_credential_missing'); end if;
 hdr:=array[extensions.http_header('Authorization','bearer '||k)];
 select decrypted_secret into db from vault.decrypted_secrets where name='facodi_kf_odoo_database';
 if db is not null and db ~ '^[a-zA-Z0-9_-]{1,100}$' then hdr:=hdr||extensions.http_header('X-Odoo-Database',db); end if;
 if not extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','5000') then return jsonb_build_object('ok',false,'reason','odoo_preflight_timeout_config'); end if;
 select * into resp from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/project.task/search_read',hdr,'application/json','{"domain":[["id","=",109],["project_id","=",1],["company_id","=",1]],"fields":["id","description","write_date"],"limit":1}')::extensions.http_request);
 perform extensions.http_reset_curlopt();
 if resp.status<>200 or length(resp.content)>500000 then return jsonb_build_object('ok',false,'reason','odoo_preflight_read_failed'); end if;
 rows:=resp.content::jsonb;
 if jsonb_typeof(rows) is distinct from 'array' then return jsonb_build_object('ok',false,'reason','odoo_preflight_invalid_response'); end if;
 if jsonb_array_length(rows)<>1 or rows->0->>'id' is distinct from '109' then return jsonb_build_object('ok',false,'reason','odoo_preflight_invalid_response'); end if;
 desc_html:=rows->0->>'description';
 marker:='KF-CURATION-PREFLIGHT-v1|'||nonce||'|'||r.id||'|'||ph||'|';
 if strpos(coalesce(desc_html,''),'<p>'||marker||'pass</p>')>0 and strpos(desc_html,'<p>'||marker||'blocked</p>')=0 then return jsonb_build_object('ok',true,'reason','odoo_preflight_pass','receipt_id',r.id,'payload_hash',ph,'observed_at',clock_timestamp()); end if;
 if strpos(coalesce(desc_html,''),'<p>'||marker||'blocked</p>')>0 then return jsonb_build_object('ok',false,'reason','odoo_preflight_quality_blocked'); end if;
 return jsonb_build_object('ok',false,'reason','odoo_preflight_no_fresh_proof');
exception when others then perform extensions.http_reset_curlopt(); return jsonb_build_object('ok',false,'reason','odoo_preflight_transport_error');
end $$;
revoke all on function facodi.kf_verify_odoo_curation_preflight_v1(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_verify_odoo_curation_preflight_v1(uuid,text,jsonb) to postgres;
CREATE OR REPLACE FUNCTION facodi.kf_release_curation_association_v1(p_receipt uuid, p_dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r facodi.kf_bridge_receipts%rowtype; a facodi.kf_release_authorizations%rowtype; s jsonb; m jsonb; candidate jsonb; rev jsonb; uid uuid; rid uuid; parent_id uuid; legacy_id uuid; vid text; original_title text; seq integer; relation_id uuid; uv_id uuid; meta jsonb; preflight jsonb;
begin
 select * into r from facodi.kf_bridge_receipts where id=p_receipt for update;
 if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
 if r.payload->>'contract' is distinct from 'curation_association.v1' or r.payload->>'scope' is distinct from 'original_youtube_reference' then return jsonb_build_object('ok',false,'reason','contract_mismatch'); end if;
 if r.status='applied' then return jsonb_build_object('ok',true,'applied',false,'reason','already_applied'); end if;
 if r.status<>'reviewed' or r.payload->>'decision' is distinct from 'pass' or r.payload->>'editorial_decision' is distinct from 'pass' or r.payload->>'release_mode' is distinct from 'scheduled' or r.payload->>'release_authorization' is distinct from 'editorial_admin' then return jsonb_build_object('ok',false,'reason','unapproved'); end if;
 select * into a from facodi.kf_release_authorizations where receipt_id=r.id for update;
 if not found or a.revoked_at is not null or a.expires_at<=now() or a.payload_hash is distinct from encode(sha256(convert_to(r.payload::text,'UTF8')),'hex') then return jsonb_build_object('ok',false,'reason','authorization_missing_or_stale'); end if;
 if not pg_input_is_valid(coalesce(r.payload->>'unit_id',''),'uuid') or not pg_input_is_valid(coalesce(r.payload->>'resource_id',''),'uuid') or coalesce(r.payload->>'manifest_digest','') !~ '^[0-9a-f]{64}$' or coalesce(r.payload->>'candidate_digest','') !~ '^[0-9a-f]{64}$' or r.payload->>'mission_id' is distinct from r.source_task_id::text then return jsonb_build_object('ok',false,'reason','invalid_identity'); end if;
 rev:=r.payload->'review';
 if jsonb_typeof(rev) is distinct from 'object' or rev->'curriculum_current_verified' is distinct from 'true'::jsonb or rev->'independent_review_passed' is distinct from 'true'::jsonb or rev->'reference_rights_verified' is distinct from 'true'::jsonb or rev->>'fit' is distinct from 'supplementary' or length(btrim(coalesce(rev->>'reviewer',''))) not between 3 and 200 or length(btrim(coalesce(rev->>'evidence',''))) not between 80 and 4000 or coalesce(rev->>'syllabus_url','') !~ '^https://' or coalesce(rev->>'odoo_order_id','') !~ '^[1-9][0-9]*$' then return jsonb_build_object('ok',false,'reason','review_evidence_missing'); end if;
 if jsonb_typeof(rev->'passed_qc_ids') is distinct from 'array' then return jsonb_build_object('ok',false,'reason','quality_evidence_missing'); end if;
 if jsonb_array_length(rev->'passed_qc_ids')<>4 or (select count(distinct x) from jsonb_array_elements_text(rev->'passed_qc_ids') x where x ~ '^[1-9][0-9]*$')<>4 then return jsonb_build_object('ok',false,'reason','quality_evidence_missing'); end if;
 uid:=(r.payload->>'unit_id')::uuid; rid:=(r.payload->>'resource_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended('kf-curation-release:'||uid,0));
 select u.learning_object_id into parent_id from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects o on o.id=u.learning_object_id where u.id=uid and u.published and u.status='active' and c.published and c.status='active' and o.published and o.status='active' and o.object_type='curricular_unit' for update of u,c,o;
 if not found then return jsonb_build_object('ok',false,'reason','unit_not_public'); end if;
 select o.source_id,o.title into vid,original_title from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=o.source_id and y.status='published' where o.id=rid and o.published and o.status='active' and o.object_type='video' and o.source_id ~ '^[A-Za-z0-9_-]{11}$' and o.source_url='https://www.youtube.com/watch?v='||o.source_id for update of o,y;
 if not found then return jsonb_build_object('ok',false,'reason','resource_not_public'); end if;
 select id into legacy_id from public.videos where youtube_id=vid for update;
 if not found or (select count(*) from public.videos where youtube_id=vid)<>1 then return jsonb_build_object('ok',false,'reason','legacy_identity_missing_or_duplicate'); end if;
 if exists(select 1 from facodi.learning_object_relations where parent_object_id=parent_id and child_object_id=rid) or exists(select 1 from facodi.unit_videos where curricular_unit_id=uid and video_id=legacy_id) then return jsonb_build_object('ok',false,'reason','existing_association'); end if;
 s:=facodi.kf_curation_candidate_snapshot_v1(uid,rid);
 if s is null or encode(sha256(convert_to(s::text,'UTF8')),'hex') is distinct from r.payload->>'candidate_digest' then return jsonb_build_object('ok',false,'reason','candidate_version_conflict'); end if;
 select x into m from jsonb_array_elements(facodi.kf_curation_manufacturing_manifest_v1()) x where x->>'unit_id'=uid::text and x->>'digest'=r.payload->>'manifest_digest' and x->>'supplementary'='1';
 if m is null then return jsonb_build_object('ok',false,'reason','manifest_version_conflict'); end if;
 select x into candidate from jsonb_array_elements(m->'assessments') x where x->>'resource_id'=rid::text and x->>'decision'='supplementary_candidate' and x->>'job_id'=r.payload->>'job_id' and x->>'snapshot_digest'=r.payload->>'candidate_digest';
 if candidate is null or candidate->>'title' is distinct from original_title then return jsonb_build_object('ok',false,'reason','candidate_evidence_conflict'); end if;
 if exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=rid and h.youtube_id=vid and h.consecutive_unavailable_days>=2) then return jsonb_build_object('ok',false,'reason','source_incident_open'); end if;
 preflight:=facodi.kf_verify_odoo_curation_preflight_v1(r.id,rev->>'odoo_order_id',rev->'passed_qc_ids');
 if preflight->>'ok' is distinct from 'true' then return preflight; end if;
 if p_dry_run is distinct from false then return jsonb_build_object('ok',true,'applied',false,'reason','validated','unit_id',uid,'resource_id',rid); end if;
 select greatest(coalesce((select max(position) from facodi.unit_videos where curricular_unit_id=uid),0),coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=parent_id and relation_type='contains'),0))+1 into seq;
 meta:=jsonb_build_object('review_status','approved','review_scope','kf_curated_original_reference','level','supplementary_topic_matched','publication_scope','original_youtube_reference','kf_release_receipt_id',r.id,'full_playback_reviewed',false);
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(parent_id,rid,'contains',seq,'kf_curation_release_v1',meta) returning id into relation_id;
 insert into facodi.unit_videos(curricular_unit_id,video_id,position,metadata) values(uid,legacy_id,seq,meta) returning id into uv_id;
 update facodi.kf_bridge_receipts set status='applied',payload=payload||jsonb_build_object('relation_id',relation_id,'unit_video_id',uv_id,'applied_at',now(),'release_channel','scheduled_editorial_admin') where id=r.id;
 return jsonb_build_object('ok',true,'applied',true,'receipt_id',r.id,'relation_id',relation_id,'unit_video_id',uv_id);
end $function$
;
CREATE OR REPLACE FUNCTION facodi.kf_run_approved_curation_release_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare rid uuid; result jsonb;
begin
 if not pg_try_advisory_xact_lock(391726,24) then return jsonb_build_object('ok',true,'reason','busy'); end if;
 select r.id into rid from facodi.kf_bridge_receipts r join facodi.kf_release_authorizations a on a.receipt_id=r.id and a.revoked_at is null and a.expires_at>now() and a.payload_hash=encode(sha256(convert_to(r.payload::text,'UTF8')),'hex') where r.status='reviewed' and r.payload->>'contract'='curation_association.v1' and r.payload->>'decision'='pass' and r.payload->>'editorial_decision'='pass' and r.payload->>'release_mode'='scheduled' and r.payload->>'release_authorization'='editorial_admin' order by r.created_at,r.id for update of r skip locked limit 1;
 if not found then return jsonb_build_object('ok',true,'reason','empty'); end if;
 result:=facodi.kf_release_curation_association_v1(rid,false);
 if result->>'ok'='false' and coalesce(result->>'reason','') not like 'odoo_preflight_%' then update facodi.kf_bridge_receipts set status='rejected',payload=payload||jsonb_build_object('release_failure',result,'release_failed_at',now()) where id=rid; end if;
 return result;
end $function$
;

