-- Existing Ifes module, synthetic; preserves exact legacy policy predicate.
insert into facodi.courses(id,slug,title,status,published) values(md5('facodi:ifes:cariacica:administracao:2026:course:record')::uuid,'ifes','Synthetic Ifes','active',true),(md5('course-a')::uuid,'course-a','Unrelated course','active',true);
insert into facodi.learning_objects(id,slug,title,object_type,status,published,metadata) values(md5('legacy')::uuid,'legacy','Synthetic legacy module','module','active',true,'{"batch":"facodi_ifes_adm26_public_practical_learning_20261115"}');
insert into auth.users(id,email,aud,role) values
 (md5('editor-a')::uuid,'editor-a@example.invalid','authenticated','authenticated'),
 (md5('editor-b')::uuid,'editor-b@example.invalid','authenticated','authenticated'),
 (md5('reader-a')::uuid,'reader-a@example.invalid','authenticated','authenticated');
insert into facodi.courses(id,slug,published,status,school,code,metadata,title) values
 (md5('school-pt')::uuid,'ensino-secundario-portugal',false,'draft','FACODI Escola','FACODI-ESCOLA-PT','{"batch":"facodi_escola_pt_br_v1","country":"PT"}','Synthetic school course'),
 (md5('school-br')::uuid,'ensino-medio-brasil',false,'draft','FACODI Escola','FACODI-ESCOLA-BR','{"batch":"facodi_escola_pt_br_v1","country":"BR"}','Synthetic school course');
insert into facodi.learning_objects(id,slug,object_type,published,status,metadata,title,language,objectives)
 select md5(k)::uuid,k,'curricular_unit',false,'draft','{"batch":"facodi_escola_pt_br_v1"}'::jsonb,k,'pt','[]'::jsonb
 from unnest(array['school-pt-parent-10','school-pt-parent-11','school-br-parent-1']) k;
insert into facodi.curricular_units(id,course_id,learning_object_id,slug,year,published,status,metadata,title) values
 (md5('school-pt-unit-10')::uuid,md5('school-pt')::uuid,md5('school-pt-parent-10')::uuid,'school-pt-unit-10',10,false,'draft','{"batch":"facodi_escola_pt_br_v1"}','Synthetic unit'),
 (md5('school-pt-unit-11')::uuid,md5('school-pt')::uuid,md5('school-pt-parent-11')::uuid,'school-pt-unit-11',11,false,'draft','{"batch":"facodi_escola_pt_br_v1"}','Synthetic unit'),
 (md5('school-br-unit-1')::uuid,md5('school-br')::uuid,md5('school-br-parent-1')::uuid,'school-br-unit-1',1,false,'draft','{"batch":"facodi_escola_pt_br_v1"}','Synthetic unit');
insert into facodi.learning_objects(id,slug,object_type,published,status,metadata,title,language,objectives)
 select md5(k)::uuid,k,'module',false,'draft',
 '{"batch":"facodi_escola_pt_br_v1","concept_note":"Fixture theory","activity_prompt":"Fixture task","suggested_deliverable":"Fixture answer","self_review_criteria":"Fixture criteria","worked_solution":"Fixture solution","formative_quiz":{"version":1,"questions":[{"id":"q1","prompt":"2+2?","options":["3","4"],"correct":1,"explanation":"2+2=4"}]}}'::jsonb,k,'pt','["Fixture objective"]'::jsonb
 from unnest(array['school-pt-module','school-br-module','school-orphan','school-incomplete','school-wrong-edge','school-released']) k;
update facodi.learning_objects set metadata=metadata-'worked_solution' where slug='school-incomplete';
update facodi.learning_objects set published=true,status='active' where slug='school-released';
insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,metadata) values
 (md5('school-pt-parent-10')::uuid,md5('school-pt-module')::uuid,'contains','{"batch":"facodi_escola_pt_br_v1"}'),
 (md5('school-pt-parent-11')::uuid,md5('school-pt-module')::uuid,'contains','{"batch":"facodi_escola_pt_br_v1"}'),
 (md5('school-br-parent-1')::uuid,md5('school-br-module')::uuid,'contains','{"batch":"facodi_escola_pt_br_v1"}'),
 (md5('school-pt-parent-10')::uuid,md5('school-incomplete')::uuid,'contains','{"batch":"facodi_escola_pt_br_v1"}'),
 (md5('school-pt-parent-10')::uuid,md5('school-wrong-edge')::uuid,'contains','{}'),
 (md5('school-pt-parent-10')::uuid,md5('school-released')::uuid,'contains','{"batch":"facodi_escola_pt_br_v1"}');
