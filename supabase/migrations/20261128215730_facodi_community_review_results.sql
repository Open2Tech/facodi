create table facodi.community_review_results (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references facodi.learning_objects(id) on delete cascade,
  question_count integer not null check (question_count between 1 and 600),
  correct_count integer not null check (correct_count >= 0 and correct_count <= question_count),
  missed_module_ids uuid[] not null default '{}'::uuid[],
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id),
  check (cardinality(missed_module_ids) = question_count - correct_count and array_position(missed_module_ids, null) is null)
);
alter table facodi.community_review_results enable row level security;
revoke all on facodi.community_review_results from public, anon, authenticated;
grant select, insert, update, delete on facodi.community_review_results to authenticated;
create policy community_review_read_own on facodi.community_review_results for select to authenticated using (user_id = (select auth.uid()));
create policy community_review_delete_own on facodi.community_review_results for delete to authenticated using (user_id = (select auth.uid()));
create policy community_review_insert_own on facodi.community_review_results for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from facodi.learning_objects p where p.id=course_id and p.object_type='collection' and p.published and p.status='active' and p.metadata @> '{"presentation":{"kind":"community_course","layout":"lesson_reader"}}'::jsonb));
create policy community_review_update_own on facodi.community_review_results for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists (select 1 from facodi.learning_objects p where p.id=course_id and p.object_type='collection' and p.published and p.status='active' and p.metadata @> '{"presentation":{"kind":"community_course","layout":"lesson_reader"}}'::jsonb));
create index community_review_results_course_id_idx on facodi.community_review_results(course_id);
comment on table facodi.community_review_results is 'Private latest formative review per learner and community course edition; independent of completion and certification.';
