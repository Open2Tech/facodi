-- Synthetic case-study fixture. Disposable PostgreSQL / local Supabase Auth only.
ALTER TABLE facodi.learning_objects ADD COLUMN IF NOT EXISTS source_url text;

INSERT INTO facodi.learning_objects(id,slug,title,object_type,status,published,language,objectives,source_url,metadata)
VALUES (
 md5('source-first-case-source')::uuid,'facodi-escola-caso-ref-fixture','Synthetic institutional report','external_resource','draft',false,'pt','[]'::jsonb,'https://example.invalid/report',
 '{"curation_batch":"facodi_school_real_cases_20261219","citation":"Synthetic institution (2026)","license":null,"license_verified":false,"license_scope_note":"Reference only","publication_scope":"original_link_only"}'::jsonb
);
INSERT INTO facodi.learning_objects(id,slug,title,object_type,status,published,language,objectives,metadata)
VALUES (
 md5('source-first-case-module')::uuid,'facodi-escola-caso-atividade-fixture','Synthetic open case study','module','draft',false,'pt','["Synthetic objective"]'::jsonb,
 jsonb_build_object(
 'curation_batch','facodi_school_real_cases_20261219','module_kind','curated_existing_learning_objects','release_status','pending_editorial_review',
 'concept_note','Synthetic concept','activity_prompt','Synthetic task','suggested_deliverable','Synthetic deliverable',
 'self_review_criteria','Synthetic weighted criteria','worked_solution','Synthetic review','source_locator','Section 1',
 'assessment_rubric','[["Method",25,"Descriptor A"],["Data",25,"Descriptor B"],["Analysis",25,"Descriptor C"],["Sources",25,"Descriptor D"]]'::jsonb,
 'curriculum_review','{"note":"Proposed thematic link","official_curriculum_mapping":false,"grade_assignment_certified":false}'::jsonb,
 'source_first_assessment',jsonb_build_object('mode','original_source_analysis','resource_id',md5('source-first-case-source')::uuid))
);
INSERT INTO facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,metadata) VALUES
 (md5('school-pt-parent-10')::uuid,md5('source-first-case-module')::uuid,'contains','{"curation_batch":"facodi_school_real_cases_20261219","mapping_status":"suggested","official_curriculum_mapping":false}'),
 (md5('school-br-parent-1')::uuid,md5('source-first-case-module')::uuid,'contains','{"curation_batch":"facodi_school_real_cases_20261219","mapping_status":"suggested","official_curriculum_mapping":false}'),
 (md5('source-first-case-module')::uuid,md5('source-first-case-source')::uuid,'contains','{"curation_batch":"facodi_school_real_cases_20261219"}');
