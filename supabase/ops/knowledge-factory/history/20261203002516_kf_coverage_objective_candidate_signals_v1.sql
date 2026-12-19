-- Read-only objective-resource candidate signals using canonical recognized material IDs. Not pedagogical approval.
create or replace view facodi.kf_curricular_depth_rows_v1 with (security_invoker = true) as
 WITH public_links AS MATERIALIZED (
         SELECT learning_object_relations.parent_object_id,
            learning_object_relations.child_object_id
           FROM facodi.learning_object_relations
          WHERE learning_object_relations.relation_type = 'contains'::text AND (learning_object_relations.relation_type = 'contains'::text AND learning_object_relations.created_by_mechanism = 'verified_external_reading_curation'::text AND (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND (learning_object_relations.metadata ->> 'review_scope'::text) = 'external_landing_page'::text AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.published AND (p_1.status = ANY (ARRAY['active'::text, 'published'::text])) AND p_1.object_type = 'curricular_unit'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects child
                  WHERE child.id = learning_object_relations.child_object_id AND child.published AND (child.status = ANY (ARRAY['active'::text, 'published'::text])) AND child.object_type = 'external_resource'::text)) OR learning_object_relations.relation_type = 'contains'::text AND learning_object_relations.created_by_mechanism = 'curricular_content_reuse_v1'::text AND ((learning_object_relations.metadata ->> 'basis'::text) = ANY (ARRAY['same_institution_code_title'::text, 'reviewed_shared_curricular_topics'::text])) AND (EXISTS ( SELECT 1
                   FROM facodi.curricular_units tu
                     JOIN facodi.courses tc ON tc.id = tu.course_id
                     JOIN facodi.curricular_units du ON du.learning_object_id::text = (learning_object_relations.metadata ->> 'donor_object_id'::text)
                     JOIN facodi.courses dc ON dc.id = du.course_id
                     JOIN facodi.learning_objects tp ON tp.id = tu.learning_object_id
                     JOIN facodi.learning_objects dp ON dp.id = du.learning_object_id
                  WHERE tu.learning_object_id = learning_object_relations.parent_object_id AND du.id <> tu.id AND tu.code = (learning_object_relations.metadata ->> 'target_unit_code'::text) AND du.code = (learning_object_relations.metadata ->> 'donor_unit_code'::text) AND dc.slug = (learning_object_relations.metadata ->> 'donor_course'::text) AND lower(btrim(tu.title)) = lower(btrim(du.title)) AND NULLIF(btrim(tc.institution), ''::text) IS NOT NULL AND tc.institution = dc.institution AND ((learning_object_relations.metadata ->> 'basis'::text) = 'reviewed_shared_curricular_topics'::text OR tu.code = du.code) AND tu.published AND du.published AND tc.published AND dc.published AND tp.published AND dp.published AND tu.status = 'active'::text AND du.status = 'active'::text AND tc.status = 'active'::text AND dc.status = 'active'::text AND tp.status = 'active'::text AND dp.status = 'active'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects child
                  WHERE child.id = learning_object_relations.child_object_id AND (child.object_type = ANY (ARRAY['playlist'::text, 'module'::text, 'document'::text, 'external_resource'::text])) AND child.published AND child.status = 'active'::text)) OR learning_object_relations.relation_type = 'contains'::text AND (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND (learning_object_relations.metadata ->> 'review_scope'::text) = 'playlist_item_editorial_approval'::text AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.object_type = 'curricular_unit'::text AND p_1.published AND p_1.status = 'active'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects c_1
                  WHERE c_1.id = learning_object_relations.child_object_id AND c_1.object_type = 'video'::text AND c_1.published AND c_1.status = 'active'::text)) OR learning_object_relations.relation_type = 'contains'::text AND learning_object_relations.created_by_mechanism = 'kf_curation_release_v1'::text AND (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND (learning_object_relations.metadata ->> 'review_scope'::text) = 'kf_curated_original_reference'::text AND (learning_object_relations.metadata ->> 'publication_scope'::text) = 'original_youtube_reference'::text AND COALESCE(learning_object_relations.metadata ->> 'kf_release_receipt_id'::text, ''::text) ~ '^[0-9a-f-]{36}$'::text AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                     JOIN facodi.curricular_units u_1 ON u_1.learning_object_id = p_1.id
                     JOIN facodi.courses c_1 ON c_1.id = u_1.course_id
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.published AND p_1.status = 'active'::text AND p_1.object_type = 'curricular_unit'::text AND u_1.published AND u_1.status = 'active'::text AND c_1.published AND c_1.status = 'active'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects o_1
                  WHERE o_1.id = learning_object_relations.child_object_id AND o_1.published AND o_1.status = 'active'::text AND o_1.object_type = 'video'::text AND o_1.source_url = ('https://www.youtube.com/watch?v='::text || o_1.source_id))) OR learning_object_relations.relation_type = 'contains'::text AND (learning_object_relations.created_by_mechanism = 'structured_catalog_import'::text OR (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND ((learning_object_relations.metadata ->> 'review_scope'::text) = 'title_and_channel_only'::text OR learning_object_relations.created_by_mechanism = 'existing_public_playlist_mapping'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.published = true AND (p_1.status = ANY (ARRAY['active'::text, 'published'::text])))) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects ch
                  WHERE ch.id = learning_object_relations.child_object_id AND ch.published = true AND (ch.status = ANY (ARRAY['active'::text, 'published'::text])))) OR learning_object_relations.relation_type = 'contains'::text AND learning_object_relations.created_by_mechanism = 'resource_suggestion_review'::text AND (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.object_type = 'curricular_unit'::text AND p_1.published AND (p_1.status = ANY (ARRAY['active'::text, 'published'::text])))) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects ch
                  WHERE ch.id = learning_object_relations.child_object_id AND ch.published AND (ch.status = ANY (ARRAY['active'::text, 'published'::text])))))
        ), public_editorial AS (
         SELECT p_1.id
           FROM facodi.learning_objects p_1
          WHERE p_1.object_type = 'playlist'::text AND p_1.published AND p_1.status = 'active'::text AND (p_1.metadata ->> 'playlist_type'::text) = 'facodi_owned_editorial_sequence'::text AND (EXISTS ( SELECT 1
                   FROM public_links r_1
                     JOIN facodi.learning_objects ch ON ch.id = r_1.child_object_id
                  WHERE r_1.parent_object_id = p_1.id AND ch.object_type = 'video'::text AND ch.published AND ch.status = 'active'::text))
        )
 SELECT u.id AS unit_id,
    u.learning_object_id,
    u.title AS unit_title,
    u.code AS unit_code,
    c.slug AS course_slug,
    c.title AS course_title,
    u.language,
    u.source_url,
    translate(lower(u.title), 'áàâãéêíóôõúç'::text, 'aaaaeeiooouc'::text) ~ '(^|[^a-z])(estagio|projeto|projecto|dissertacao|tese|opcao|optativa|seminario|praticas profissionais)([^a-z]|$)'::text OR lower(u.title) ~~ 'outra (%'::text AS modality_specific,
    count(DISTINCT o.id) AS materials,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = ANY (ARRAY['playlist'::text, 'video'::text])) AS av,
    count(DISTINCT o.id) FILTER (WHERE e.id IS NOT NULL) AS editorial,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = ANY (ARRAY['module'::text, 'document'::text])) AS structured,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'video'::text) AS video_count,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'playlist'::text) AS playlist_count,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'module'::text) AS module_count,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'document'::text) AS document_count,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'external_resource'::text) AS external_resource_count,
    coalesce(array_agg(DISTINCT o.id) FILTER (WHERE o.id IS NOT NULL), ARRAY[]::uuid[]) AS material_ids
   FROM facodi.curricular_units u
     JOIN facodi.courses c ON c.id = u.course_id
     JOIN facodi.learning_objects p ON p.id = u.learning_object_id
     LEFT JOIN public_links r ON r.parent_object_id = u.learning_object_id
     LEFT JOIN facodi.learning_objects o ON o.id = r.child_object_id AND o.published AND o.status = 'active'::text AND (o.object_type = ANY (ARRAY['playlist'::text, 'module'::text, 'document'::text, 'external_resource'::text, 'video'::text]))
     LEFT JOIN public_editorial e ON e.id = o.id
  WHERE u.published AND u.status = 'active'::text AND c.published AND c.status = 'active'::text AND p.published AND p.status = 'active'::text
  GROUP BY u.id, u.learning_object_id, u.title, u.code, c.slug, c.title, u.language, u.source_url;

CREATE OR REPLACE FUNCTION facodi.kf_educational_coverage_v1()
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
    select a.unit_id,a.outcome_id,a.statement,
      (select count(*) from candidate_pairs p where p.outcome_id=a.outcome_id and p.unit_id=a.unit_id) as candidates,
      coalesce((select jsonb_agg(to_jsonb(p) - 'unit_id' - 'outcome_id' order by p.basis,p.title,p.material_id) from (
        select * from candidate_pairs p where p.outcome_id=a.outcome_id and p.unit_id=a.unit_id
        order by p.basis,p.title,p.material_id limit 3
      ) p),'[]'::jsonb) as examples
    from objectives a
 ), alignment as (
    select unit_id,jsonb_build_object('method','lexical_candidate_v1','matched',count(*) filter(where candidates>0),
      'total',count(*),'pairs',sum(candidates),
      'objectives',jsonb_agg(to_jsonb(r)-'unit_id' order by r.statement,r.outcome_id)) as signal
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
      case when d.unit_id is not null then coalesce(a.signal,jsonb_build_object('method','lexical_candidate_v1','matched',0,'total',0,'pairs',0,'objectives','[]'::jsonb)) end as alignment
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
