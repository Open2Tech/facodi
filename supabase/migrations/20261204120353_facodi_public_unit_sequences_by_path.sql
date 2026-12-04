SET LOCAL lock_timeout = '2s';

CREATE FUNCTION facodi.list_public_editorial_sequences_for_unit_path_v1(
  p_course_slug text,
  p_unit_slug text
)
RETURNS TABLE(
  playlist_id uuid,
  playlist_slug text,
  playlist_title text,
  playlist_description text,
  language text,
  item_count integer,
  unit_codes text[],
  cover_youtube_id text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = facodi, pg_temp
AS $function$
  SELECT sequence.*
  FROM (
    SELECT unit.id
    FROM facodi.courses course
    JOIN facodi.curricular_units unit ON unit.course_id = course.id
    WHERE course.slug = p_course_slug
      AND course.published
      AND course.status = 'active'
      AND unit.slug = p_unit_slug
      AND unit.status = 'active'
    ORDER BY unit.year NULLS LAST, unit.semester NULLS LAST,
      unit.position NULLS LAST, unit.title NULLS LAST, unit.id
    LIMIT 1
  ) selected
  CROSS JOIN LATERAL facodi.list_public_editorial_sequences_v2(selected.id) sequence
  ORDER BY sequence.playlist_title, sequence.playlist_id;
$function$;

REVOKE ALL ON FUNCTION facodi.list_public_editorial_sequences_for_unit_path_v1(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION facodi.list_public_editorial_sequences_for_unit_path_v1(text, text) TO anon, authenticated;
