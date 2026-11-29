create or replace function facodi.kf_av_confirmation_health_v1()
returns jsonb language sql stable security invoker set search_path='' as $$
with observations as (
 select a.id, (e.v->>'finished_at')::timestamptz finished_at,e.v->'confirmation'->>'error' error
 from facodi.analysis_jobs a cross join lateral (values(a.result_payload->'kf_av_async'),(a.result_payload->'kf_av_async_previous')) e(v)
 where a.request_source='kf_private_candidate_review_v1' and e.v->'confirmation'->>'provider'='openai' and e.v->>'finished_at' is not null
 order by (e.v->>'finished_at')::timestamptz desc,a.id limit 2
), state as (
 select count(*) filter(where error='ai_quota') quota_recent, max(finished_at) last_observed_at from observations
), pending as (
 select count(*) n, min((a.result_payload->'kf_av_async'->>'finished_at')::timestamptz+interval '24 hours') eligible_after
 from facodi.analysis_jobs a
 where a.request_source='kf_private_candidate_review_v1' and a.status='needs_review'
 and a.result_payload->'kf_av_async'->>'outcome'='partial_av_evidence'
 and a.result_payload->'kf_av_async'->'confirmation'->>'provider'='openai'
 and a.result_payload->'kf_av_async'->'confirmation'->>'error'='ai_quota'
 and not (a.result_payload ? 'kf_av_async_previous')
)
select jsonb_build_object('contract','av_confirmation_health.v1','scope','observed_openai_confirmation_attempts_only','provider','openai','recent_quota_failures',quota_recent,
 'last_observed_at',last_observed_at,'cooldown_hours',2,
 'cooldown_active',coalesce(quota_recent=2 and last_observed_at+interval '2 hours'>now(),false),
 'cooldown_until',case when quota_recent=2 then last_observed_at+interval '2 hours' end,
 'pending_unretried_quota_jobs',n,'earliest_retry_after',eligible_after,'live_provider_status_verified',false)
from state cross join pending;
$$;
revoke all on function facodi.kf_av_confirmation_health_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_av_confirmation_health_v1() to postgres,service_role;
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

  -- Back off after two consecutive observed OpenAI quota failures. No provider probe.
  if (facodi.kf_av_confirmation_health_v1()->>'cooldown_active')::boolean then
    return jsonb_build_object('reason','provider_quota_cooldown');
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
         'publication_authorized', false,'mode',candidate.mode))
  where id = candidate.id;

  return jsonb_build_object('reason', 'claimed', 'job_id', candidate.id, 'lease_token', v_lease_token,
    'title', candidate.title, 'canonical_url', candidate.source_url, 'course_id', candidate.course_id,'language',candidate.language,
    'target_unit_id',candidate.target_unit_id,'mode',candidate.mode,'prior_assessment',case when candidate.mode='confirmation_only' then candidate.prior_assessment else null end);
end;
$function$
;
CREATE OR REPLACE FUNCTION facodi.kf_dispatch_private_av_v2()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare k text; r extensions.http_response; b jsonb; intake jsonb;
begin
 if not pg_try_advisory_xact_lock(391726,7) then return jsonb_build_object('reason','busy'); end if;
 intake:=facodi.kf_prepare_private_av_lexical_queue_v1();
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_suggestion_worker_secret';
 if k is null or length(k)<32 then raise exception 'Private AV credential unavailable'; end if;
 select * into r from extensions.http(('POST','https://wvkjainfwsyiyfcmbtid.supabase.co/functions/v1/facodi-suggestion-analysis',array[extensions.http_header('x-facodi-worker-secret',k)],'application/json','{"kf_private_av":true,"dry_run":{"title":""}}')::extensions.http_request);
 if r.status not in (200,202) then raise exception 'Private AV dispatch failed HTTP %',r.status; end if;
 b:=r.content::jsonb;
 if b->>'reason' not in ('claimed','completed','busy','running','daily_limit','circuit_open','provider_quota_cooldown','empty') or b->>'reason' is null then raise exception 'Unexpected private AV acknowledgment'; end if;
 return jsonb_build_object('reason',b->>'reason','job_id',b->'job_id','http_status',r.status,'lexical_intake',intake);
end $function$
;
CREATE OR REPLACE FUNCTION facodi.kf_demand_plan_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with live as materialized (
 select d.subject_id::text unit_id,t.unit_title title,t.course_slug,u.code unit_code,t.route,t.public_direct_relations direct_count,
 (select count(*) from facodi.kf_resource_candidates_v1 r where r.unit_id=t.unit_id and r.candidate_rank<=5) reuse_count
 from facodi.kf_production_demands d join facodi.kf_curricular_triage_v1 t on t.unit_id=d.subject_id and t.route=d.route
 join facodi.curricular_units u on u.id=t.unit_id and u.status='active'
 join facodi.courses c on c.id=u.course_id and c.status='active'
 where d.signal_type='curricular_gap' and d.resolved_at is null and d.last_seen_at>now()-interval '2 hours'
), eligible as (
 select to_jsonb(l)||jsonb_build_object('digest',encode(sha256(convert_to(to_jsonb(l)::text,'UTF8')),'hex')) item,route,reuse_count,direct_count,unit_id from live l
 where length(title) between 1 and 250 and title !~ '[<>]' and course_slug ~ '^[a-zA-Z0-9_-]{1,120}$' and unit_code ~ '^[a-zA-Z0-9_.-]{1,40}$'
 order by case when route='resource_discovery' then 0 when route='modality_review' then 1 else 2 end,reuse_count desc,direct_count asc,unit_id limit 200
)
select jsonb_build_object('contract','curricular_demand_plan.v1','curation_advisory',facodi.kf_curation_planning_v1(),'source_health',facodi.kf_youtube_source_health_v1(),'source_maintenance',coalesce((select jsonb_agg(to_jsonb(m) order by m.subject_id) from (select d.subject_id,d.evidence,d.first_seen_at,d.last_seen_at,encode(sha256(convert_to(d.subject_id::text||'|'||(d.evidence->>'youtube_id')||'|'||extract(epoch from d.first_seen_at)::text,'UTF8')),'hex') incident_key from facodi.kf_production_demands d where d.signal_type='source_health' and d.route='source_maintenance' and d.resolved_at is null and d.last_seen_at>now()-interval '2 hours' order by d.first_seen_at,d.subject_id limit 100)m),'[]'::jsonb),'source_recoveries',coalesce((select jsonb_agg(to_jsonb(m) order by m.subject_id) from (select d.subject_id,d.evidence->>'youtube_id' youtube_id,encode(sha256(convert_to(d.subject_id::text||'|'||(d.evidence->>'youtube_id')||'|'||extract(epoch from d.first_seen_at)::text,'UTF8')),'hex') incident_key,h.observed_at from facodi.kf_production_demands d join facodi.kf_youtube_source_scope_v1 v on v.learning_object_id=d.subject_id and v.youtube_id=d.evidence->>'youtube_id' join facodi.kf_youtube_source_health h on h.learning_object_id=v.learning_object_id and h.youtube_id=v.youtube_id where d.signal_type='source_health' and d.route='source_maintenance' and d.resolved_at is not null and d.resolved_at>now()-interval '30 days' and h.outcome='available' and h.http_status=200 and h.consecutive_unavailable_days=0 and h.observed_at>d.first_seen_at order by d.resolved_at desc,d.subject_id limit 100)m),'[]'::jsonb),'scope','catalog_observation_only','total',(select count(*) from live),
'feedback_review',(select count(*) from facodi.kf_production_demands where signal_type='learner_feedback' and resolved_at is null and last_seen_at>now()-interval '2 hours'),
'feedback_missions',facodi.kf_feedback_review_plan_v1(),
'curricular_reuse',facodi.kf_curricular_reuse_discovery_v1()-'items',
'curricular_reuse_review',facodi.kf_curricular_reuse_review_metrics_v1(),
'learning_usage',facodi.kf_learning_usage_metrics_v1(),
'curricular_depth',facodi.kf_curricular_depth_metrics_v1(),
'av_confirmation_health',facodi.kf_av_confirmation_health_v1(),
'items',coalesce((select jsonb_agg(item order by case when route='resource_discovery' then 0 when route='modality_review' then 1 else 2 end,reuse_count desc,direct_count,unit_id) from eligible),'[]'::jsonb))
$function$
;

