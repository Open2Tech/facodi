-- Apply only after the confirmation-only capable Edge Function is deployed.
CREATE OR REPLACE FUNCTION facodi.kf_claim_private_av_v2()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  candidate record;
  v_attempts_today integer;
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

  -- Global budget: count each attempt, including superseded attempts and legacy history.
  select count(*) into v_attempts_today from facodi.analysis_jobs a
    cross join lateral (values (a.result_payload->'kf_av_async'),
      (a.result_payload->'kf_av_async_previous'), (a.result_payload->'kf_av_review')) entry(value)
    where a.request_source='kf_private_candidate_review_v1'
      and entry.value->>'attempt_date'=v_attempt_date
  ;
  if v_attempts_today >= 3 then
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

  select a.id, o.title, o.source_url, o.language, u.id target_unit_id,u.course_id,
    case when (a.result_payload->'kf_av_async'->>'outcome'='partial_av_evidence'
            and a.result_payload->'kf_av_async'->'confirmation'->>'error'='ai_quota'
            and a.result_payload->'kf_av_async'->'confirmation'->>'provider'='openai'
            and a.result_payload->'kf_av_async'->'matching'->>'provider'='gemini'
            and a.result_payload->'kf_av_async'->'evidence'->>'level'='content_video'
            and a.result_payload->'kf_av_async'->'evidence'->'sources' ? 'gemini_video'
            and a.result_payload->'kf_av_async'->'evidence'->>'title'=o.title
            and length(coalesce(a.result_payload->'kf_av_async'->'evidence'->>'content_summary',''))>=40
            and a.result_payload->'kf_av_async'->>'publication_authorized'='false'
            and (a.result_payload->'kf_av_async'->>'finished_at')::timestamptz<=now()-interval '24 hours'
            and exists(select 1 from jsonb_array_elements(a.result_payload->'kf_av_async'->'matching'->'matches') m where m->>'unit_id'=u.id::text and m->>'fit'='strong' and m->>'grounded'='true')
            and not exists(select 1 from facodi.video_classifications v where v.video_id=y.id and (v.metadata ? 'kf_av_evidence_job_id' or v.metadata ? 'kf_av_consensus'))) then 'confirmation_only' else 'full' end mode,
    a.result_payload->'kf_av_async' prior_assessment into candidate
  from facodi.analysis_jobs a
  join facodi.youtube_videos y on y.id = a.video_id and y.learning_object_id = a.learning_object_id
  join facodi.learning_objects o on o.id = y.learning_object_id
  join facodi.curricular_units u on u.id::text = o.metadata->'kf_curricular_candidate_v1'->>'unit_id'
  join facodi.courses c on c.id = u.course_id
  where a.request_source = 'kf_private_candidate_review_v1' and a.status = 'needs_review'
    and (a.result_payload->>'outcome' = 'lexical_support' or (
      a.result_payload->'verified_title_support'->>'contract'='verified_title_lexical_support.v1'
      and a.result_payload->'verified_title_support'->>'outcome'='lexical_support'
      and a.result_payload->'verified_title_support'->>'source_title'=o.title
      and a.result_payload->'verified_title_support'->>'target_unit_id'=u.id::text
      and a.result_payload->'verified_title_support'->>'course_id'=u.course_id::text
      and o.metadata->'kf_source_evidence_v1'->>'title'=o.title
      and o.metadata->'kf_source_evidence_v1'->>'status'='200'
      and o.metadata->'kf_source_evidence_v1'->>'title_match'='true'
    ))
    and (
      not (a.result_payload ? 'kf_av_async')
      or (
        not (a.result_payload ? 'kf_av_async_previous')
        and (
          (a.result_payload->'kf_av_async'->>'outcome'='partial_av_evidence'
            and a.result_payload->'kf_av_async'->'confirmation'->>'error'='ai_quota'
            and a.result_payload->'kf_av_async'->'confirmation'->>'provider'='openai'
            and a.result_payload->'kf_av_async'->'matching'->>'provider'='gemini'
            and a.result_payload->'kf_av_async'->'evidence'->>'level'='content_video'
            and a.result_payload->'kf_av_async'->'evidence'->'sources' ? 'gemini_video'
            and a.result_payload->'kf_av_async'->'evidence'->>'title'=o.title
            and length(coalesce(a.result_payload->'kf_av_async'->'evidence'->>'content_summary',''))>=40
            and a.result_payload->'kf_av_async'->>'publication_authorized'='false'
            and (a.result_payload->'kf_av_async'->>'finished_at')::timestamptz<=now()-interval '24 hours'
            and exists(select 1 from jsonb_array_elements(a.result_payload->'kf_av_async'->'matching'->'matches') m where m->>'unit_id'=u.id::text and m->>'fit'='strong' and m->>'grounded'='true')
            and not exists(select 1 from facodi.video_classifications v where v.video_id=y.id and (v.metadata ? 'kf_av_evidence_job_id' or v.metadata ? 'kf_av_consensus'))) or
          (a.result_payload->'kf_av_async'->>'outcome' = 'request_failed'
           and a.result_payload->'kf_av_async'->>'retryable' = 'true')
          or (
            a.result_payload->'kf_av_async'->>'outcome' = 'partial_av_evidence'
            and a.result_payload->'kf_av_async'->>'publication_authorized' = 'false'
            and not (a.result_payload ? 'kf_av_review')
            and (a.result_payload->'kf_av_async'->>'finished_at')::timestamptz <= now() - interval '24 hours'
            and coalesce(a.result_payload->'kf_av_async'->'confirmation'->>'provider','') = ''
            and not exists (
              select 1 from facodi.video_classifications v
              where v.video_id = y.id
                and (v.metadata ? 'kf_av_evidence_job_id' or v.metadata ? 'kf_av_consensus')
            )
          )
        )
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
  -- Prefer fresh work FIFO; final daily slot prefers an already eligible recovery.
  order by case when v_attempts_today=2 then not (a.result_payload ? 'kf_av_async' or a.result_payload ? 'kf_av_review')
                else (a.result_payload ? 'kf_av_async' or a.result_payload ? 'kf_av_review') end,
           a.created_at, o.slug, a.id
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
         'publication_authorized', false,'mode',candidate.mode))
  where id = candidate.id;

  return jsonb_build_object('reason', 'claimed', 'job_id', candidate.id, 'lease_token', v_lease_token,
    'title', candidate.title, 'canonical_url', candidate.source_url, 'course_id', candidate.course_id,'language',candidate.language,
    'target_unit_id',candidate.target_unit_id,'mode',candidate.mode,'prior_assessment',case when candidate.mode='confirmation_only' then candidate.prior_assessment else null end);
end;
$function$
;
CREATE OR REPLACE FUNCTION facodi.kf_finish_private_av_v2(p_job uuid, p_token uuid, p_status integer, p_result jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a facodi.analysis_jobs%rowtype; outcome text; evidence jsonb; v jsonb; prior jsonb; checked jsonb; target text; agreed jsonb;
begin
 select * into a from facodi.analysis_jobs where id=p_job and request_source='kf_private_candidate_review_v1' and status='needs_review' for update;
 if not found or a.result_payload->'kf_av_async'->>'lease_token' is distinct from p_token::text or a.result_payload->'kf_av_async'->>'outcome' is distinct from 'running' or (a.result_payload->'kf_av_async'->>'expires_at')::timestamptz<now() then return jsonb_build_object('ok',false,'reason','lease_invalid'); end if;
 if not exists(select 1 from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id where o.id=a.learning_object_id and y.id=a.video_id and ((o.status='draft' and not o.published and y.status='pending') or (y.status='published' and (o.status='active' and o.published and o.object_type='video' and o.metadata->>'publication_scope'='original_youtube_reference' and o.metadata->>'publication_basis' in ('public_source_verified','approved_curricular_link_and_verified_oembed') and o.metadata->'kf_source_evidence_v1'->>'title_match'='true' and o.metadata->'kf_source_evidence_v1'->>'status'='200' and exists(select 1 from facodi.curricular_units cu join facodi.learning_objects parent on parent.id=cu.learning_object_id and parent.published and parent.status='active' join facodi.learning_object_relations rel on rel.parent_object_id=parent.id and rel.child_object_id=o.id and rel.relation_type='contains' and rel.metadata->>'review_status'='approved' where cu.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id' and cu.published)))) and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata)) then return jsonb_build_object('ok',false,'reason','scope_changed'); end if;
 if a.result_payload->'kf_av_async'->>'mode'='confirmation_only' then
   -- Never accept replacement evidence or a replacement primary assessment.
   prior:=a.result_payload->'kf_av_async_previous';
   if prior->>'outcome' is distinct from 'partial_av_evidence' or prior->'matching'->>'provider' is distinct from 'gemini'
      or prior->'confirmation'->>'error' is distinct from 'ai_quota' then return jsonb_build_object('ok',false,'reason','prior_invalid');end if;
   select o.metadata->'kf_curricular_candidate_v1'->>'unit_id' into target from facodi.learning_objects o where o.id=a.learning_object_id;
   checked:=p_result->'confirmation';
   if p_status=200 and jsonb_typeof(checked)='object' and length(p_result::text)<=60000
      and checked->>'provider'='openai' and nullif(checked->>'model','') is not null and checked->>'error' is null
      and jsonb_typeof(checked->'matches')='array' and jsonb_array_length(checked->'matches')<=10
      and jsonb_typeof(checked->'agreed_unit_ids')='array' then
      agreed:=case when exists(select 1 from jsonb_array_elements(prior->'matching'->'matches') m where m->>'unit_id'=target and m->>'fit'='strong' and m->>'grounded'='true')
        and exists(select 1 from jsonb_array_elements(checked->'matches') m where m->>'unit_id'=target and m->>'fit'='strong' and m->>'grounded'='true')
        and checked->'agreed_unit_ids' ? target then jsonb_build_array(target) else '[]'::jsonb end;
      checked:=checked||jsonb_build_object('agreed_unit_ids',agreed);
   else
      checked:=jsonb_build_object('provider','openai','model',prior->'confirmation'->>'model','matches','[]'::jsonb,'agreed_unit_ids','[]'::jsonb,'error',case when p_result->>'error' in ('ai_quota','ai_timeout','ai_unavailable','invalid_output','confirmation_scope_unavailable','not_configured') then p_result->>'error' else 'confirmation_recovery_failed' end);
   end if;
   outcome:='partial_av_evidence';
   v:=jsonb_build_object('evidence',prior->'evidence','matching',prior->'matching','confirmation',checked,'usage',prior->'usage','confirmation_recovery_usage',p_result->'usage','strong_unit_ids',checked->'agreed_unit_ids','confirmation_only',true,'primary_reused',true);
 elsif p_status=200 and jsonb_typeof(p_result)='object' and length(p_result::text)<=60000 then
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
