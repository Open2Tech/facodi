-- Add only the existing public video's recorded duration to each reviewed lesson.
-- Preserve the RPC signature, invoker permissions, publication rules and ordering.
CREATE OR REPLACE FUNCTION facodi.get_public_editorial_playlist_v2(p_slug text)
 RETURNS TABLE(playlist_id uuid, playlist_slug text, playlist_title text, playlist_description text, language text, item_count integer, verified_metadata_count integer, items jsonb, curricular_units jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
 SELECT pl.id,pl.slug,pl.title,pl.description,pl.language,
  coalesce(vi.item_count,0),coalesce(vi.verified_metadata_count,0),
  coalesce(vi.items,'[]'::jsonb),coalesce(uc.units,'[]'::jsonb)
 FROM facodi.learning_objects pl
 LEFT JOIN LATERAL (
  SELECT count(*)::integer item_count,
   count(*) FILTER (WHERE (coalesce(y.metadata->>'metadata_verified_from_youtube_og','false')='true' OR (coalesce(y.metadata->>'metadata_verified_from_youtube_oembed','false')='true' AND coalesce(y.metadata->'source_evidence'->>'method','')='youtube_oembed' AND coalesce(y.metadata->'source_evidence'->>'status','')='200' AND nullif(btrim(y.metadata->'source_evidence'->>'title'),'') IS NOT NULL AND nullif(btrim(y.metadata->'source_evidence'->>'author'),'') IS NOT NULL)))::integer verified_metadata_count,
   jsonb_agg(jsonb_build_object(
    'position',r.position,
    'video_id',v.id,
    'slug',v.slug,
    'activity',case when jsonb_typeof(r.metadata->'editorial_activity')='string' then nullif(btrim(r.metadata->>'editorial_activity'),'') else null end,
    'youtube_id',y.youtube_video_id,
    'duration_seconds',case when y.duration_seconds between 1 and 10000000 then y.duration_seconds else null end,
    'title',v.title,
    'channel',y.channel_title,
    'language',v.language,
    'youtube_url',y.canonical_url,
    'thumbnail_url',y.thumbnails->'default'->>'url',
    'metadata_verified',(coalesce(y.metadata->>'metadata_verified_from_youtube_og','false')='true' OR (coalesce(y.metadata->>'metadata_verified_from_youtube_oembed','false')='true' AND coalesce(y.metadata->'source_evidence'->>'method','')='youtube_oembed' AND coalesce(y.metadata->'source_evidence'->>'status','')='200' AND nullif(btrim(y.metadata->'source_evidence'->>'title'),'') IS NOT NULL AND nullif(btrim(y.metadata->'source_evidence'->>'author'),'') IS NOT NULL))
   ) ORDER BY r.position,y.youtube_video_id) items
  FROM facodi.learning_object_relations r
  JOIN facodi.learning_objects v ON v.id=r.child_object_id
  JOIN facodi.youtube_videos y ON y.learning_object_id=v.id
  WHERE r.parent_object_id=pl.id
  AND r.relation_type='contains'
  AND r.metadata->>'review_status'='approved'
  AND r.metadata->>'review_scope'='title_and_channel_only'
  AND v.object_type='video' AND v.published AND v.status='active'
  AND y.status='published'
 ) vi ON true
 LEFT JOIN LATERAL (
  SELECT jsonb_agg(jsonb_build_object(
   'unit_code',u.code,'unit_title',u.title,
   'unit_slug',u.slug,'course_code',c.code,'course_slug',c.slug
  ) ORDER BY c.code,u.code) units
  FROM facodi.learning_object_relations rel
  JOIN facodi.curricular_units u ON u.learning_object_id=rel.parent_object_id
  JOIN facodi.courses c ON c.id=u.course_id
  WHERE rel.child_object_id=pl.id AND rel.relation_type='contains'
    AND rel.metadata->>'review_status'='approved'
    and (
      rel.metadata->>'review_scope' = 'title_and_channel_only'
      or rel.created_by_mechanism = 'existing_public_playlist_mapping'
    )
    AND u.published AND u.status='active' AND c.published AND c.status='active'
 ) uc ON true
 WHERE pl.slug=coalesce((
 SELECT alias.metadata->>'canonical_playlist_slug'
 FROM facodi.learning_objects alias WHERE alias.slug=p_slug AND alias.object_type='playlist'
 AND alias.published AND alias.status='active'
 AND nullif(alias.metadata->>'canonical_playlist_slug','') IS NOT NULL
 LIMIT 1
),p_slug) AND pl.object_type='playlist'
   AND pl.published AND pl.status='active'
   AND pl.metadata->>'playlist_type'='facodi_owned_editorial_sequence'
 LIMIT 1;
$function$;
