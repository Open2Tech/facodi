-- Disposable only; extends the existing cultural video fixture with native paths.
alter table facodi.learning_objects add column slug text not null default 'synthetic-video';
alter table facodi.learning_objects add column title text not null default 'Synthetic video';
alter table facodi.learning_objects add column description text;
alter table facodi.learning_objects add column objectives jsonb not null default '[]';
alter table facodi.learning_objects add column tags text[] not null default '{}';
alter table facodi.learning_objects add column language text not null default 'pt';
create table facodi.learning_object_relations(
 id uuid primary key,parent_object_id uuid not null references facodi.learning_objects(id),
 child_object_id uuid not null references facodi.learning_objects(id),
 relation_type text not null,position integer,created_by_mechanism text,metadata jsonb not null default '{}',
 created_by uuid,updated_at timestamptz not null default '2026-01-01T00:00:00Z'
);
alter table facodi.learning_object_relations enable row level security;
grant select on facodi.learning_object_relations to anon,authenticated;
grant insert,update,delete on facodi.learning_object_relations to authenticated;
create policy editor_relations on facodi.learning_object_relations for all to authenticated
 using (facodi.is_facodi_editor()) with check (facodi.is_facodi_editor());
create policy public_relations on facodi.learning_object_relations for select to anon,authenticated
 using (relation_type='contains' and metadata->>'review_status'='approved'
   and metadata->>'review_scope'='title_and_channel_only'
   and exists(select 1 from facodi.learning_objects p where p.id=parent_object_id and p.published and p.status='active')
   and exists(select 1 from facodi.learning_objects c where c.id=child_object_id and c.published and c.status='active'));
create trigger touch before update on facodi.learning_object_relations for each row execute function facodi.fixture_touch();
insert into facodi.learning_objects(id,created_by,object_type,source_type,slug,title,status,published,metadata)
values('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','playlist','manual',
 'cultura-percurso-synthetic','Synthetic path','draft',false,
 '{"batch":"culture-paths-pilot-v1","culture_path":{"version":1},"playlist_type":"facodi_owned_editorial_sequence","facodi_learning_design":{"suggested_activity":"Synthetic proposed activity."}}');
insert into facodi.learning_object_relations(id,parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
values('60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',
 '10000000-0000-4000-8000-000000000001','contains',1,'culture_editorial_draft_intake',
 '{"batch":"culture-paths-pilot-v1","review_status":"pending","review_scope":"proposed_pending_editorial_review","proposed_editorial_activity":"Synthetic proposed activity."}');
