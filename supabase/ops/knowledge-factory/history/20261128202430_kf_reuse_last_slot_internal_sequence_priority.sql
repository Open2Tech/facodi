CREATE OR REPLACE FUNCTION facodi.kf_claim_curricular_reuse_review_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item jsonb; token uuid:=gen_random_uuid(); job uuid; candidate jsonb;
begin
 if not pg_try_advisory_xact_lock(391726,29) then return jsonb_build_object('reason','busy');end if;
 update facodi.analysis_jobs set status='failed',error_code='lease_expired',lease_token=null,lease_expires_at=null,completed_at=now()
 where request_source='kf_curricular_reuse_ai_v1' and status='running' and lease_expires_at<=now();
 if exists(select 1 from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and status='running') then return jsonb_build_object('reason','running');end if;
 if (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=3 then return jsonb_build_object('reason','daily_limit');end if;
 select x into item from jsonb_array_elements(facodi.kf_curricular_reuse_discovery_v1()->'items') with ordinality as a(x,ord)
 where x->>'decision'='topic_review' and x->>'both_summaries_detailed'='true' and x->>'modality_specific'='false'
 and not exists(select 1 from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.learning_object_id::text=x->>'resource_id' and j.input_payload->>'unit_id'=x->>'unit_id' and j.input_payload->>'evidence_digest'=x->>'evidence_digest' and (j.status in ('needs_review','succeeded','running') or j.created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'))
 and (select count(*) from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.learning_object_id::text=x->>'resource_id' and j.input_payload->>'unit_id'=x->>'unit_id' and j.input_payload->>'evidence_digest'=x->>'evidence_digest')<2
 order by case when (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')=2 then not (x->>'object_type'='playlist' and x->>'resource_url' is null) else false end, ord limit 1;
 if item is null then return jsonb_build_object('reason','empty');end if;
 select jsonb_build_object('id',u.id,'code',u.code,'title',u.title,'summary',left(u.summary,1600),'slug',u.code,'course_code',c.code,'course_slug',c.slug,'course_title',c.title) into candidate from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where u.id=(item->>'unit_id')::uuid;
 insert into facodi.analysis_jobs(learning_object_id,input_url,job_type,status,current_step,request_source,attempts,input_payload,started_at,lease_token,lease_expires_at)
 values((item->>'resource_id')::uuid,item->>'resource_url','match_video_to_curriculum','running','catalog_topic_review','kf_curricular_reuse_ai_v1',1,jsonb_build_object('contract','curricular_reuse_ai.v1','unit_id',item->>'unit_id','evidence_digest',item->>'evidence_digest','snapshot',item),now(),token,now()+interval '5 minutes') returning id into job;
 return jsonb_build_object('reason','claimed','job_id',job,'lease_token',token,'item',item,'candidate',candidate);
end $function$
;

