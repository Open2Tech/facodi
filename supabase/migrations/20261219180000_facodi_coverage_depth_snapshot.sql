-- Private on-demand snapshot of kf_curricular_depth_rows_v1 for the editorial
-- coverage dashboard. The live view stays canonical; the snapshot only caches
-- its output so the summary fits the 8 s authenticated budget on cold starts.
-- No scheduled job: editors refresh it on demand, bounded by a minimum age.

create table facodi.kf_curricular_depth_snapshot (
  unit_id uuid primary key,
  learning_object_id uuid,
  unit_title text,
  unit_code text,
  course_slug text,
  course_title text,
  language text,
  source_url text,
  modality_specific boolean,
  materials bigint,
  av bigint,
  editorial bigint,
  structured bigint,
  video_count bigint,
  playlist_count bigint,
  module_count bigint,
  document_count bigint,
  external_resource_count bigint,
  material_ids uuid[],
  generated_at timestamptz not null
);
alter table facodi.kf_curricular_depth_snapshot enable row level security;
revoke all on facodi.kf_curricular_depth_snapshot from public, anon, authenticated;
grant select on facodi.kf_curricular_depth_snapshot to service_role;
comment on table facodi.kf_curricular_depth_snapshot is
  'Private cache of kf_curricular_depth_rows_v1, rewritten on demand by kf_refresh_curricular_depth_snapshot_v1. Not a historical record.';

create or replace function facodi.kf_refresh_curricular_depth_snapshot_v1(p_max_age interval default interval '10 minutes')
returns timestamptz
language plpgsql
volatile
security definer
set search_path to ''
as $$
declare
  measured_at timestamptz;
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and (auth.uid() is null or facodi.kf_editor_live_role_v1() is null) then
    raise exception 'Editorial role required' using errcode = '42501';
  end if;
  select max(s.generated_at) into measured_at from facodi.kf_curricular_depth_snapshot s;
  if measured_at is not null and measured_at > now() - greatest(coalesce(p_max_age, interval '10 minutes'), interval '1 minute') then
    return measured_at;
  end if;
  if not pg_try_advisory_xact_lock(hashtext('facodi.kf_curricular_depth_snapshot')) then
    return measured_at;
  end if;
  delete from facodi.kf_curricular_depth_snapshot where true;
  insert into facodi.kf_curricular_depth_snapshot (
    unit_id, learning_object_id, unit_title, unit_code, course_slug, course_title, language, source_url,
    modality_specific, materials, av, editorial, structured, video_count, playlist_count, module_count,
    document_count, external_resource_count, material_ids, generated_at)
  select d.unit_id, d.learning_object_id, d.unit_title, d.unit_code, d.course_slug, d.course_title, d.language, d.source_url,
    d.modality_specific, d.materials, d.av, d.editorial, d.structured, d.video_count, d.playlist_count, d.module_count,
    d.document_count, d.external_resource_count, d.material_ids, now()
  from facodi.kf_curricular_depth_rows_v1 d;
  return now();
end;
$$;
revoke all on function facodi.kf_refresh_curricular_depth_snapshot_v1(interval) from public, anon;
grant execute on function facodi.kf_refresh_curricular_depth_snapshot_v1(interval) to authenticated, service_role;
comment on function facodi.kf_refresh_curricular_depth_snapshot_v1(interval) is
  'Editor/service_role: recompute the private depth snapshot when older than p_max_age (minimum 1 minute). Skips when another refresh holds the lock. Returns the snapshot time.';

CREATE OR REPLACE FUNCTION facodi.kf_educational_coverage_summary_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; measured_at timestamptz;
begin
  if auth.uid() is null or facodi.kf_editor_live_role_v1() is null then
    raise exception 'Editorial role required' using errcode = '42501';
  end if;
  select max(s.generated_at) into measured_at from facodi.kf_curricular_depth_snapshot s;
  measured_at := coalesce(measured_at, now());
  with depth as materialized (
    select unit_id,learning_object_id,unit_title,unit_code,course_slug,course_title,language,source_url,modality_specific,materials,av,editorial,structured,video_count,playlist_count,module_count,document_count,external_resource_count,material_ids from facodi.kf_curricular_depth_snapshot
    union all
    select unit_id,learning_object_id,unit_title,unit_code,course_slug,course_title,language,source_url,modality_specific,materials,av,editorial,structured,video_count,playlist_count,module_count,document_count,external_resource_count,material_ids from facodi.kf_curricular_depth_rows_v1
    where not exists (select 1 from facodi.kf_curricular_depth_snapshot)
  ), 
 objectives as materialized (
    select d.unit_id,o.id as outcome_id,o.statement,
      nullif(btrim(regexp_replace(lower(coalesce(case when jsonb_typeof(o.metadata->'topic')='string' then o.metadata->>'topic' end,'')), '[^[:alnum:]]+', ' ', 'g')),'') as topic_key,
      btrim(regexp_replace(lower(coalesce(o.statement,'')), '[^[:alnum:]]+', ' ', 'g')) as statement_norm,d.material_ids
    from depth d join facodi.learning_outcomes o on o.learning_object_id=d.learning_object_id
 ), material_norms as materialized (
    select m.id,m.title,m.object_type,
      btrim(regexp_replace(lower(coalesce(m.metadata->>'topic','')), '[^[:alnum:]]+', ' ', 'g')) as topic_norm,
      ' '||btrim(regexp_replace(lower(coalesce(m.title,'')), '[^[:alnum:]]+', ' ', 'g'))||' ' as title_padded,
      btrim(regexp_replace(lower(coalesce(m.metadata->>'learning_objective','')), '[^[:alnum:]]+', ' ', 'g')) as objective_norm
    from facodi.learning_objects m where m.id in (select unnest(material_ids) from depth)
 ), candidate_pairs as materialized (
    select a.unit_id,a.outcome_id,m.id as material_id,m.title,m.object_type,
      case when length(a.statement_norm)>=12 and a.statement_norm=m.objective_norm then 'objective_exact'
      when a.topic_key=m.topic_norm then 'topic_exact' else 'title_phrase' end as basis
    from objectives a cross join lateral unnest(a.material_ids) as material(id)
    join material_norms m on m.id=material.id
    where (length(a.topic_key)>=8 and a.topic_key like '% %' and (a.topic_key=m.topic_norm or m.title_padded like ('% '||a.topic_key||' %')))
      or (length(a.statement_norm)>=12 and a.statement_norm=m.objective_norm)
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
    max(checked_at) as latest_evidence from depth d cross join lateral unnest(d.material_ids) as material(id) join health_resources h on h.id=material.id group by d.unit_id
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
  select jsonb_build_object('contract','kf_educational_coverage.v1','generated_at',now(),'depth_measured_at',measured_at,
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
 'rows',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('native_task',(
 select jsonb_build_object('task_id',r.source_task_id,'stage_id',(r.payload->>'stage_id')::int,'stage_name',r.payload->>'stage_name','active',(r.payload->>'active')::boolean,'recorded_at',r.created_at,'remote_write_date',r.payload->>'remote_write_date')
 from facodi.kf_bridge_receipts r where r.status='applied' and r.payload->>'contract'='external_maintenance_task_observation.v1' and r.payload->>'subject_id'=x.subject_id::text and r.payload->>'incident_key'=x.incident_key
 order by r.created_at desc,r.id desc limit 1
 )) order by x.affected_units desc,x.subject_id) from (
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
 from cron.job j left join lateral (
 select d.runid,d.status,d.end_time from cron.job_run_details d
 where j.active and d.jobid=j.jobid and d.start_time>now()-interval '24 hours'
 offset 0
 ) r on true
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

select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select facodi.kf_refresh_curricular_depth_snapshot_v1();

NOTIFY pgrst, 'reload schema';
