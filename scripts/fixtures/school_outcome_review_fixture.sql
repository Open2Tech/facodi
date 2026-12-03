-- Synthetic school fixture; no production data or identity. Run after
-- lab_challenge_progress_fixture.sql and curricular_module_progress_fixture.sql.
ALTER TABLE facodi.courses ADD COLUMN code text;
ALTER TABLE facodi.curricular_units ADD COLUMN code text;
ALTER TABLE facodi.learning_objects ADD COLUMN source_url text;
ALTER TABLE facodi.learning_object_relations ADD COLUMN id uuid DEFAULT gen_random_uuid() PRIMARY KEY;
ALTER TABLE facodi.learning_object_relations ADD COLUMN created_by_mechanism text;
CREATE TABLE facodi.learning_outcomes (
 id uuid PRIMARY KEY, learning_object_id uuid NOT NULL REFERENCES facodi.learning_objects(id),
 metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE facodi.learning_outcomes ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON facodi.learning_outcomes TO authenticated,anon;
CREATE POLICY public_editorial_outcome ON facodi.learning_outcomes FOR SELECT TO authenticated,anon
 USING (metadata->>'source'='facodi.curricular_units.metadata.study_topics'
 AND metadata->>'official_learning_outcome'='false'
 AND EXISTS(SELECT 1 FROM facodi.learning_objects lo WHERE lo.id=learning_outcomes.learning_object_id AND lo.published AND lo.status IN ('active','published')));

INSERT INTO facodi.courses(id,slug,code,published,status)
VALUES(md5('outcome-fixture-course')::uuid,'ensino-medio-brasil','FACODI-ESCOLA-BR',true,'active');
INSERT INTO facodi.learning_objects(id,slug,object_type,published,status,source_url) VALUES
 (md5('outcome-fixture-unit')::uuid,'fixture-math','curricular_unit',true,'active',NULL),
 (md5('outcome-fixture-reference')::uuid,'fixture-reference','external_resource',true,'active','https://example.invalid/practice');
INSERT INTO facodi.curricular_units(id,course_id,learning_object_id,slug,code,year,published,status)
VALUES(md5('outcome-fixture-cu')::uuid,md5('outcome-fixture-course')::uuid,md5('outcome-fixture-unit')::uuid,'fixture-math','ESCOLA-1-matematica',1,true,'active');
INSERT INTO facodi.learning_object_relations(id,parent_object_id,child_object_id,relation_type,metadata,created_by_mechanism)
VALUES(md5('outcome-fixture-relation')::uuid,md5('outcome-fixture-unit')::uuid,md5('outcome-fixture-reference')::uuid,'contains','{"review_status":"approved","review_scope":"external_landing_page"}','verified_external_reading_curation');
INSERT INTO facodi.learning_outcomes(id,learning_object_id,metadata)
VALUES(md5('outcome-fixture-objective')::uuid,md5('outcome-fixture-unit')::uuid,jsonb_build_object(
 'source','facodi.curricular_units.metadata.study_topics','topic','Vetores e representação geométrica',
 'official_learning_outcome',false,'assessment_is_optional',true,
 'assessment_reference_title','Synthetic practice','assessment_reference_url','https://example.invalid/practice',
 'assessment_resource_relation_id',md5('outcome-fixture-relation')::uuid::text,
 'assessment_resource_object_id',md5('outcome-fixture-reference')::uuid::text,
 'assessment_activity_guidance_original','Synthetic guidance',
 'facodi_formative_review_v1',jsonb_build_object('scope','original_editorial_self_review',
 'teacher_validated',false,'official_item_solution',false,'automated_grade',false,
 'criteria',jsonb_build_array('First criterion','Second criterion','Third criterion'),'worked_check','Synthetic check')));
