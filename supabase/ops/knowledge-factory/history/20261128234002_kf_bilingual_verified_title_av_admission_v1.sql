create or replace function facodi.kf_verified_title_lexical_support_v1(p_title text,p_course uuid,p_unit uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
with normalized as (
 select regexp_replace(regexp_replace(regexp_replace(left(p_title,1000),'\mGenerative AI\M','inteligência artificial generativa','gi'),'\mIA\M','inteligência artificial','gi'),'\mRAG\M','recuperação de informação','gi') title
), ranked as (
 select coalesce(jsonb_agg(jsonb_build_object('unit_id',r.id,'title',r.title,'rank',r.rank) order by r.rank desc,r.title,r.id),'[]'::jsonb) ranking
 from normalized n cross join lateral facodi.rank_resource_suggestion_units(n.title,p_course,null,5) r
 join facodi.curricular_units u on u.id=r.id and u.published and u.status='active'
)
select jsonb_build_object('contract','verified_title_lexical_support.v1','scope','title_only_bilingual_aliases','source_title',p_title,'target_unit_id',p_unit,'course_id',p_course,'ranking',ranking,'outcome',case when ranking->0->>'unit_id'=p_unit::text and coalesce((ranking->0->>'rank')::numeric,0)>0 and coalesce((ranking->0->>'rank')::numeric,0)>coalesce((ranking->1->>'rank')::numeric,0) then 'lexical_support' else 'ambiguous_or_no_match' end,'content_reviewed',false,'publication_authorized',false) from ranked;
$$;
revoke all on function facodi.kf_verified_title_lexical_support_v1(text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_verified_title_lexical_support_v1(text,uuid,uuid) to postgres,service_role;
CREATE OR REPLACE FUNCTION facodi.kf_review_video_candidate_v1(p_video_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v record; job facodi.analysis_jobs%rowtype; ranking jsonb; title_support jsonb; top_id text; top_rank numeric; outcome text; cid uuid; n integer;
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
 title_support:=facodi.kf_verified_title_lexical_support_v1(v.title,v.course_id,v.unit_id);
 top_id:=ranking->0->>'unit_id';top_rank:=coalesce((ranking->0->>'rank')::numeric,0);
 outcome:=case when top_id=v.unit_id::text and top_rank>0 and top_rank>coalesce((ranking->1->>'rank')::numeric,0) then 'lexical_support' else 'ambiguous_or_no_match' end;
 job:=facodi.queue_analysis_job('match_video_to_curriculum',v.learning_object_id,v.id,v.youtube_video_id,v.canonical_url,null,'kf_private_candidate_review_v1',jsonb_build_object('contract','resource_curation_candidate.v1','method','existing_rank_resource_suggestion_units','unit_id',v.unit_id,'course_id',v.course_id,'input_scope','verified_title_and_legacy_summary','publication_authorized',false),'queued');
 update facodi.analysis_jobs set status='needs_review',current_step='candidate_review_required',attempts=1,started_at=now(),completed_at=now(),result_payload=jsonb_build_object('outcome',outcome,'ranking',ranking,'verified_title_support',title_support,'scope','lexical_only','content_reviewed',false,'license_verified',false,'publication_authorized',false) where id=job.id;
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

  -- Global budget: count each attempt, including superseded attempts and legacy history.
  if (
    select count(*) from facodi.analysis_jobs a
    cross join lateral (values (a.result_payload->'kf_av_async'),
      (a.result_payload->'kf_av_async_previous'), (a.result_payload->'kf_av_review')) entry(value)
    where a.request_source='kf_private_candidate_review_v1'
      and entry.value->>'attempt_date'=v_attempt_date
  ) >= 3 then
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
do $$ declare n integer;begin
 update facodi.analysis_jobs j set result_payload=j.result_payload||jsonb_build_object('verified_title_support',facodi.kf_verified_title_lexical_support_v1(o.title,u.course_id,u.id))
 from facodi.learning_objects o join facodi.curricular_units u on u.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id'
 where j.learning_object_id=o.id and j.request_source='kf_private_candidate_review_v1' and j.status='needs_review' and j.result_payload->>'outcome'='ambiguous_or_no_match'
 and o.metadata->>'editorial_batch'='facodi-kf-legacy-genai-20261128' and o.status='draft' and not o.published
 and o.metadata->'kf_source_evidence_v1'->>'title'=o.title and o.metadata->'kf_source_evidence_v1'->>'status'='200' and o.metadata->'kf_source_evidence_v1'->>'title_match'='true'
 and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata) and not (j.result_payload ? 'verified_title_support');
 get diagnostics n=row_count;if n<>4 then raise exception 'Expected four existing jobs: %',n;end if;
 insert into facodi.analysis_job_events(job_id,event_type,message,metadata)
 select j.id,'needs_review','Supplemental verified-title ranking using bilingual terminology; original outcome retained.',jsonb_build_object('scope','title_only_bilingual_aliases','publication_authorized',false,'outcome',j.result_payload->'verified_title_support'->>'outcome')
 from facodi.analysis_jobs j join facodi.learning_objects o on o.id=j.learning_object_id where j.request_source='kf_private_candidate_review_v1' and o.metadata->>'editorial_batch'='facodi-kf-legacy-genai-20261128' and j.result_payload ? 'verified_title_support';
end $$;
