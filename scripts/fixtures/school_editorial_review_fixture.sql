-- Disposable CI fixture layered over lab/curricular progress fixtures. NEVER deploy.
-- Models relevant production columns, grants, existing editor RLS and Ifes review branch.
-- It is deliberately not a full Supabase schema or real auth integration.
alter table facodi.courses add column school text, add column code text, add column metadata jsonb not null default '{}';
alter table facodi.curricular_units add column metadata jsonb not null default '{}';
alter table facodi.learning_objects add column title text not null default 'Fixture', add column description text,
 add column language text, add column objectives jsonb not null default '[]';
create function facodi.is_facodi_editor() returns boolean language sql stable set search_path=pg_temp
as $$ select coalesce((auth.jwt()->'app_metadata'->>'role')=any(array['editor','admin']),false) $$;
grant execute on function facodi.is_facodi_editor() to authenticated,anon;
create policy editor_manage_courses on facodi.courses for all to authenticated
 using ((select facodi.is_facodi_editor())) with check ((select facodi.is_facodi_editor()));
create policy editor_manage_curricular_units on facodi.curricular_units for all to authenticated
 using ((select facodi.is_facodi_editor())) with check ((select facodi.is_facodi_editor()));
create policy editor_manage_learning_objects on facodi.learning_objects for all to authenticated
 using ((select facodi.is_facodi_editor())) with check ((select facodi.is_facodi_editor()));
create policy editor_manage_learning_object_relations on facodi.learning_object_relations for all to authenticated
 using ((select facodi.is_facodi_editor())) with check ((select facodi.is_facodi_editor()));
grant update on facodi.learning_objects to authenticated;

create table facodi.course_editorial_review_decisions(
 id uuid primary key default gen_random_uuid(),
 course_id uuid not null references facodi.courses(id) on delete cascade,
 issue_key text not null,
 target_object_id uuid not null references facodi.learning_objects(id) on delete cascade,
 issue_kind text not null check(issue_kind in ('study_module','editorial_playlist','external_reading','curriculum_discrepancy','creator_video','study_guide')),
 decision text not null check(decision in ('editorial_verified','revision_required','not_suitable')),
 review_note text not null check(length(btrim(review_note)) between 8 and 2000),
 reviewed_by uuid not null references auth.users(id) on delete restrict,
 reviewed_at timestamptz not null default now(),
 metadata jsonb not null default '{}',
 constraint course_editorial_review_decisions_issue_key_check check(length(issue_key) between 10 and 200 and issue_key like 'ifes-admin26:%')
);
alter table facodi.course_editorial_review_decisions enable row level security;
grant select,insert on facodi.course_editorial_review_decisions to authenticated;
create policy facodi_editor_read_course_reviews on facodi.course_editorial_review_decisions for select to authenticated
 using ((select facodi.is_facodi_editor()));
-- Relevant existing Ifes module branch, not a reconstruction of other Ifes issue types.
create policy facodi_editor_insert_course_reviews on facodi.course_editorial_review_decisions for insert to authenticated
 with check(reviewed_by=(select auth.uid()) and (select facodi.is_facodi_editor())
 and course_id=md5('facodi:ifes:cariacica:administracao:2026:course:record')::uuid
 and exists(select 1 from facodi.learning_objects target where target.id=target_object_id
 and issue_kind='study_module' and target.object_type='module'
 and issue_key='ifes-admin26:module:'||target.slug
 and target.metadata->>'batch'='facodi_ifes_adm26_public_practical_learning_20261115'));

insert into auth.users(id,email,aud,role) values
 (md5('editor-a')::uuid,'editor-a@example.invalid','authenticated','authenticated'),
 (md5('editor-b')::uuid,'editor-b@example.invalid','authenticated','authenticated'),
 (md5('reader-a')::uuid,'reader-a@example.invalid','authenticated','authenticated');
insert into facodi.courses(id,slug,published,status,school,code,metadata) values
 (md5('school-pt')::uuid,'ensino-secundario-portugal',false,'draft','FACODI Escola','FACODI-ESCOLA-PT','{"batch":"facodi_escola_pt_br_v1","country":"PT"}'),
 (md5('school-br')::uuid,'ensino-medio-brasil',false,'draft','FACODI Escola','FACODI-ESCOLA-BR','{"batch":"facodi_escola_pt_br_v1","country":"BR"}');
insert into facodi.learning_objects(id,slug,object_type,published,status,metadata,title,language,objectives)
 select md5(k)::uuid,k,'curricular_unit',false,'draft','{"batch":"facodi_escola_pt_br_v1"}'::jsonb,k,'pt','[]'::jsonb
 from unnest(array['school-pt-parent-10','school-pt-parent-11','school-br-parent-1']) k;
insert into facodi.curricular_units(id,course_id,learning_object_id,slug,year,published,status,metadata) values
 (md5('school-pt-unit-10')::uuid,md5('school-pt')::uuid,md5('school-pt-parent-10')::uuid,'school-pt-unit-10',10,false,'draft','{"batch":"facodi_escola_pt_br_v1"}'),
 (md5('school-pt-unit-11')::uuid,md5('school-pt')::uuid,md5('school-pt-parent-11')::uuid,'school-pt-unit-11',11,false,'draft','{"batch":"facodi_escola_pt_br_v1"}'),
 (md5('school-br-unit-1')::uuid,md5('school-br')::uuid,md5('school-br-parent-1')::uuid,'school-br-unit-1',1,false,'draft','{"batch":"facodi_escola_pt_br_v1"}');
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
