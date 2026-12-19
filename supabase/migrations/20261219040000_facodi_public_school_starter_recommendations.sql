DO $preflight$
DECLARE
  school_course_count integer;
  sequence_count integer;
BEGIN
  SELECT count(*) INTO school_course_count
  FROM facodi.courses c
  JOIN facodi.learning_objects lo ON lo.id = c.learning_object_id
  WHERE c.slug IN ('ensino-secundario-portugal', 'ensino-medio-brasil')
    AND c.school = 'FACODI Escola'
    AND c.metadata->>'country' = CASE c.slug
      WHEN 'ensino-secundario-portugal' THEN 'PT'
      WHEN 'ensino-medio-brasil' THEN 'BR'
    END
    AND lo.object_type = 'course'
    AND lo.published AND lo.status = 'active';

  SELECT count(*) INTO sequence_count
  FROM facodi.learning_objects lo
  WHERE lo.slug = ANY (ARRAY[
    'facodi-math-funcoes-graficos',
    'facodi-playlist-ifes-mesalva-funcoes-progressao',
    'facodi-math-exponenciais-logaritmos',
    'facodi-playlist-ifes-mesalva-estatistica',
    'facodi-playlist-ifes-mesalva-geometria-espacial',
    'facodi-science-fisica-vetores-cinematica',
    'facodi-science-fisica-dinamica-newton',
    'facodi-science-fisica-trabalho-energia',
    'facodi-playlist-ifes-mesalva-ligacoes-quimicas',
    'facodi-science-quimica-termoquimica-gases',
    'facodi-science-biologia-genetica-hereditariedade',
    'facodi-science-biologia-evolucao-ecologia',
    'facodi-playlist-ifes-aladim-historia-geral',
    'facodi-playlist-ifes-aladim-historia-brasil',
    'facodi-science-geografia-clima-geopolitica',
    'facodi-playlist-ifes-aladim-redacao-enem',
    'facodi-seq-20261129-ingles-tempos',
    'facodi-seq-20261129-news-english'
  ])
    AND lo.object_type = 'playlist'
    AND lo.published AND lo.status = 'active'
    AND lo.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
    AND NULLIF(lo.metadata->>'canonical_playlist_slug', '') IS NULL;

  IF school_course_count <> 2 OR sequence_count <> 18 THEN
    RAISE EXCEPTION 'School starter preflight failed: % public courses and % public sequences', school_course_count, sequence_count;
  END IF;
END
$preflight$;

WITH school_courses AS (
  SELECT c.learning_object_id AS parent_object_id, c.metadata->>'country' AS country
  FROM facodi.courses c
  JOIN facodi.learning_objects lo ON lo.id = c.learning_object_id
  WHERE c.slug IN ('ensino-secundario-portugal', 'ensino-medio-brasil')
    AND c.school = 'FACODI Escola'
    AND lo.object_type = 'course'
    AND lo.published AND lo.status = 'active'
),
starter_groups(group_key, sequence_slug, group_position) AS (
  VALUES
    ('math', 'facodi-math-funcoes-graficos', 1),
    ('math', 'facodi-playlist-ifes-mesalva-funcoes-progressao', 2),
    ('math', 'facodi-math-exponenciais-logaritmos', 3),
    ('math', 'facodi-playlist-ifes-mesalva-estatistica', 4),
    ('math', 'facodi-playlist-ifes-mesalva-geometria-espacial', 5),
    ('science', 'facodi-science-fisica-vetores-cinematica', 1),
    ('science', 'facodi-science-fisica-dinamica-newton', 2),
    ('science', 'facodi-science-fisica-trabalho-energia', 3),
    ('science', 'facodi-playlist-ifes-mesalva-ligacoes-quimicas', 4),
    ('science', 'facodi-science-quimica-termoquimica-gases', 5),
    ('science', 'facodi-science-biologia-genetica-hereditariedade', 6),
    ('science', 'facodi-science-biologia-evolucao-ecologia', 7),
    ('humanities', 'facodi-playlist-ifes-aladim-historia-geral', 1),
    ('humanities', 'facodi-playlist-ifes-aladim-historia-brasil', 2),
    ('humanities', 'facodi-science-geografia-clima-geopolitica', 3),
    ('humanities', 'facodi-playlist-ifes-aladim-redacao-enem', 4),
    ('languages', 'facodi-seq-20261129-ingles-tempos', 1),
    ('languages', 'facodi-seq-20261129-news-english', 2)
),
year_suggestions(country, sequence_slug, school_year) AS (
  VALUES
    ('PT', 'facodi-math-funcoes-graficos', 10),
    ('PT', 'facodi-playlist-ifes-mesalva-funcoes-progressao', 11),
    ('PT', 'facodi-math-exponenciais-logaritmos', 12),
    ('BR', 'facodi-playlist-ifes-mesalva-funcoes-progressao', 1),
    ('BR', 'facodi-playlist-ifes-mesalva-estatistica', 2),
    ('BR', 'facodi-playlist-ifes-mesalva-geometria-espacial', 3)
),
recommendations AS (
  SELECT
    sc.parent_object_id,
    lo.id AS child_object_id,
    group_data.group_key,
    sc.country,
    group_data.group_position,
    year_data.school_year
  FROM school_courses sc
  CROSS JOIN starter_groups group_data
  JOIN facodi.learning_objects lo
    ON lo.slug = group_data.sequence_slug
   AND lo.object_type = 'playlist'
   AND lo.published AND lo.status = 'active'
   AND lo.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
   AND NULLIF(lo.metadata->>'canonical_playlist_slug', '') IS NULL
  LEFT JOIN year_suggestions year_data
    ON year_data.country = sc.country
   AND year_data.sequence_slug = lo.slug
)
INSERT INTO facodi.learning_object_relations (
  parent_object_id, child_object_id, relation_type, position,
  created_by_mechanism, metadata
)
SELECT
  r.parent_object_id,
  r.child_object_id,
  'recommended_for',
  r.group_position,
  'facodi_school_starter_curation_v1',
  jsonb_build_object(
    'recommendation_set', 'facodi_school_starter_v1',
    'country', r.country,
    'group_key', r.group_key,
    'school_year', r.school_year,
    'editorial_scope', 'supplementary_study_not_curriculum_mapping'
  )
FROM recommendations r
ON CONFLICT (parent_object_id, child_object_id, relation_type) DO UPDATE
SET position = EXCLUDED.position,
    created_by_mechanism = EXCLUDED.created_by_mechanism,
    metadata = EXCLUDED.metadata,
    updated_at = now()
WHERE facodi.learning_object_relations.created_by_mechanism = EXCLUDED.created_by_mechanism
  AND facodi.learning_object_relations.metadata->>'recommendation_set' = 'facodi_school_starter_v1';

DO $assert_seed$
DECLARE
  recommendation_count integer;
BEGIN
  SELECT count(*) INTO recommendation_count
  FROM facodi.learning_object_relations
  WHERE relation_type = 'recommended_for'
    AND created_by_mechanism = 'facodi_school_starter_curation_v1'
    AND metadata->>'recommendation_set' = 'facodi_school_starter_v1';

  IF recommendation_count <> 36 THEN
    RAISE EXCEPTION 'Expected 36 school starter recommendations, found %', recommendation_count;
  END IF;
END
$assert_seed$;

DROP POLICY IF EXISTS facodi_public_read_school_starter_recommendations
  ON facodi.learning_object_relations;

CREATE POLICY facodi_public_read_school_starter_recommendations
ON facodi.learning_object_relations
FOR SELECT TO anon, authenticated
USING (
  relation_type = 'recommended_for'
  AND created_by_mechanism = 'facodi_school_starter_curation_v1'
  AND metadata->>'recommendation_set' = 'facodi_school_starter_v1'
  AND metadata->>'country' IN ('PT', 'BR')
  AND metadata->>'group_key' IN ('math', 'science', 'humanities', 'languages')
  AND metadata->>'editorial_scope' = 'supplementary_study_not_curriculum_mapping'
  AND (
    metadata->>'school_year' IS NULL
    OR (
      metadata->>'group_key' = 'math'
      AND (
        (metadata->>'country' = 'PT' AND metadata->>'school_year' IN ('10', '11', '12'))
        OR (metadata->>'country' = 'BR' AND metadata->>'school_year' IN ('1', '2', '3'))
      )
    )
  )
  AND position > 0
  AND EXISTS (
    SELECT 1
    FROM facodi.learning_objects parent
    WHERE parent.id = learning_object_relations.parent_object_id
      AND parent.object_type = 'course'
      AND parent.slug = CASE learning_object_relations.metadata->>'country'
        WHEN 'PT' THEN 'ensino-secundario-portugal'
        WHEN 'BR' THEN 'ensino-medio-brasil'
      END
      AND parent.published AND parent.status = 'active'
  )
  AND EXISTS (
    SELECT 1
    FROM facodi.learning_objects child
    WHERE child.id = learning_object_relations.child_object_id
      AND child.object_type = 'playlist'
      AND child.published AND child.status = 'active'
      AND child.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
      AND NULLIF(child.metadata->>'canonical_playlist_slug', '') IS NULL
  )
);

NOTIFY pgrst, 'reload schema';
