CREATE OR REPLACE FUNCTION facodi.list_public_course_resource_coverage_v1(p_course_code text DEFAULT NULL::text, p_limit integer DEFAULT 160)
 RETURNS TABLE(course_code text, course_title text, unit_code text, unit_title text, year integer, semester integer, video_count bigint, playlist_count bigint, reading_count bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
 SELECT c.code,c.title,u.code,u.title,u.year,u.semester,
 (SELECT count(*) FROM facodi.learning_object_relations r
  JOIN facodi.learning_objects v ON v.id=r.child_object_id
  WHERE r.parent_object_id=u.learning_object_id AND r.relation_type='contains'
  AND r.metadata->>'review_status'='approved' AND v.object_type='video'
  AND v.published AND v.status='active'),
 (SELECT count(*) FROM facodi.learning_object_relations r
  JOIN facodi.learning_objects pl ON pl.id=r.child_object_id
  WHERE r.parent_object_id=u.learning_object_id AND r.relation_type='contains'
  AND (r.metadata->>'review_status'='approved' OR r.created_by_mechanism='curricular_content_reuse_v1') AND pl.object_type='playlist'
  AND pl.published AND pl.status='active'),
 (SELECT count(*) FROM facodi.learning_object_relations r
  JOIN facodi.learning_objects res ON res.id=r.child_object_id
  WHERE r.parent_object_id=u.learning_object_id AND r.relation_type='contains'
  AND (r.metadata->>'review_status'='approved' OR r.created_by_mechanism='curricular_content_reuse_v1') AND res.object_type='external_resource'
  AND res.published AND res.status='active')
 FROM facodi.curricular_units u
 JOIN facodi.courses c ON c.id=u.course_id
 JOIN facodi.learning_objects ul ON ul.id=u.learning_object_id
 WHERE c.published AND c.status='active' AND u.published AND u.status='active'
 AND ul.published AND ul.status='active'
 AND (p_course_code IS NULL OR c.code=p_course_code)
 ORDER BY c.code,u.year,u.semester,u.position,u.title
 LIMIT least(greatest(coalesce(p_limit,160),1),200);
$function$
;

