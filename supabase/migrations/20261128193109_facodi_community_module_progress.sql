-- Reuse private, owner-scoped module progress for public community pathways.
create policy facodi_community_module_progress_insert on facodi.study_module_progress for insert to authenticated with check (user_id = (select auth.uid()) and exists (
  select 1 from facodi.learning_objects m
  join facodi.learning_object_relations r on r.child_object_id=m.id and r.relation_type='contains'
  join facodi.learning_objects p on p.id=r.parent_object_id
  where m.id=study_module_progress.module_id and m.object_type='module' and m.published and m.status='active'
    and p.object_type='collection' and p.published and p.status in ('active','published')
    and p.metadata @> '{"presentation":{"kind":"community_course","layout":"lesson_reader"}}'::jsonb
));
create policy facodi_community_module_progress_update on facodi.study_module_progress for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists (
  select 1 from facodi.learning_objects m
  join facodi.learning_object_relations r on r.child_object_id=m.id and r.relation_type='contains'
  join facodi.learning_objects p on p.id=r.parent_object_id
  where m.id=study_module_progress.module_id and m.object_type='module' and m.published and m.status='active'
    and p.object_type='collection' and p.published and p.status in ('active','published')
    and p.metadata @> '{"presentation":{"kind":"community_course","layout":"lesson_reader"}}'::jsonb
));
