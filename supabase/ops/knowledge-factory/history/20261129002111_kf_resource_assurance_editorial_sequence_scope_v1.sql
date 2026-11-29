create or replace function facodi.kf_resource_public_review_scope_v1(p_object uuid)
returns boolean language sql stable security invoker set search_path='' as $$
select exists(select 1 from facodi.learning_objects o join facodi.curricular_units cu on cu.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id'
join facodi.courses c on c.id=cu.course_id join facodi.learning_objects parent on parent.id=cu.learning_object_id
where o.id=p_object and o.status='active' and o.published and o.object_type='video' and o.metadata->>'publication_scope'='original_youtube_reference'
and o.metadata->'kf_source_evidence_v1'->>'title_match'='true' and o.metadata->'kf_source_evidence_v1'->>'status'='200'
and cu.published and cu.status='active' and c.published and c.status='active' and parent.published and parent.status='active'
and (
 (o.metadata->>'publication_basis' in ('public_source_verified','approved_curricular_link_and_verified_oembed') and exists(select 1 from facodi.learning_object_relations rel where rel.parent_object_id=parent.id and rel.child_object_id=o.id and rel.relation_type='contains' and rel.metadata->>'review_status'='approved'))
 or
 (o.metadata->>'publication_basis'='user_authorized_metadata_based_public_reference' and exists(
 select 1 from facodi.learning_object_relations r join facodi.learning_objects pl on pl.id=r.child_object_id
 join facodi.learning_object_relations m on m.parent_object_id=pl.id and m.child_object_id=o.id and m.relation_type='contains'
 where r.parent_object_id=parent.id and r.relation_type='contains' and r.created_by_mechanism='metadata_based_educational_curation' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only'
 and pl.object_type='playlist' and pl.published and pl.status='active' and pl.metadata->>'playlist_type'='facodi_owned_editorial_sequence'
 and m.created_by_mechanism='metadata_based_educational_curation' and m.metadata->>'review_status'='approved' and m.metadata->>'review_scope'='title_and_channel_only'
 ))
));
$$;
revoke all on function facodi.kf_resource_public_review_scope_v1(uuid) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_resource_public_review_scope_v1(uuid) to postgres,service_role;
CREATE OR REPLACE FUNCTION facodi.kf_mrp_source_evidence_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare m record; result jsonb:='[]'::jsonb; valid integer; items jsonb;
begin
 for m in select a.*,r.payload,r.status,r.source_task_id from facodi.kf_mrp_evidence_manifest a join facodi.kf_bridge_receipts r on r.id=a.receipt_id where a.enabled order by a.task_id,a.receipt_id limit 20 loop
  if m.status<>'received' or m.source_task_id<>m.task_id or m.payload->>'contract' is distinct from 'resource_source_evidence.v1' or m.payload->>'source' is distinct from 'supabase_oembed_verified' or m.payload->'gates' is distinct from '["source_identity","minimum_metadata"]'::jsonb or m.evidence_hash is distinct from encode(sha256(convert_to(m.payload::text,'UTF8')),'hex') then continue; end if;
  items:=m.payload->'items';
  if jsonb_typeof(items) is distinct from 'array' then continue; end if;
  if jsonb_array_length(items)<>m.expected_qty or (select count(distinct x->>'object_id') from jsonb_array_elements(items) x)<>m.expected_qty or (select count(distinct x->>'video_id') from jsonb_array_elements(items) x)<>m.expected_qty then continue; end if;
  select count(*) into valid from jsonb_array_elements(items) x join facodi.learning_objects o on o.id::text=x->>'object_id'
  where o.object_type='video' and ((o.status='draft' and not o.published) or facodi.kf_resource_public_review_scope_v1(o.id)) and o.language=x->>'language' and o.source_id=x->>'video_id' and o.source_id ~ '^[A-Za-z0-9_-]{11}$' and o.source_url='https://www.youtube.com/watch?v='||o.source_id and o.source_url=x->>'source_url' and o.title=x->>'title'
  and o.metadata->'kf_source_evidence_v1'=x->'source_evidence' and x->'source_evidence'->>'status'='200' and x->'source_evidence'->>'title_match'='true' and x->'source_evidence'->>'title'=o.title and x->'source_evidence'->>'scope'='public_oembed_metadata_only' and nullif(x->'source_evidence'->>'author','') is not null
  and (select count(*) from facodi.learning_objects z where z.source_id=o.source_id or z.source_url=o.source_url)=1
  and not exists(select 1 from facodi.youtube_videos y where (y.youtube_video_id=o.source_id or y.canonical_url=o.source_url) and y.learning_object_id is distinct from o.id);
  if valid<>m.expected_qty then continue; end if;
  result:=result||jsonb_build_array(jsonb_build_object('contract','resource_source_evidence.v1','task_id',m.task_id,'receipt_id',m.receipt_id,'recipe_code',m.recipe_code,'product_code',m.product_code,'count',m.expected_qty,'evidence_hash',m.evidence_hash,'gates',m.payload->'gates'));
 end loop;
 return result;
end $function$
;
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

  select a.id, o.title, o.source_url, u.course_id into candidate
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
    and ((y.status='pending' and o.status='draft' and not o.published) or (y.status='published' and facodi.kf_resource_public_review_scope_v1(o.id)))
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
 if not exists(select 1 from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id where o.id=a.learning_object_id and y.id=a.video_id and ((o.status='draft' and not o.published and y.status='pending') or (y.status='published' and facodi.kf_resource_public_review_scope_v1(o.id))) and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata)) then return jsonb_build_object('ok',false,'reason','scope_changed'); end if;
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
 and ((y.status='pending' and o.status='draft' and not o.published) or (y.status='published' and facodi.kf_resource_public_review_scope_v1(o.id)))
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
CREATE OR REPLACE FUNCTION facodi.kf_mrp_resource_av_assurance_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with manifests as materialized (
    select (x->>'task_id')::integer as task_id,
           (x->>'receipt_id')::uuid as receipt_id,
           (x->>'count')::integer as expected,
           x->>'evidence_hash' as evidence_hash
    from jsonb_array_elements(facodi.kf_mrp_source_evidence_v1()) x
  ),
  batches as (
    select m.*,
           coalesce(jsonb_agg(evidence.job_id order by evidence.job_id)
                    filter (where evidence.job_id is not null), '[]'::jsonb) as job_ids
    from manifests m
    join facodi.kf_bridge_receipts r on r.id = m.receipt_id
    cross join lateral jsonb_array_elements(r.payload->'items') as item
    left join lateral (
      select j.id as job_id
      from facodi.learning_objects o
      join facodi.youtube_videos y on y.learning_object_id = o.id and y.youtube_video_id = item->>'video_id'
      join facodi.analysis_jobs j on j.learning_object_id = o.id and j.video_id = y.id
      join facodi.video_classifications v on v.video_id = y.id
        and v.metadata->>'kf_av_evidence_job_id' = j.id::text
        and v.curricular_unit_id::text = o.metadata->'kf_curricular_candidate_v1'->>'unit_id'
      where o.id::text = item->>'object_id'
        and ((y.status='pending' and o.status='draft' and not o.published) or (y.status='published' and facodi.kf_resource_public_review_scope_v1(o.id)))
        and j.request_source = 'kf_private_candidate_review_v1'
        and j.status = 'needs_review'
        and j.result_payload->'kf_av_async'->>'outcome' = 'partial_av_evidence'
        and j.result_payload->'kf_av_async'->>'publication_authorized' = 'false'
        and v.status = 'needs_review' and v.needs_review
        and v.metadata->>'kf_av_consensus' = 'cross_provider_strong_match'
        and v.metadata->>'publication_authorized' = 'false'
      order by j.id
      limit 1
    ) evidence on true
    group by m.task_id, m.receipt_id, m.expected, m.evidence_hash
  )
  select coalesce(jsonb_agg(to_jsonb(b) || jsonb_build_object('scope', 'partial_av_cross_provider')
                           order by b.task_id, b.receipt_id), '[]'::jsonb)
  from batches b;
$function$
;
