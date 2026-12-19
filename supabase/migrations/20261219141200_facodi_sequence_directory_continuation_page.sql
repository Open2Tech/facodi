-- Allow up to 200 rows per continuation page so the full directory (546 sequences) needs
-- 1 + 3 round trips instead of 11; the first page stays at 50. Output is unchanged (hash-verified).
CREATE OR REPLACE FUNCTION facodi.list_public_editorial_sequence_directory_page_v1(p_after_title text DEFAULT NULL::text, p_after_id uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 50)
 RETURNS TABLE(playlist_id uuid, playlist_slug text, playlist_title text, playlist_description text, language text, unit_codes text[])
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'facodi', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$ begin if (p_after_title is null) <> (p_after_id is null) then raise exception 'Both cursor fields are required' using errcode='22023'; end if; return query with candidates as materialized (select pl.id,pl.slug,pl.title,pl.description,pl.language from facodi.learning_objects pl where pl.object_type = 'playlist' and pl.published and pl.status = 'active'
    and pl.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
    and nullif(pl.metadata->>'canonical_playlist_slug','') IS NULL




 and (p_after_id is null or (pl.title,pl.id) > (p_after_title,p_after_id)) order by pl.title,pl.id limit greatest(1,least(coalesce(p_limit,50),200))), uc as materialized (select pl.id, array_agg(distinct u.code order by u.code) codes 
    from candidates pl join facodi.learning_object_relations rel on rel.child_object_id=pl.id
    join facodi.curricular_units u on u.learning_object_id = rel.parent_object_id
    join facodi.courses c on c.id = u.course_id join facodi.learning_objects ulo on ulo.id = u.learning_object_id and ulo.published and ulo.status in ('active','published')
    where rel.relation_type = 'contains'
      and (
        (rel.metadata->>'review_status' = 'approved' and (rel.metadata->>'review_scope' = 'title_and_channel_only' or rel.created_by_mechanism = 'existing_public_playlist_mapping'))
        or ((rel.created_by_mechanism='curricular_content_reuse_v1'
 and rel.metadata->>'basis' in ('same_institution_code_title','reviewed_shared_curricular_topics')
 and exists (
 select 1 from facodi.curricular_units tu
 join facodi.courses tc on tc.id=tu.course_id
 join facodi.curricular_units du on du.learning_object_id=(case when rel.metadata->>'donor_object_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (rel.metadata->>'donor_object_id')::uuid end)
 join facodi.courses dc on dc.id=du.course_id
 join facodi.learning_objects tp on tp.id=tu.learning_object_id
 join facodi.learning_objects dp on dp.id=du.learning_object_id
 where tu.learning_object_id=rel.parent_object_id and du.id<>tu.id
 and tu.code=rel.metadata->>'target_unit_code'
 and du.code=rel.metadata->>'donor_unit_code' and dc.slug=rel.metadata->>'donor_course'
 and lower(btrim(tu.title))=lower(btrim(du.title))
 and nullif(btrim(tc.institution),'') is not null and tc.institution=dc.institution
 and (rel.metadata->>'basis'='reviewed_shared_curricular_topics' or tu.code=du.code)
 and tu.published and du.published and tc.published and dc.published and tp.published and dp.published
 and tu.status='active' and du.status='active' and tc.status='active' and dc.status='active' and tp.status='active' and dp.status='active'
 )) and exists (
          select 1 from facodi.learning_object_relations donor
          where donor.parent_object_id=(case when rel.metadata->>'donor_object_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (rel.metadata->>'donor_object_id')::uuid end)
            and donor.child_object_id=rel.child_object_id and donor.relation_type='contains'
            and donor.metadata->>'review_status'='approved'
            and (donor.metadata->>'review_scope' in ('title_and_channel_only','uc_programme_topic_match') or donor.created_by_mechanism='existing_public_playlist_mapping')
        ))
      )
      and u.published and u.status = 'active' and c.published and c.status = 'active' group by pl.id) select pl.*,coalesce(uc.codes,'{}'::text[]) from candidates pl left join uc on uc.id=pl.id order by pl.title,pl.id; end; $function$
;
