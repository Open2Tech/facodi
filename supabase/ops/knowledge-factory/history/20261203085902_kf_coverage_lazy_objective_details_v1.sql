-- Separate aggregate and per-unit detail endpoints; preserve legacy RPC during rollout.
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
      case when d.unit_id is not null then coalesce(a.signal,jsonb_build_object('method','lexical_candidate_v1','matched',0,'total',0,'pairs',0)) end as alignment
    from facodi.curricular_units u
    join facodi.courses c on c.id=u.course_id
    left join depth d on d.unit_id=u.id
    left join alignment a on a.unit_id=u.id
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
    'history',coalesce((select jsonb_agg(to_jsonb(s) order by s.observation_day) from (
      select observation_day,observed_at,courses,units,covered,with_playlist from facodi.kf_daily_indicators
      order by observation_day desc limit 30
    ) s),'[]'::jsonb)
  ) into result;
  return result;
end;
$function$;
create or replace function facodi.kf_educational_coverage_unit_v1(p_unit_id uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare result jsonb;
begin
 if auth.uid() is null or facodi.kf_editor_live_role_v1() is null then
   raise exception 'Editorial role required' using errcode='42501';
 end if;
 with depth as materialized (select * from facodi.kf_curricular_depth_rows_v1 where unit_id=p_unit_id), 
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
    select a.unit_id,a.outcome_id,a.statement,
      (select count(*) from candidate_pairs p where p.outcome_id=a.outcome_id and p.unit_id=a.unit_id) as candidates,
      coalesce((select jsonb_agg(to_jsonb(p) - 'unit_id' - 'outcome_id' order by p.basis,p.title,p.material_id) from (
        select * from candidate_pairs p where p.outcome_id=a.outcome_id and p.unit_id=a.unit_id
        order by p.basis,p.title,p.material_id limit 3
      ) p),'[]'::jsonb) as examples
    from objectives a
 )
 select case when exists(select 1 from depth) then jsonb_build_object(
   'method','lexical_candidate_v1','matched',count(*) filter(where candidates>0),'total',count(*),
   'pairs',coalesce(sum(candidates),0),'objectives',coalesce(jsonb_agg(to_jsonb(r)-'unit_id' order by r.statement,r.outcome_id),'[]'::jsonb)
 ) end into result from objective_rows r;
 return result;
end;
$function$;
revoke all on function facodi.kf_educational_coverage_summary_v1(),facodi.kf_educational_coverage_unit_v1(uuid) from public,anon,authenticated;
grant execute on function facodi.kf_educational_coverage_summary_v1(),facodi.kf_educational_coverage_unit_v1(uuid) to authenticated;
