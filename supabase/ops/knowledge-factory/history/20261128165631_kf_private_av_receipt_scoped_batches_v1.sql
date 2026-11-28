create or replace function facodi.kf_private_av_candidate_admitted_v1(p_object uuid,p_source text,p_metadata jsonb)
returns boolean language sql stable security invoker set search_path='' as $$
select coalesce(
 p_object is not null and p_source ~ '^[A-Za-z0-9_-]{11}$'
 and coalesce(p_metadata->>'editorial_batch','') ~ '^facodi-kf-[a-z0-9-]{3,100}$'
 and p_metadata->'kf_curricular_candidate_v1'->>'review_status'='pending'
 and p_metadata->'kf_source_evidence_v1'->>'title_match'='true'
 and p_metadata->'kf_source_evidence_v1'->>'status'='200'
 and (select count(*) from facodi.kf_bridge_receipts r
 where r.status='received' and r.payload->>'contract'='resource_curation_candidate.v1' and r.source_task_id>0
 and ((r.id='4d2f9f36-3f7c-4278-9dfd-383894d364dd' and r.source_task_id=125 and p_metadata->>'editorial_batch'='facodi-kf-legacy-studio-20261127')
 or (r.payload->'av_review_enabled'='true'::jsonb and r.payload->>'editorial_batch'=p_metadata->>'editorial_batch'))
 and (select count(*) from jsonb_array_elements(case when jsonb_typeof(r.payload->'items')='array' then r.payload->'items' else '[]'::jsonb end) i where i->>'object_id'=p_object::text and i->>'video_id'=p_source and i->'candidate'=p_metadata->'kf_curricular_candidate_v1')=1
 and jsonb_array_length(case when jsonb_typeof(r.payload->'items')='array' then r.payload->'items' else '[]'::jsonb end) between 1 and 5
 )=1,false);
$$;
revoke all on function facodi.kf_private_av_candidate_admitted_v1(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_private_av_candidate_admitted_v1(uuid,text,jsonb) to postgres,service_role;

CREATE OR REPLACE FUNCTION facodi.kf_review_video_candidate_v1(p_video_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v record; job facodi.analysis_jobs%rowtype; ranking jsonb; top_id text; top_rank numeric; outcome text; cid uuid; n integer;
begin
 if not pg_try_advisory_xact_lock(391726,5) then return jsonb_build_object('ok',true,'reason','busy'); end if;
 select y.id,y.learning_object_id,y.youtube_video_id,y.canonical_url,o.title,o.description,o.metadata,u.id unit_id,u.course_id into v
 from facodi.youtube_videos y join facodi.learning_objects o on o.id=y.learning_object_id
 join facodi.curricular_units u on u.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id'
 join facodi.courses c on c.id=u.course_id
 where y.id=p_video_id and y.status='pending' and o.object_type='video' and o.status='draft' and not o.published and u.published and c.published
 and y.youtube_video_id=o.source_id and y.canonical_url=o.source_url and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata)
 and o.metadata->'kf_source_evidence_v1'->>'title_match'='true' and o.metadata->'kf_source_evidence_v1'->>'status'='200'
 and o.metadata->'kf_curricular_candidate_v1'->>'review_status'='pending'
 
 for update of y,o;
 if not found then return jsonb_build_object('ok',false,'reason','scope_or_identity'); end if;
 select count(*) into n from facodi.video_classifications where video_id=v.id and curricular_unit_id=v.unit_id and status='needs_review' and needs_review and metadata->>'contract'='resource_curation_candidate.v1';
 if n<>1 then return jsonb_build_object('ok',false,'reason','candidate_cardinality'); end if;
 select id into cid from facodi.video_classifications where video_id=v.id and curricular_unit_id=v.unit_id and status='needs_review' and needs_review and metadata->>'contract'='resource_curation_candidate.v1' for update;
 select * into job from facodi.analysis_jobs where video_id=v.id and request_source='kf_private_candidate_review_v1' and job_type='match_video_to_curriculum' order by created_at limit 1;
 if found then return jsonb_build_object('ok',true,'reason','already_recorded','job_id',job.id,'status',job.status); end if;
 select coalesce(jsonb_agg(jsonb_build_object('unit_id',r.id,'title',r.title,'rank',r.rank) order by r.rank desc,r.title,r.id),'[]'::jsonb)
 into ranking from facodi.rank_resource_suggestion_units(concat_ws(' ',v.title,v.description),v.course_id,null,5) r;
 top_id:=ranking->0->>'unit_id';top_rank:=coalesce((ranking->0->>'rank')::numeric,0);
 outcome:=case when top_id=v.unit_id::text and top_rank>0 and top_rank>coalesce((ranking->1->>'rank')::numeric,0) then 'lexical_support' else 'ambiguous_or_no_match' end;
 job:=facodi.queue_analysis_job('match_video_to_curriculum',v.learning_object_id,v.id,v.youtube_video_id,v.canonical_url,null,'kf_private_candidate_review_v1',jsonb_build_object('contract','resource_curation_candidate.v1','method','existing_rank_resource_suggestion_units','unit_id',v.unit_id,'course_id',v.course_id,'input_scope','verified_title_and_legacy_summary','publication_authorized',false),'queued');
 update facodi.analysis_jobs set status='needs_review',current_step='candidate_review_required',attempts=1,started_at=now(),completed_at=now(),result_payload=jsonb_build_object('outcome',outcome,'ranking',ranking,'scope','lexical_only','content_reviewed',false,'license_verified',false,'publication_authorized',false) where id=job.id;
 insert into facodi.analysis_job_events(job_id,event_type,message,metadata) values(job.id,'needs_review','Lexical candidate comparison completed; editorial review remains required.',jsonb_build_object('outcome',outcome,'scope','lexical_only'));
 update facodi.video_classifications set metadata=metadata||jsonb_build_object('kf_lexical_job_id',job.id,'kf_lexical_outcome',outcome,'confidence_unscored',true),evidence=evidence||jsonb_build_array(jsonb_build_object('kind','lexical_ranking','job_id',job.id,'ranking',ranking,'scope','title_and_legacy_summary','not_a_probability',true)) where id=cid;
 return jsonb_build_object('ok',true,'reason','review_required','job_id',job.id,'outcome',outcome,'top_unit',ranking->0->>'title','rank',top_rank);
end $function$
;
CREATE OR REPLACE FUNCTION facodi.kf_claim_private_av_v2()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  candidate record;
  v_lease_token uuid := gen_random_uuid();
  v_attempt_date text := (now() at time zone 'UTC')::date::text;
begin
  if not pg_try_advisory_xact_lock(391726, 6) then
    return jsonb_build_object('reason', 'busy');
  end if;

  update facodi.analysis_jobs
  set result_payload = jsonb_set(result_payload, '{kf_av_async}',
    ((result_payload->'kf_av_async') - 'lease_token'::text)
      || jsonb_build_object('outcome', 'expired', 'finished_at', now()), false)
  where request_source = 'kf_private_candidate_review_v1' and status = 'needs_review'
    and result_payload->'kf_av_async'->>'outcome' = 'running'
    and (result_payload->'kf_av_async'->>'expires_at')::timestamptz < now();

  if exists (
    select 1 from facodi.analysis_jobs
    where request_source = 'kf_private_candidate_review_v1'
      and result_payload->'kf_av_async'->>'outcome' = 'running'
  ) then
    return jsonb_build_object('reason', 'running');
  end if;

  if exists (
    select 1 from facodi.analysis_jobs
    where request_source = 'kf_private_candidate_review_v1'
      and result_payload->'kf_av_async'->>'attempt_date' = v_attempt_date
  ) then
    return jsonb_build_object('reason', 'daily_limit');
  end if;

  if (
    select count(*) from (
      select entry.value->>'outcome' as outcome
      from facodi.analysis_jobs a
      cross join lateral (values (a.result_payload->'kf_av_async'),
                                  (a.result_payload->'kf_av_async_previous')) entry(value)
      where a.request_source = 'kf_private_candidate_review_v1' and entry.value is not null
      order by entry.value->>'started_at' desc nulls last, a.id
      limit 2
    ) recent where outcome in ('request_failed', 'expired', 'transport_or_response_error')
  ) = 2 then
    return jsonb_build_object('reason', 'circuit_open');
  end if;

  select a.id, o.title, o.source_url, u.course_id into candidate
  from facodi.analysis_jobs a
  join facodi.youtube_videos y on y.id = a.video_id and y.learning_object_id = a.learning_object_id
  join facodi.learning_objects o on o.id = y.learning_object_id
  join facodi.curricular_units u on u.id::text = o.metadata->'kf_curricular_candidate_v1'->>'unit_id'
  join facodi.courses c on c.id = u.course_id
  where a.request_source = 'kf_private_candidate_review_v1' and a.status = 'needs_review'
    and a.result_payload->>'outcome' = 'lexical_support'
    and (
      not (a.result_payload ? 'kf_av_async')
      or (
        not (a.result_payload ? 'kf_av_async_previous')
        and a.result_payload->'kf_av_async'->>'outcome' = 'request_failed'
        and a.result_payload->'kf_av_async'->>'retryable' = 'true'
      )
    )
    and (
      not (a.result_payload ? 'kf_av_review')
      or a.result_payload->'kf_av_review'->>'outcome' = 'transport_or_response_error'

    )
    and ((y.status='pending' and o.status='draft' and not o.published) or (y.status='published' and (o.status='active' and o.published and o.object_type='video' and o.metadata->>'publication_scope'='original_youtube_reference' and o.metadata->>'publication_basis' in ('public_source_verified','approved_curricular_link_and_verified_oembed') and o.metadata->'kf_source_evidence_v1'->>'title_match'='true' and o.metadata->'kf_source_evidence_v1'->>'status'='200' and exists(select 1 from facodi.curricular_units cu join facodi.learning_objects parent on parent.id=cu.learning_object_id and parent.published and parent.status='active' join facodi.learning_object_relations rel on rel.parent_object_id=parent.id and rel.child_object_id=o.id and rel.relation_type='contains' and rel.metadata->>'review_status'='approved' where cu.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id' and cu.published))))
    and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata)
    and y.youtube_video_id = o.source_id and o.source_id ~ '^[A-Za-z0-9_-]{11}$'
    and o.source_url = 'https://www.youtube.com/watch?v=' || o.source_id
    and u.published and c.published
  order by (a.result_payload ? 'kf_av_async'), (a.result_payload ? 'kf_av_review'), o.slug, a.id
  limit 1 for update of a;

  if not found then
    return jsonb_build_object('reason', 'empty');
  end if;

  update facodi.analysis_jobs
  set result_payload = result_payload
    || case when result_payload ? 'kf_av_async'
            then jsonb_build_object('kf_av_async_previous',
                                     (result_payload->'kf_av_async') - 'lease_token'::text)
            else '{}'::jsonb end
    || jsonb_build_object('kf_av_async', jsonb_build_object(
         'outcome', 'running', 'lease_token', v_lease_token, 'started_at', now(),
         'expires_at', now() + interval '8 minutes', 'attempt_date', v_attempt_date,
         'publication_authorized', false))
  where id = candidate.id;

  return jsonb_build_object('reason', 'claimed', 'job_id', candidate.id, 'lease_token', v_lease_token,
    'title', candidate.title, 'canonical_url', candidate.source_url, 'course_id', candidate.course_id);
end;
$function$
;
CREATE OR REPLACE FUNCTION facodi.kf_finish_private_av_v2(p_job uuid, p_token uuid, p_status integer, p_result jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a facodi.analysis_jobs%rowtype; outcome text; evidence jsonb; v jsonb;
begin
 select * into a from facodi.analysis_jobs where id=p_job and request_source='kf_private_candidate_review_v1' and status='needs_review' for update;
 if not found or a.result_payload->'kf_av_async'->>'lease_token' is distinct from p_token::text or a.result_payload->'kf_av_async'->>'outcome' is distinct from 'running' or (a.result_payload->'kf_av_async'->>'expires_at')::timestamptz<now() then return jsonb_build_object('ok',false,'reason','lease_invalid'); end if;
 if not exists(select 1 from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id where o.id=a.learning_object_id and y.id=a.video_id and ((o.status='draft' and not o.published and y.status='pending') or (y.status='published' and (o.status='active' and o.published and o.object_type='video' and o.metadata->>'publication_scope'='original_youtube_reference' and o.metadata->>'publication_basis' in ('public_source_verified','approved_curricular_link_and_verified_oembed') and o.metadata->'kf_source_evidence_v1'->>'title_match'='true' and o.metadata->'kf_source_evidence_v1'->>'status'='200' and exists(select 1 from facodi.curricular_units cu join facodi.learning_objects parent on parent.id=cu.learning_object_id and parent.published and parent.status='active' join facodi.learning_object_relations rel on rel.parent_object_id=parent.id and rel.child_object_id=o.id and rel.relation_type='contains' and rel.metadata->>'review_status'='approved' where cu.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id' and cu.published)))) and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata)) then return jsonb_build_object('ok',false,'reason','scope_changed'); end if;
 if p_status=200 and jsonb_typeof(p_result)='object' and length(p_result::text)<=60000 then
 evidence:=p_result->'evidence';
 outcome:=case when evidence->>'level'='content_video' and evidence->'sources' ? 'gemini_video' and length(coalesce(evidence->>'content_summary',''))>=40 then 'partial_av_evidence' else 'metadata_only_or_no_av' end;
 v:=jsonb_build_object('evidence',evidence,'matching',p_result->'matching','confirmation',p_result->'confirmation','usage',p_result->'usage','strong_unit_ids',p_result->'strong_unit_ids');
 
  else
    outcome := 'request_failed';
    v := jsonb_build_object('retryable', coalesce(p_status = 502 and (
      p_result->>'error' = 'ai_timeout'
      or (
        p_result->>'error' = 'ai_unavailable'
        and p_result->>'message' ~ '^AI HTTP 5[0-9]{2}( |$)'
      )
    ), false));
  end if;
 v:=v||jsonb_build_object('outcome',outcome,'http_status',p_status,'finished_at',now(),'scope','provider_reported_first_300_seconds_max','full_content_reviewed',false,'license_verified',false,'publication_authorized',false);
 update facodi.analysis_jobs set result_payload=jsonb_set(result_payload,'{kf_av_async}',((result_payload->'kf_av_async')-'lease_token'::text)||v,false) where id=p_job;
 insert into facodi.analysis_job_events(job_id,event_type,message,metadata) values(p_job,'needs_review','Private asynchronous audiovisual review; no publication.',jsonb_build_object('outcome',outcome));
 return jsonb_build_object('ok',true,'outcome',outcome);
end $function$
;
CREATE OR REPLACE FUNCTION facodi.kf_project_private_av_evidence_v2()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare n integer;
begin
 with eligible as (
 select a.id job_id,v.id classification_id,a.result_payload->'kf_av_async' av
 from facodi.analysis_jobs a
 join facodi.youtube_videos y on y.id=a.video_id and y.learning_object_id=a.learning_object_id
 join facodi.learning_objects o on o.id=y.learning_object_id
 join facodi.video_classifications v on v.video_id=y.id and v.metadata->>'kf_lexical_job_id'=a.id::text
 join facodi.curricular_units u on u.id=v.curricular_unit_id and u.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id' and u.published
 where a.request_source='kf_private_candidate_review_v1' and a.status='needs_review'
 and a.result_payload->'kf_av_async'->>'outcome'='partial_av_evidence'
 and a.result_payload->'kf_av_async'->>'publication_authorized'='false'
 and a.result_payload->'kf_av_async'->'evidence'->>'level'='content_video'
 and a.result_payload->'kf_av_async'->'confirmation'->'agreed_unit_ids' ? u.id::text
 and a.result_payload->'kf_av_async'->'matching'->>'provider' in ('gemini','openai')
 and a.result_payload->'kf_av_async'->'confirmation'->>'provider' in ('gemini','openai')
 and a.result_payload->'kf_av_async'->'matching'->>'provider'<>a.result_payload->'kf_av_async'->'confirmation'->>'provider'
 and exists(select 1 from jsonb_array_elements(a.result_payload->'kf_av_async'->'matching'->'matches') m where m->>'unit_id'=u.id::text and m->>'fit'='strong' and m->>'grounded'='true')
 and exists(select 1 from jsonb_array_elements(a.result_payload->'kf_av_async'->'confirmation'->'matches') m where m->>'unit_id'=u.id::text and m->>'fit'='strong' and m->>'grounded'='true')
 and ((y.status='pending' and o.status='draft' and not o.published) or (y.status='published' and (o.status='active' and o.published and o.object_type='video' and o.metadata->>'publication_scope'='original_youtube_reference' and o.metadata->>'publication_basis' in ('public_source_verified','approved_curricular_link_and_verified_oembed') and o.metadata->'kf_source_evidence_v1'->>'title_match'='true' and o.metadata->'kf_source_evidence_v1'->>'status'='200' and exists(select 1 from facodi.curricular_units cu join facodi.learning_objects parent on parent.id=cu.learning_object_id and parent.published and parent.status='active' join facodi.learning_object_relations rel on rel.parent_object_id=parent.id and rel.child_object_id=o.id and rel.relation_type='contains' and rel.metadata->>'review_status'='approved' where cu.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id' and cu.published))))
 and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata)
 and v.status='needs_review' and v.needs_review and not (v.metadata ? 'kf_av_evidence_job_id')
 )
 update facodi.video_classifications v set metadata=v.metadata||jsonb_build_object('kf_av_evidence_job_id',e.job_id,'kf_av_outcome','partial_av_evidence','kf_av_consensus','cross_provider_strong_match','publication_authorized',false),
 evidence=v.evidence||jsonb_build_array(jsonb_build_object('kind','partial_audiovisual_review','job_id',e.job_id,'scope',e.av->>'scope','evidence',e.av->'evidence','matching',e.av->'matching','confirmation',e.av->'confirmation','full_content_reviewed',false,'license_verified',false,'publication_authorized',false))
 from eligible e where v.id=e.classification_id and v.status='needs_review' and v.needs_review and not (v.metadata ? 'kf_av_evidence_job_id');
 get diagnostics n=row_count;
 return jsonb_build_object('ok',true,'projected',n);
end $function$
;
