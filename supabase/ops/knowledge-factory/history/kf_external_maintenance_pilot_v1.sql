-- Bounded external reference pilot: separate signal and route, no YouTube incident or Odoo dispatch changes.
alter table facodi.kf_production_demands drop constraint kf_production_demands_signal_type_check;
alter table facodi.kf_production_demands add constraint kf_production_demands_signal_type_check check(signal_type in ('curricular_gap','learner_feedback','source_health','external_source_health'));
alter table facodi.kf_production_demands drop constraint kf_production_demands_route_check;
alter table facodi.kf_production_demands add constraint kf_production_demands_route_check check(route in ('resource_discovery','modality_review','manual_review','feedback_review','source_maintenance','external_source_maintenance'));
CREATE OR REPLACE FUNCTION facodi.kf_refresh_production_demands_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  report jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('facodi.kf_production_demands', 0));

  with candidate_counts as (
    select unit_id, count(*) as candidates
    from facodi.kf_resource_candidates_v1
    where candidate_rank <= 5
    group by unit_id
  ), observed as materialized (
    select 'curricular_gap'::text as signal_type, t.unit_id as subject_id, t.route,
      jsonb_build_object(
        'unit_title', t.unit_title, 'course_slug', t.course_slug, 'language', t.language,
        'public_direct_relations', t.public_direct_relations,
        'reuse_candidates', coalesce(c.candidates, 0),
        'coverage', case when t.public_direct_relations = 0 then 'no_public_assets' else 'no_video_or_sequence' end
      ) as evidence
    from facodi.kf_curricular_triage_v1 t
    join facodi.curricular_units u on u.id = t.unit_id and u.status = 'active'
    join facodi.courses course on course.id = u.course_id and course.status = 'active'
    left join candidate_counts c on c.unit_id = t.unit_id

    union all

    select 'learner_feedback', f.learning_object_id, 'feedback_review',
      jsonb_build_object('resource_slug', o.slug, 'votes', count(*),
        'unhelpful_votes', count(*) filter (where not f.helpful), 'window_days', 90)
    from facodi.resource_feedback f
    join facodi.learning_objects o on o.id = f.learning_object_id
    where f.updated_at >= now() - interval '90 days'
      and o.published and o.status in ('active', 'published')
    group by f.learning_object_id, o.slug
    having count(distinct f.owner_id) >= 5
      and count(*) filter (where not f.helpful) * 2 > count(*)
   union all
 select 'source_health',v.learning_object_id,'source_maintenance',jsonb_build_object('resource_slug',v.slug,'youtube_id',v.youtube_id,'last_outcome',h.outcome,'http_status',h.http_status,'distinct_unavailable_days',h.consecutive_unavailable_days,'scope','oembed_only_needs_review')
 from facodi.kf_youtube_source_scope_v1 v join facodi.kf_youtube_source_health h on h.learning_object_id=v.learning_object_id and h.youtube_id=v.youtube_id
 where h.consecutive_unavailable_days>=2
 union all
 select 'external_source_health',o.id,'external_source_maintenance',
 jsonb_build_object('scope','external_reference_review_pilot_v1','resource_slug',o.slug,'title',o.title,'source_url',o.source_url,
 'source_version',encode(sha256(convert_to(o.source_url,'UTF8')),'hex'),'check_id',c.id,'checked_at',c.checked_at,'check_status',c.check_status,'check_method',c.check_method,
 'affected_units',i.units,'affected_courses',i.courses)
 from (
 select p.learning_object_id,count(distinct d.unit_id) units,count(distinct d.course_slug) courses
 from (select distinct learning_object_id from facodi.external_url_checks where metadata->>'batch'='coverage_priority_recheck_20261203' order by learning_object_id limit 6) p
 join facodi.kf_curricular_depth_rows_v1 d on p.learning_object_id=any(d.material_ids) group by p.learning_object_id
 ) i join facodi.learning_objects o on o.id=i.learning_object_id and o.object_type='external_resource' and o.published and o.status in ('active','published')
 join lateral (
 select x.* from facodi.external_url_checks x where x.learning_object_id=o.id and x.metadata->>'original_url'=o.source_url
 and (x.check_status in ('requires_review','timeout_inconclusive','source_changed') or (x.check_status='page_resolved' and x.check_method='browser_landing_page' and x.metadata->'direct_access_confirmed'='true'::jsonb))
 order by checked_at desc nulls last,id desc limit 1
 ) c on true
 where c.check_status in ('requires_review','timeout_inconclusive','source_changed')
 ), refreshed as (
    insert into facodi.kf_production_demands(signal_type, subject_id, route, evidence)
    select signal_type, subject_id, route, evidence from observed
    on conflict (signal_type, subject_id) do update
      set route = excluded.route, evidence = excluded.evidence, last_seen_at = now(), resolved_at = null,
      first_seen_at = case when (excluded.signal_type='source_health' and (kf_production_demands.resolved_at is not null or kf_production_demands.evidence->>'youtube_id' is distinct from excluded.evidence->>'youtube_id')) or (excluded.signal_type='learner_feedback' and kf_production_demands.resolved_at is not null) or (excluded.signal_type='external_source_health' and (kf_production_demands.resolved_at is not null or kf_production_demands.evidence->>'source_version' is distinct from excluded.evidence->>'source_version')) then now() else kf_production_demands.first_seen_at end
    returning route
  ), resolved as (
    update facodi.kf_production_demands d
    set resolved_at = now()
    where d.resolved_at is null and not exists (
      select 1 from observed o where o.signal_type = d.signal_type and o.subject_id = d.subject_id
    )
    returning 1
  )
  select jsonb_build_object(
    'open', (select count(*) from refreshed),
    'resolved', (select count(*) from resolved),
    'by_route', coalesce(
      (select jsonb_object_agg(route, total) from (select route, count(*) total from refreshed group by route) totals),
      '{}'::jsonb
    )
  ) into report;

  return report;
end;
$function$;
CREATE OR REPLACE FUNCTION facodi.kf_educational_coverage_summary_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
  if auth.uid() is null or facodi.kf_editor_live_role_v1() is null then
    raise exception 'Editorial role required' using errcode = '42501';
  end if;
  with depth as materialized (select * from facodi.kf_curricular_depth_rows_v1), 
 objectives as materialized (
    select d.unit_id,o.id as outcome_id,o.statement,
      nullif(btrim(regexp_replace(lower(coalesce(case when jsonb_typeof(o.metadata->'topic')='string' then o.metadata->>'topic' end,'')), '[^[:alnum:]]+', ' ', 'g')),'') as topic_key,
      btrim(regexp_replace(lower(coalesce(o.statement,'')), '[^[:alnum:]]+', ' ', 'g')) as statement_norm,d.material_ids
    from depth d join facodi.learning_outcomes o on o.learning_object_id=d.learning_object_id
 ), candidate_pairs as materialized (
    select a.unit_id,a.outcome_id,m.id as material_id,m.title,m.object_type,
      case when length(a.statement_norm)>=12 and a.statement_norm=btrim(regexp_replace(lower(coalesce(m.metadata->>'learning_objective','')), '[^[:alnum:]]+', ' ', 'g')) then 'objective_exact'
      when a.topic_key=btrim(regexp_replace(lower(coalesce(m.metadata->>'topic','')), '[^[:alnum:]]+', ' ', 'g')) then 'topic_exact' else 'title_phrase' end as basis
    from objectives a join facodi.learning_objects m on m.id=any(a.material_ids)
    where (length(a.topic_key)>=8 and a.topic_key like '% %' and (a.topic_key=btrim(regexp_replace(lower(coalesce(m.metadata->>'topic','')), '[^[:alnum:]]+', ' ', 'g')) or (' '||btrim(regexp_replace(lower(coalesce(m.title,'')), '[^[:alnum:]]+', ' ', 'g'))||' ') like ('% '||a.topic_key||' %')))
      or (length(a.statement_norm)>=12 and a.statement_norm=btrim(regexp_replace(lower(coalesce(m.metadata->>'learning_objective','')), '[^[:alnum:]]+', ' ', 'g')))
 ), objective_rows as (
 select a.unit_id,a.outcome_id,count(p.material_id) as candidates
 from objectives a left join candidate_pairs p on p.unit_id=a.unit_id and p.outcome_id=a.outcome_id
 group by a.unit_id,a.outcome_id
 ), alignment as (
    select unit_id,jsonb_build_object('method','lexical_candidate_v1','matched',count(*) filter(where candidates>0),
      'total',count(*),'pairs',sum(candidates)) as signal
    from objective_rows r group by unit_id
 ), health_scope as materialized (
    select distinct unnest(material_ids) id from depth
  ), external_latest as (
    select distinct on (learning_object_id) learning_object_id,check_status,checked_at
    from facodi.external_url_checks order by learning_object_id,checked_at desc nulls last,id desc
  ), video_latest as (
    select distinct on (youtube_video_id) youtube_video_id,verification_result,checked_at
    from facodi.youtube_video_metadata_checks order by youtube_video_id,checked_at desc nulls last,id desc
  ), health_resources as materialized (
    select o.id,o.object_type, coalesce(e.checked_at,v.checked_at) checked_at,
      case when coalesce(e.checked_at,v.checked_at) is null then 'unchecked'
        when e.check_status='page_resolved' or v.verification_result='metadata_found' then 'positive'
        when e.check_status='requires_review' then 'review'
        when e.check_status='timeout_inconclusive' then 'inconclusive'
        else 'other' end health_status
    from health_scope s join facodi.learning_objects o on o.id=s.id
    left join external_latest e on e.learning_object_id=o.id and o.object_type='external_resource'
    left join video_latest v on o.object_type='video' and v.youtube_video_id=coalesce(
      substring(o.source_url from '^https?://(?:www\.|m\.)?youtube\.com/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#]|$)'),
      substring(o.source_url from '^https?://youtu\.be/([A-Za-z0-9_-]{11})(?:[?&#/]|$)'),
      case when o.source_id ~ '^[A-Za-z0-9_-]{11}$' then o.source_id end)
    where o.object_type in ('video','external_resource')
  ), health_global as (
 select object_type,count(*) as total,count(*) filter(where health_status<>'unchecked') as checked,
    count(*) filter(where health_status='unchecked') as unchecked,
    count(*) filter(where health_status='positive') as positive,
    count(*) filter(where health_status='review') as review,
    count(*) filter(where health_status='inconclusive') as inconclusive,
    count(*) filter(where health_status='other') as other,
    count(*) filter(where checked_at < now()-interval '14 days') as stale,
    max(checked_at) as latest_evidence from health_resources group by object_type
 ), health_by_unit as (
 select d.unit_id,count(*) as total,count(*) filter(where health_status<>'unchecked') as checked,
    count(*) filter(where health_status='unchecked') as unchecked,
    count(*) filter(where health_status='positive') as positive,
    count(*) filter(where health_status='review') as review,
    count(*) filter(where health_status='inconclusive') as inconclusive,
    count(*) filter(where health_status='other') as other,
    count(*) filter(where checked_at < now()-interval '14 days') as stale,
    max(checked_at) as latest_evidence from depth d join health_resources h on h.id=any(d.material_ids) group by d.unit_id
 ), units as materialized (
    select u.id as unit_id, u.slug as unit_slug, u.title as unit_title,
      coalesce(u.code,'') as unit_code, c.slug as course_slug,
      c.title as course_title, coalesce(c.institution,'') as institution,
      coalesce(c.degree_type,'') as degree_type, coalesce(u.language,'') as language,
      coalesce(d.materials,0) as materials, coalesce(d.av,0) as av,
      coalesce(d.editorial,0) as editorial, coalesce(d.structured,0) as structured,
      d.video_count as video_count,
      d.playlist_count as playlist_count,
      d.module_count as module_count,
      d.document_count as document_count,
      d.external_resource_count as external_resource_count,
      coalesce(d.modality_specific,false) as modality_specific, d.unit_id is not null as measured,
      (select count(*) from facodi.learning_outcomes o where o.learning_object_id=u.learning_object_id) as outcomes,
      (select jsonb_build_object(
        'official',count(*) filter(where o.metadata->'official_learning_outcome'='true'::jsonb),
        'teacher_validated',count(*) filter(where o.metadata->'teacher_validated'='true'::jsonb or o.metadata->'teacher_approved'='true'::jsonb),
        'editorial_proposal',count(*) filter(where o.metadata->'editorial_proposal'='true'::jsonb),
        'unclassified',count(*) filter(where not (
          coalesce(o.metadata->'official_learning_outcome'='true'::jsonb,false)
          or coalesce(o.metadata->'teacher_validated'='true'::jsonb,false)
          or coalesce(o.metadata->'teacher_approved'='true'::jsonb,false)
          or coalesce(o.metadata->'editorial_proposal'='true'::jsonb,false)
        ))
      ) from facodi.learning_outcomes o where o.learning_object_id=u.learning_object_id) as outcome_evidence,
      case when d.unit_id is not null then coalesce(a.signal,jsonb_build_object('method','lexical_candidate_v1','matched',0,'total',0,'pairs',0)) end as alignment,
      case when d.unit_id is not null then coalesce(to_jsonb(h)-'unit_id',jsonb_build_object('total',0,'checked',0,'unchecked',0,'positive',0,'review',0,'inconclusive',0,'other',0,'stale',0,'latest_evidence',null)) end as resource_health
    from facodi.curricular_units u
    join facodi.courses c on c.id=u.course_id
    left join depth d on d.unit_id=u.id
    left join alignment a on a.unit_id=u.id
    left join health_by_unit h on h.unit_id=u.id
    where u.published and u.status='active' and c.published and c.status='active'
  ), courses as (
    select c.slug as course_slug,c.title as course_title,coalesce(c.institution,'') institution,
      coalesce(c.degree_type,'') degree_type
    from facodi.courses c where c.published and c.status='active'
  ), inventory as (
    select o.object_type, count(*) as total,
      count(*) filter(where o.published and o.status in ('active','published')) as published,
      count(*) filter(where o.status='draft') as draft,
      count(*) filter(where o.published and o.status in ('active','published')
        and o.object_type in ('video','playlist','module','document','external_resource','topic','collection')
        and not exists(select 1 from facodi.learning_object_relations r
          join facodi.learning_objects p on p.id=r.parent_object_id
          where r.child_object_id=o.id and r.relation_type='contains'
          and p.published and p.status in ('active','published'))) as no_public_parent
    from facodi.learning_objects o group by o.object_type
  )
  select jsonb_build_object('contract','kf_educational_coverage.v1','generated_at',now(),
    'units',coalesce((select jsonb_agg(to_jsonb(u) order by u.course_slug,u.unit_title,u.unit_id) from units u),'[]'::jsonb),
    'courses',coalesce((select jsonb_agg(to_jsonb(c) order by c.course_title,c.course_slug) from courses c),'[]'::jsonb),
    'inventory',coalesce((select jsonb_agg(to_jsonb(i) order by i.published desc,i.object_type) from inventory i),'[]'::jsonb),
    'resource_health',jsonb_build_object('stale_days',14,'types',coalesce((select jsonb_agg(to_jsonb(h) order by h.object_type) from health_global h),'[]'::jsonb)),
    'youtube_scope_readiness',(
 select jsonb_build_object('outside_scope',count(*),
 'registry_confirmed',count(*) filter(where registry_confirmed and not registry_conflict and not native_conflict),
 'native_conflict',count(*) filter(where native_conflict),
 'registry_conflict',count(*) filter(where registry_conflict and not native_conflict),
 'uncorroborated',count(*) filter(where not registry_confirmed and not registry_conflict and not native_conflict),
 'youtube_candidates',count(*) filter(where registry_confirmed and not registry_conflict and not native_conflict and source_type='youtube'),
 'tube_candidates',count(*) filter(where registry_confirmed and not registry_conflict and not native_conflict and source_type='tube'))
 from (
 select o.source_type,
 exists(select 1 from facodi.youtube_videos y where y.learning_object_id=o.id and y.status='published' and y.youtube_video_id ~ '^[A-Za-z0-9_-]{11}$' and y.canonical_url='https://www.youtube.com/watch?v='||y.youtube_video_id and o.source_url=y.canonical_url) registry_confirmed,
 exists(select 1 from facodi.youtube_videos y where y.learning_object_id=o.id and y.youtube_video_id is distinct from substring(o.source_url from '^https://www[.]youtube[.]com/watch[?]v=([A-Za-z0-9_-]{11})$')) registry_conflict,
 coalesce(o.source_id ~ '^[A-Za-z0-9_-]{11}$' and o.source_id is distinct from substring(o.source_url from '^https://www[.]youtube[.]com/watch[?]v=([A-Za-z0-9_-]{11})$'),false) native_conflict
 from health_resources r join facodi.learning_objects o on o.id=r.id
 where r.object_type='video' and not exists(select 1 from facodi.kf_youtube_source_scope_v1 v where v.learning_object_id=r.id)
 ) candidates
 ),
 'external_maintenance_pilot',jsonb_build_object(
 'scope','external_reference_review_pilot_v1',
 'open',(select count(*) from facodi.kf_production_demands d where d.signal_type='external_source_health' and d.resolved_at is null),
 'inactive',(select count(*) from facodi.kf_production_demands d where d.signal_type='external_source_health' and d.resolved_at is not null),
 'rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.affected_units desc,x.subject_id) from (
 select d.subject_id,d.evidence->>'title' title,d.evidence->>'source_url' source_url,d.evidence->>'check_status' check_status,d.evidence->>'checked_at' checked_at,
 (d.evidence->>'affected_units')::int affected_units,(d.evidence->>'affected_courses')::int affected_courses,d.first_seen_at,d.last_seen_at,
 encode(sha256(convert_to(d.subject_id::text||'|'||(d.evidence->>'source_version')||'|'||extract(epoch from d.first_seen_at)::text,'UTF8')),'hex') incident_key
 from facodi.kf_production_demands d where d.signal_type='external_source_health' and d.resolved_at is null
 order by (d.evidence->>'affected_units')::int desc,d.subject_id limit 6
 ) x),'[]'::jsonb)
 ),
    'youtube_audit_backlog',(
 select jsonb_build_object('total',count(*),
 'never_checked',count(*) filter(where h.learning_object_id is null),
 'identity_changed',count(*) filter(where h.learning_object_id is not null and h.youtube_id<>s.youtube_id),
 'due',count(*) filter(where h.youtube_id=s.youtube_id and h.next_check_at<=now()),
 'oldest_due_at',min(h.next_check_at) filter(where h.youtube_id=s.youtube_id and h.next_check_at<=now()),
 'observed_last_24h',count(*) filter(where h.youtube_id=s.youtube_id and h.observed_at>now()-interval '24 hours'),
 'observed_last_7d',count(*) filter(where h.youtube_id=s.youtube_id and h.observed_at>now()-interval '7 days'))
 from facodi.kf_youtube_source_scope_v1 s left join facodi.kf_youtube_source_health h on h.learning_object_id=s.learning_object_id
 ),
    'youtube_audit_worker',(
 select jsonb_build_object('active',j.active,'window_hours',24,'runs',count(r.runid),
 'succeeded',count(*) filter(where r.status='succeeded'),
 'failed',count(*) filter(where r.status='failed'),
 'other',count(*) filter(where r.runid is not null and r.status not in ('succeeded','failed')),
 'latest_success',max(r.end_time) filter(where r.status='succeeded'))
 from cron.job j left join cron.job_run_details r on r.jobid=j.jobid and r.start_time>now()-interval '24 hours'
 where j.jobname='facodi-kf-youtube-source-audit'
 group by j.jobid,j.active
 ),
    'youtube_oembed',(
 select jsonb_build_object('total',count(*),'in_scope',count(v.learning_object_id),
  'outside_scope',count(*) filter(where v.learning_object_id is null),
  'available',count(*) filter(where h.outcome='available'),
  'unverified',count(*) filter(where h.outcome='unverified'),
  'unavailable_response',count(*) filter(where h.outcome='unavailable_response'),
  'other',count(*) filter(where h.learning_object_id is not null and (h.outcome is null or h.outcome not in ('available','unverified','unavailable_response'))),
  'not_checked',count(*) filter(where v.learning_object_id is not null and h.learning_object_id is null),
  'review_required',count(*) filter(where h.consecutive_unavailable_days>=2),
  'overdue',count(*) filter(where h.next_check_at<now()))
 from health_resources r left join facodi.kf_youtube_source_scope_v1 v on v.learning_object_id=r.id
 left join facodi.kf_youtube_source_health h on h.learning_object_id=v.learning_object_id and h.youtube_id=v.youtube_id
 where r.object_type='video'
 ),
    'history',coalesce((select jsonb_agg(to_jsonb(s) order by s.observation_day) from (
      select observation_day,observed_at,courses,units,covered,with_playlist from facodi.kf_daily_indicators
      order by observation_day desc limit 30
    ) s),'[]'::jsonb)
  ) into result;
  return result;
end;
$function$;
