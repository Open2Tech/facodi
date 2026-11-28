-- Preserve the current public presentation while moving course choices to the catalog.
update facodi.courses as course
set metadata = coalesce(course.metadata, '{}'::jsonb) || jsonb_build_object('presentation', config.presentation)
from (values
  ('astronomia-astrofisica-gacs-2018', '{"unit_labels":"editorial_steps"}'::jsonb),
  ('ufes-letras-ingles', '{"unit_labels":"electives","sections":["curriculum_archive"]}'::jsonb),
  ('psicologia', '{"curriculum":"placements"}'::jsonb),
  ('neurociencias-cognitivas-neuropsicologia', '{"curriculum":"placements"}'::jsonb),
  ('gestao', '{"sections":["curriculum_archive"]}'::jsonb),
  ('ciencias-da-comunicacao', '{"sections":["media_lab","newsroom_challenge","official_fuc","curriculum_archive"]}'::jsonb),
  ('ifes-cariacica-administracao-integrado-2026', '{"sections":["year_journey"]}'::jsonb)
) as config(slug, presentation)
where course.slug = config.slug and course.metadata->'presentation' is null;

-- Preserve code-based callers and select an exact curricular unit in the classroom.
CREATE OR REPLACE FUNCTION facodi.list_public_editorial_sequences_v2(p_unit_id uuid DEFAULT NULL, p_unit_code text DEFAULT NULL)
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
      and rel.metadata->>'review_status' = 'approved'
      and (
      rel.metadata->>'review_scope' = 'title_and_channel_only'
      or rel.created_by_mechanism = 'existing_public_playlist_mapping'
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
revoke all on function facodi.list_public_editorial_sequences_v2(uuid, text) from public, anon, authenticated, service_role;
grant execute on function facodi.list_public_editorial_sequences_v2(uuid, text) to anon, authenticated;

CREATE OR REPLACE FUNCTION facodi.list_public_editorial_sequences_v1(p_unit_code text DEFAULT NULL::text)
 RETURNS TABLE(playlist_id uuid, playlist_slug text, playlist_title text, playlist_description text, language text, item_count integer, unit_codes text[], cover_youtube_id text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
  select * from facodi.list_public_editorial_sequences_v2(null, p_unit_code);
$function$;
