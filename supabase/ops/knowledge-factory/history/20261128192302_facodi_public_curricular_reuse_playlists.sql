create policy facodi_public_read_curricular_reuse_playlists on facodi.learning_object_relations for select to anon,authenticated using (
 relation_type='contains' and (learning_object_relations.created_by_mechanism='curricular_content_reuse_v1'
 and learning_object_relations.metadata->>'basis' in ('same_institution_code_title','reviewed_shared_curricular_topics')
 and exists (
 select 1 from facodi.curricular_units tu
 join facodi.courses tc on tc.id=tu.course_id
 join facodi.curricular_units du on du.learning_object_id::text=learning_object_relations.metadata->>'donor_object_id'
 join facodi.courses dc on dc.id=du.course_id
 join facodi.learning_objects tp on tp.id=tu.learning_object_id
 join facodi.learning_objects dp on dp.id=du.learning_object_id
 where tu.learning_object_id=learning_object_relations.parent_object_id and du.id<>tu.id
 and tu.code=learning_object_relations.metadata->>'target_unit_code'
 and du.code=learning_object_relations.metadata->>'donor_unit_code' and dc.slug=learning_object_relations.metadata->>'donor_course'
 and lower(btrim(tu.title))=lower(btrim(du.title))
 and nullif(btrim(tc.institution),'') is not null and tc.institution=dc.institution
 and (learning_object_relations.metadata->>'basis'='reviewed_shared_curricular_topics' or tu.code=du.code)
 and tu.published and du.published and tc.published and dc.published and tp.published and dp.published
 and tu.status='active' and du.status='active' and tc.status='active' and dc.status='active' and tp.status='active' and dp.status='active'
 ))
 and exists(select 1 from facodi.learning_objects child where child.id=learning_object_relations.child_object_id and child.object_type='playlist' and child.published and child.status='active')
);
CREATE OR REPLACE FUNCTION facodi.list_public_editorial_sequences_v2(p_unit_id uuid DEFAULT NULL::uuid, p_unit_code text DEFAULT NULL::text)
 RETURNS TABLE(playlist_id uuid, playlist_slug text, playlist_title text, playlist_description text, language text, item_count integer, unit_codes text[], cover_youtube_id text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
  select pl.id, pl.slug, pl.title, pl.description, pl.language,
    coalesce(vi.item_count, 0), coalesce(uc.codes, '{}'::text[]), vi.cover_youtube_id
  from facodi.learning_objects pl
  left join lateral (
    select count(*)::integer item_count,
      (array_agg(y.youtube_video_id order by r.position, y.youtube_video_id))[1] cover_youtube_id
    from facodi.learning_object_relations r
    join facodi.learning_objects v on v.id = r.child_object_id
    join facodi.youtube_videos y on y.learning_object_id = v.id
    where r.parent_object_id = pl.id
      and r.relation_type = 'contains'
      and r.metadata->>'review_status' = 'approved'
      and r.metadata->>'review_scope' = 'title_and_channel_only'
      and v.object_type = 'video' and v.published and v.status = 'active'
      and y.status = 'published'
  ) vi on true
  left join lateral (
    select array_agg(distinct u.code order by u.code) codes,
      bool_or(u.id = p_unit_id) matches_unit
    from facodi.learning_object_relations rel
    join facodi.curricular_units u on u.learning_object_id = rel.parent_object_id
    join facodi.courses c on c.id = u.course_id
    where rel.child_object_id = pl.id and rel.relation_type = 'contains'
      and (
        (rel.metadata->>'review_status' = 'approved' and (rel.metadata->>'review_scope' = 'title_and_channel_only' or rel.created_by_mechanism = 'existing_public_playlist_mapping'))
        or ((rel.created_by_mechanism='curricular_content_reuse_v1'
 and rel.metadata->>'basis' in ('same_institution_code_title','reviewed_shared_curricular_topics')
 and exists (
 select 1 from facodi.curricular_units tu
 join facodi.courses tc on tc.id=tu.course_id
 join facodi.curricular_units du on du.learning_object_id::text=rel.metadata->>'donor_object_id'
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
          where donor.parent_object_id::text=rel.metadata->>'donor_object_id'
            and donor.child_object_id=rel.child_object_id and donor.relation_type='contains'
            and donor.metadata->>'review_status'='approved'
            and (donor.metadata->>'review_scope' in ('title_and_channel_only','uc_programme_topic_match') or donor.created_by_mechanism='existing_public_playlist_mapping')
        ))
      )
      and u.published and u.status = 'active' and c.published and c.status = 'active'
  ) uc on true
  where pl.object_type = 'playlist' and pl.published and pl.status = 'active'
    and pl.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
    and nullif(pl.metadata->>'canonical_playlist_slug','') IS NULL
    and (p_unit_code is null or p_unit_code = any(uc.codes))
    and (p_unit_id is null or uc.matches_unit)
  order by pl.title, pl.id
  limit 500;
$function$
;

