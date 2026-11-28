CREATE OR REPLACE FUNCTION facodi.kf_claim_curricular_reuse_review_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item jsonb; token uuid:=gen_random_uuid(); job uuid; candidate jsonb; prior facodi.analysis_jobs%rowtype; confirmation_allowed boolean;
begin
 if not pg_try_advisory_xact_lock(391726,29) then return jsonb_build_object('reason','busy');end if;
 update facodi.analysis_jobs set status='failed',error_code='lease_expired',lease_token=null,lease_expires_at=null,completed_at=now()
 where request_source='kf_curricular_reuse_ai_v1' and status='running' and lease_expires_at<=now();
 if exists(select 1 from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and status='running') then return jsonb_build_object('reason','running');end if;
 -- A single explicitly acknowledged restored quota may resume an existing confirmation, not start a fourth primary.
 if (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=3 and not exists(select 1 from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.status='needs_review' and j.result_payload->'quota_restoration'->>'day'=to_char(now() at time zone 'UTC','YYYY-MM-DD') and j.result_payload->'assessment'->'confirmation'->>'error'='ai_quota' and not exists(select 1 from facodi.analysis_jobs x where x.input_payload->>'prior_assessment_job_id'=j.id::text)) then return jsonb_build_object('reason','daily_limit');end if;
 confirmation_allowed:=not exists(select 1 from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.result_payload->'assessment'->'confirmation'->>'error'='ai_quota' and coalesce(j.result_payload->'quota_restoration'->>'day','')<>to_char(now() at time zone 'UTC','YYYY-MM-DD') and j.completed_at>now()-interval '24 hours');
 if confirmation_allowed then
 select j.* into prior from facodi.analysis_jobs j
 join facodi.curricular_units u on u.id::text=j.input_payload->>'unit_id'
 join facodi.curricular_units d on d.id::text=j.input_payload->'snapshot'->>'donor_unit_id'
 join facodi.learning_objects o on o.id=j.learning_object_id
 join facodi.courses c on c.id=u.course_id join facodi.courses dc on dc.id=d.course_id
 where j.request_source='kf_curricular_reuse_ai_v1' and j.status='needs_review'
 and j.result_payload->'supplementary_release' is null
 and (j.result_payload->'assessment'->'confirmation'->>'error'='ai_quota' or j.result_payload->'assessment'->'confirmation_deferred'='true')
 and (j.completed_at<=now()-interval '24 hours' or j.result_payload->'quota_restoration'->>'day'=to_char(now() at time zone 'UTC','YYYY-MM-DD'))
 and j.result_payload->'assessment'->>'provider' in ('gemini','openai')
 and j.result_payload->'assessment'->'matches'->0->>'fit'='strong'
 and j.result_payload->'assessment'->'matches'->0->'grounded'='true'::jsonb
 and j.result_payload->'assessment'->'matches'->0->>'unit_id'=u.id::text
 and o.object_type='playlist' and o.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and o.source_url is null
 and u.published and d.published and c.published and dc.published and o.published
 and u.status='active' and d.status='active' and c.status='active' and dc.status='active' and o.status='active'
 and c.institution=dc.institution and lower(btrim(u.title))=lower(btrim(d.title))
 and u.code=j.input_payload->'snapshot'->>'unit_code' and d.code=j.input_payload->'snapshot'->>'donor_code'
 and c.slug=j.input_payload->'snapshot'->>'course_slug' and dc.slug=j.input_payload->'snapshot'->>'donor_course'
 and left(u.summary,1600)=j.input_payload->'snapshot'->>'target_summary' and left(d.summary,1600)=j.input_payload->'snapshot'->>'donor_summary'
 and o.title=j.input_payload->'snapshot'->>'resource_title' and left(o.description,1000)=j.input_payload->'snapshot'->>'resource_description'
 and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=d.learning_object_id and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved')
 and not exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=u.learning_object_id and r.child_object_id=o.id and r.relation_type='contains')
 and (select count(*) from facodi.analysis_jobs x where x.request_source=j.request_source and x.learning_object_id=j.learning_object_id and x.input_payload->>'unit_id'=u.id::text and x.input_payload->>'evidence_digest'=j.input_payload->>'evidence_digest')=1
 order by j.completed_at,j.id limit 1;
 if found then item:=prior.input_payload->'snapshot';end if;
 end if;
 if item is null then
 if (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=3 then return jsonb_build_object('reason','daily_limit');end if;
 select x into item from jsonb_array_elements(facodi.kf_curricular_reuse_discovery_v1()->'items') with ordinality as a(x,ord)
 where x->>'decision'='topic_review' and x->>'both_summaries_detailed'='true' and x->>'modality_specific'='false'
 and not exists(select 1 from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.learning_object_id::text=x->>'resource_id' and j.input_payload->>'unit_id'=x->>'unit_id' and j.input_payload->>'evidence_digest'=x->>'evidence_digest' and (j.status in ('needs_review','succeeded','running') or j.created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'))
 and (select count(*) from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.learning_object_id::text=x->>'resource_id' and j.input_payload->>'unit_id'=x->>'unit_id' and j.input_payload->>'evidence_digest'=x->>'evidence_digest')<2
 order by case when (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')=2 then not (x->>'object_type'='playlist' and x->>'resource_url' is null) else false end, ord limit 1;
 end if;
 if item is null then return jsonb_build_object('reason','empty');end if;
 select jsonb_build_object('id',u.id,'code',u.code,'title',u.title,'summary',left(u.summary,1600),'slug',u.code,'course_code',c.code,'course_slug',c.slug,'course_title',c.title) into candidate from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where u.id=(item->>'unit_id')::uuid;
 insert into facodi.analysis_jobs(learning_object_id,input_url,job_type,status,current_step,request_source,attempts,input_payload,started_at,lease_token,lease_expires_at)
 values((item->>'resource_id')::uuid,item->>'resource_url','match_video_to_curriculum','running','catalog_topic_review','kf_curricular_reuse_ai_v1',1,jsonb_build_object('contract','curricular_reuse_ai.v1','unit_id',item->>'unit_id','evidence_digest',item->>'evidence_digest','snapshot',item,'prior_assessment_job_id',prior.id),now(),token,now()+interval '5 minutes') returning id into job;
 return jsonb_build_object('reason','claimed','job_id',job,'lease_token',token,'item',item,'candidate',candidate,'confirmation_allowed',confirmation_allowed,'prior_assessment_job_id',prior.id,'prior_assessment',prior.result_payload->'assessment');
end $function$
;
do $$ begin
 if (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')<>3 or exists(select 1 from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC' and (status<>'needs_review' or input_payload->>'prior_assessment_job_id' is not null)) then raise exception 'Unexpected daily usage';end if;
 update facodi.analysis_jobs set result_payload=result_payload||jsonb_build_object('quota_restoration',jsonb_build_object('day',to_char(now() at time zone 'UTC','YYYY-MM-DD'),'acknowledged_at',now(),'source','operator_confirmed_quota_restored','scope','one_confirmation_only')) where id='f65e9a67-ac59-498c-b765-0eb3f4dd738b' and request_source='kf_curricular_reuse_ai_v1' and result_payload->'assessment'->'confirmation'->>'error'='ai_quota' and result_payload->'supplementary_release' is null;
 if not found then raise exception 'Expected recovery job not eligible';end if;
end $$;
