DO $contract$
DECLARE
  recommendations integer;
  unique_sequences integer;
  year_suggestions integer;
  portugal_rows integer;
  brazil_rows integer;
BEGIN
  SELECT count(*), count(DISTINCT child_object_id),
    count(*) FILTER (WHERE metadata->>'school_year' IS NOT NULL),
    count(*) FILTER (WHERE metadata->>'country' = 'PT'),
    count(*) FILTER (WHERE metadata->>'country' = 'BR')
  INTO recommendations, unique_sequences, year_suggestions, portugal_rows, brazil_rows
  FROM facodi.learning_object_relations
  WHERE relation_type = 'recommended_for'
    AND created_by_mechanism = 'facodi_school_starter_curation_v1'
    AND metadata->>'recommendation_set' = 'facodi_school_starter_v1';

  IF recommendations <> 36 OR unique_sequences <> 18 OR year_suggestions <> 6
    OR portugal_rows <> 18 OR brazil_rows <> 18 THEN
    RAISE EXCEPTION 'Unexpected recommendation totals: rows %, sequences %, school-years %, PT %, BR %',
      recommendations, unique_sequences, year_suggestions, portugal_rows, brazil_rows;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM facodi.learning_object_relations r
    JOIN facodi.learning_objects parent ON parent.id = r.parent_object_id
    JOIN facodi.learning_objects child ON child.id = r.child_object_id
    WHERE r.created_by_mechanism = 'facodi_school_starter_curation_v1'
      AND r.metadata->>'recommendation_set' = 'facodi_school_starter_v1'
      AND (
        parent.slug <> CASE r.metadata->>'country'
          WHEN 'PT' THEN 'ensino-secundario-portugal'
          WHEN 'BR' THEN 'ensino-medio-brasil'
        END
        OR child.object_type <> 'playlist'
        OR child.metadata->>'playlist_type' <> 'facodi_owned_editorial_sequence'
        OR r.metadata->>'editorial_scope' <> 'supplementary_study_not_curriculum_mapping'
      )
  ) THEN
    RAISE EXCEPTION 'School starter recommendation has invalid parent, child, or editorial scope';
  END IF;
END
$contract$;

INSERT INTO facodi.learning_objects(id, slug, title, object_type, published, status, metadata)
VALUES (
  'f0000000-0000-0000-0000-000000000001',
  'private-test-sequence',
  'Private test sequence',
  'playlist',
  true,
  'active',
  '{"playlist_type":"facodi_owned_editorial_sequence"}'
);

INSERT INTO facodi.learning_object_relations(
  parent_object_id, child_object_id, relation_type, position,
  created_by_mechanism, metadata
)
VALUES (
  md5('ensino-secundario-portugal')::uuid,
  'f0000000-0000-0000-0000-000000000001',
  'recommended_for',
  1,
  'other_mechanism',
  '{"recommendation_set":"not_public"}'
), (
  md5('ensino-medio-brasil')::uuid,
  'f0000000-0000-0000-0000-000000000001',
  'recommended_for',
  1,
  'facodi_school_starter_curation_v1',
  '{"recommendation_set":"facodi_school_starter_v1","country":"PT","group_key":"math","school_year":10,"editorial_scope":"supplementary_study_not_curriculum_mapping"}'
);

UPDATE facodi.learning_objects
SET published = false
WHERE slug = 'facodi-math-funcoes-graficos';

SET ROLE anon;
DO $public_access$
DECLARE
  visible_rows integer;
  hidden_rows integer;
BEGIN
  SELECT count(*) INTO visible_rows FROM facodi.learning_object_relations;
  SELECT count(*) INTO hidden_rows
  FROM facodi.learning_object_relations
  WHERE child_object_id = md5('facodi-math-funcoes-graficos')::uuid
     OR child_object_id = 'f0000000-0000-0000-0000-000000000001';

  IF visible_rows <> 34 OR hidden_rows <> 0 THEN
    RAISE EXCEPTION 'Public RLS returned % rows (expected 34), including % hidden rows',
      visible_rows, hidden_rows;
  END IF;
END
$public_access$;
RESET ROLE;
