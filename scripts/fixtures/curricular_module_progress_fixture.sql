-- Disposable fixture after lab_challenge_progress_fixture.sql. Never deploy.
create function auth.jwt() returns jsonb language sql stable set search_path=''
as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
revoke all on function auth.jwt() from public;
grant execute on function auth.jwt() to authenticated,anon;
create table facodi.courses(id uuid primary key,slug text not null unique,published boolean not null,status text not null);
create table facodi.learning_objects(id uuid primary key,slug text not null,object_type text not null,published boolean not null,status text not null,metadata jsonb not null default '{}');
create table facodi.curricular_units(id uuid primary key,course_id uuid references facodi.courses,learning_object_id uuid references facodi.learning_objects,slug text,year integer,published boolean not null,status text not null);
create table facodi.learning_object_relations(parent_object_id uuid references facodi.learning_objects,child_object_id uuid references facodi.learning_objects,relation_type text not null,metadata jsonb not null default '{}');
create table facodi.study_module_progress(user_id uuid references auth.users,module_id uuid references facodi.learning_objects,status text not null check(status in ('completed','in_progress')),completed_at timestamptz,completion_source text not null default 'self_reported' check(completion_source='self_reported'),updated_at timestamptz not null default now(),primary key(user_id,module_id),check((status='completed')=(completed_at is not null)));
alter table facodi.courses enable row level security;
alter table facodi.curricular_units enable row level security;
alter table facodi.learning_objects enable row level security;
alter table facodi.learning_object_relations enable row level security;
alter table facodi.study_module_progress enable row level security;
grant select on facodi.courses,facodi.curricular_units,facodi.learning_objects,facodi.learning_object_relations to authenticated,anon;
grant select,insert,update,delete on facodi.study_module_progress to authenticated;
create policy public_course on facodi.courses for select to authenticated,anon using(published and status='active');
create policy public_unit on facodi.curricular_units for select to authenticated,anon using(published and status='active' and exists(select 1 from facodi.courses c where c.id=course_id));
create policy public_object on facodi.learning_objects for select to authenticated,anon using(published and status='active');
create policy public_relation on facodi.learning_object_relations for select to authenticated,anon using(not(metadata @> '{"fixture_hidden":true}') and exists(select 1 from facodi.learning_objects p where p.id=parent_object_id) and exists(select 1 from facodi.learning_objects c where c.id=child_object_id));
create policy legacy_select on facodi.study_module_progress for select to authenticated using(user_id=(select auth.uid()));
create policy legacy_delete on facodi.study_module_progress for delete to authenticated using(user_id=(select auth.uid()));
-- Model the existing legacy write policy; the candidate must not remove it.
create policy legacy_insert on facodi.study_module_progress for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from facodi.learning_objects m where m.id=module_id and m.object_type='module' and m.published and m.status='active' and m.metadata->>'batch'='facodi_ifes_adm26_public_practical_learning_20261115'));
create policy legacy_update on facodi.study_module_progress for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()) and exists(select 1 from facodi.learning_objects m where m.id=module_id and m.object_type='module' and m.published and m.status='active' and m.metadata->>'batch'='facodi_ifes_adm26_public_practical_learning_20261115'));
insert into facodi.courses values (md5('course-a')::uuid,'course-a',true,'active'),(md5('course-b')::uuid,'course-b',true,'active'),(md5('facodi:ifes:cariacica:administracao:2026:course:record')::uuid,'ifes',true,'active');
insert into facodi.learning_objects(id,slug,object_type,published,status,metadata) values
 (md5('parent-a')::uuid,'parent-a','curricular_unit',true,'active','{}'),
 (md5('parent-b')::uuid,'parent-b','curricular_unit',true,'active','{}'),
 (md5('parent-ifes')::uuid,'parent-ifes','curricular_unit',true,'active','{}'),
 (md5('eligible')::uuid,'eligible','module',true,'active','{}'),
 (md5('unmarked')::uuid,'unmarked','module',true,'active','{}'),
 (md5('hidden')::uuid,'hidden','module',true,'active','{}'),
 (md5('draft')::uuid,'draft','module',false,'draft','{}'),
 (md5('legacy')::uuid,'legacy','module',true,'active',jsonb_build_object('batch','facodi_ifes_adm26_public_practical_learning_20261115','associated_unit_id',md5('unit-ifes')::uuid::text));
insert into facodi.curricular_units values
 (md5('unit-a')::uuid,md5('course-a')::uuid,md5('parent-a')::uuid,'unit-a',null,true,'active'),
 (md5('unit-b')::uuid,md5('course-b')::uuid,md5('parent-b')::uuid,'unit-b',2,true,'active'),
 (md5('unit-ifes')::uuid,md5('facodi:ifes:cariacica:administracao:2026:course:record')::uuid,md5('parent-ifes')::uuid,'unit-ifes',1,true,'active');
insert into facodi.learning_object_relations values
 (md5('parent-a')::uuid,md5('eligible')::uuid,'contains','{"study_progress":true}'),
 (md5('parent-a')::uuid,md5('unmarked')::uuid,'contains','{"study_progress":"true"}'),
 (md5('parent-a')::uuid,md5('hidden')::uuid,'contains','{"study_progress":true,"fixture_hidden":true}'),
 (md5('parent-a')::uuid,md5('draft')::uuid,'contains','{"study_progress":true}'),
 (md5('parent-b')::uuid,md5('eligible')::uuid,'contains','{}'),
 (md5('parent-ifes')::uuid,md5('legacy')::uuid,'contains','{}');
