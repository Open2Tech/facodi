-- Recognize verified YouTube oEmbed identity evidence alongside legacy OG evidence.
-- No change to public RPC signatures, visibility predicates, editorial review or ACLs.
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
$function$
;

CREATE OR REPLACE FUNCTION facodi.get_public_unit_learning_path_v1(p_course_code text, p_unit_code text)
 RETURNS TABLE(course_code text, course_title text, unit_code text, unit_title text, unit_year integer, unit_semester integer, unit_ects numeric, learning_goals jsonb, reading_references jsonb, video_playlists jsonb, individual_videos jsonb, editorial_info jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
 SELECT c.code,c.title,u.code,u.title,u.year,u.semester,u.ects,
 coalesce(goals.goals,'[]'::jsonb),
 coalesce(reads.references,'[]'::jsonb),
 coalesce(playlists.lists,'[]'::jsonb),
 coalesce(vids.items,'[]'::jsonb),
 jsonb_build_object(
  'official_plan_url',u.plan_url,
  'study_topics',coalesce(u.metadata->'study_topics','[]'::jsonb),
  'study_goals_are_editorial',true,
  'resources_are_supplementary',true,
  'video_review_scope','title_and_channel_not_full_content',
  'copyright_verified',false)
 FROM facodi.curricular_units u
 JOIN facodi.courses c ON c.id=u.course_id
 JOIN facodi.learning_objects ul ON ul.id=u.learning_object_id
 LEFT JOIN LATERAL(
   SELECT jsonb_agg(jsonb_build_object(
    'position',o.position,'statement',o.statement,
    'teacher_validated',coalesce((o.metadata->>'teacher_validated')::boolean,false)
   ) ORDER BY o.position) goals
   FROM facodi.learning_outcomes o
   WHERE o.learning_object_id=ul.id
 ) goals ON true
 LEFT JOIN LATERAL(
   SELECT jsonb_agg(jsonb_build_object(
    'id',res.id,'title',res.title,'summary',res.description,
    'source_url',res.source_url,
    'resource_purpose',coalesce(r.metadata->>'resource_purpose','study_reference')
   ) ORDER BY r.position,res.title) references
   FROM facodi.learning_object_relations r
   JOIN facodi.learning_objects res ON res.id=r.child_object_id
   WHERE r.parent_object_id=ul.id AND r.relation_type='contains'
   AND r.metadata->>'review_status'='approved'
   AND res.object_type='external_resource' AND res.published AND res.status='active'
 ) reads ON true
 LEFT JOIN LATERAL(
   SELECT jsonb_agg(jsonb_build_object(
     'id',pl.id,'slug',pl.slug,'title',pl.title,
     'summary',pl.description,'objectives',pl.objectives,
     'resource_stats',coalesce(pl.metadata->'learning_resource_stats','{}'::jsonb)
   ) ORDER BY r.position,pl.title) lists
   FROM facodi.learning_object_relations r
   JOIN facodi.learning_objects pl ON pl.id=r.child_object_id
   WHERE r.parent_object_id=ul.id AND r.relation_type='contains'
   AND r.metadata->>'review_status'='approved'
   AND pl.object_type='playlist' AND pl.published AND pl.status='active'
 ) playlists ON true
 LEFT JOIN LATERAL(
  SELECT jsonb_agg(jsonb_build_object(
    'id',z.id,'title',z.title,'channel',z.channel,
    'youtube_id',z.youtube_id,'youtube_url',z.youtube_url,
    'thumbnail_url',z.thumbnail_url,
    'title_verified_at_source',z.verified
  ) ORDER BY z.position,z.title) items
  FROM(
   SELECT v.id,v.title,yt.channel_title channel,
    yt.youtube_video_id youtube_id,yt.canonical_url youtube_url,
    yt.thumbnails->'default'->>'url' thumbnail_url,
    (coalesce(yt.metadata->>'metadata_verified_from_youtube_og','false')='true' OR (coalesce(yt.metadata->>'metadata_verified_from_youtube_oembed','false')='true' AND coalesce(yt.metadata->'source_evidence'->>'method','')='youtube_oembed' AND coalesce(yt.metadata->'source_evidence'->>'status','')='200' AND nullif(btrim(yt.metadata->'source_evidence'->>'title'),'') IS NOT NULL AND nullif(btrim(yt.metadata->'source_evidence'->>'author'),'') IS NOT NULL)) verified,
    r.position
   FROM facodi.learning_object_relations r
   JOIN facodi.learning_objects v ON v.id=r.child_object_id
   JOIN facodi.youtube_videos yt ON yt.learning_object_id=v.id
   WHERE r.parent_object_id=ul.id AND r.relation_type='contains'
   AND r.metadata->>'review_status'='approved'
   AND v.object_type='video' AND v.published AND v.status='active'
   AND yt.status='published'
   ORDER BY r.position,v.title LIMIT 100
  ) z
 ) vids ON true
 WHERE c.code=p_course_code AND u.code=p_unit_code
 AND c.published AND c.status='active'
 AND u.published AND u.status='active'
 AND ul.published AND ul.status='active'
 LIMIT 1;
$function$
;
