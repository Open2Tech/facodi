-- TEST ONLY: isolated PostgreSQL fixture. Never run on shared Supabase.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create schema facodi;
create function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(auth.jwt()->>'sub','')::uuid
$$;
create function facodi.is_facodi_editor() returns boolean language sql stable as $$
 select coalesce(auth.jwt()->'app_metadata'->>'role' in ('editor','admin'),false)
$$;
create table facodi.learning_objects (
 id uuid primary key, created_by uuid, object_type text not null, source_type text not null,
 source_id text, source_url text, status text not null, published boolean not null,
 metadata jsonb not null default '{}', updated_at timestamptz not null default '2026-01-01T00:00:00Z'
);
create table facodi.youtube_videos (
 id uuid primary key, learning_object_id uuid not null references facodi.learning_objects(id),
 youtube_video_id text not null unique, canonical_url text not null, channel_title text,
 status text not null, metadata jsonb not null default '{}',
 updated_at timestamptz not null default '2026-01-01T00:00:00Z'
);
create table facodi.external_sources (
 id uuid primary key, learning_object_id uuid not null references facodi.learning_objects(id),
 metadata jsonb not null default '{}', updated_at timestamptz not null default '2026-01-01T00:00:00Z'
);
grant usage on schema auth,facodi to anon,authenticated,service_role;
grant select on facodi.learning_objects,facodi.youtube_videos to anon,authenticated;
grant select,update on facodi.learning_objects,facodi.youtube_videos,facodi.external_sources to authenticated;
alter table facodi.learning_objects enable row level security;
alter table facodi.youtube_videos enable row level security;
alter table facodi.external_sources enable row level security;
create policy editor_objects on facodi.learning_objects for all to authenticated
 using (facodi.is_facodi_editor()) with check (facodi.is_facodi_editor());
create policy editor_videos on facodi.youtube_videos for all to authenticated
 using (facodi.is_facodi_editor()) with check (facodi.is_facodi_editor());
create policy editor_sources on facodi.external_sources for all to authenticated
 using (facodi.is_facodi_editor()) with check (facodi.is_facodi_editor());
create policy public_objects on facodi.learning_objects for select to anon,authenticated
 using (published and status in ('active','published'));
create policy public_videos on facodi.youtube_videos for select to anon,authenticated
 using (status in ('processed','published'));
create function facodi.fixture_touch() returns trigger language plpgsql as $$
begin new.updated_at:=clock_timestamp(); return new; end $$;
create trigger touch before update on facodi.learning_objects for each row execute function facodi.fixture_touch();
create trigger touch before update on facodi.youtube_videos for each row execute function facodi.fixture_touch();
create trigger touch before update on facodi.external_sources for each row execute function facodi.fixture_touch();

insert into facodi.learning_objects(id,created_by,object_type,source_type,source_id,source_url,status,published,metadata)
values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
 'video','tube','TEST_ONLY01','https://www.youtube.com/watch?v=TEST_ONLY01','draft',false,
 '{"culture":{"batch":"culture-pilot-v1","version":1}}');
insert into facodi.youtube_videos(id,learning_object_id,youtube_video_id,canonical_url,channel_title,status,metadata)
values ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
 'TEST_ONLY01','https://www.youtube.com/watch?v=TEST_ONLY01','Synthetic channel','pending',
 '{"metadata_verified_from_youtube_oembed":true,"source_evidence":{"method":"youtube_oembed","status":200,"title":"Synthetic title","author":"Synthetic channel"}}');
insert into facodi.external_sources(id,learning_object_id,metadata)
values ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
 '{"culture_batch":"culture-pilot-v1","origin":"tube-o2","youtube_id":"TEST_ONLY01","provider_observation":{"method":"youtube_oembed","outcome":"metadata_found","http_status":200,"observed_title":"Synthetic title","observed_author":"Synthetic channel"},"rights_observation":{"scope":"publisher_project_license","license":"TEST ONLY","attribution":"Synthetic producer","source_url":"https://example.invalid/license"}}');
-- Force a failure after the receipt UPDATE and the video UPDATE.
create function facodi.fixture_fail_release() returns trigger language plpgsql as $$
begin
 if new.published and current_setting('fixture.fail_release',true)='yes' then
  raise exception 'fixture_forced_failure';
 end if;
 return new;
end $$;
create trigger fail_release before update on facodi.learning_objects
 for each row execute function facodi.fixture_fail_release();
