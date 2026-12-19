-- FACODI Cultura: structured work credits.
-- People credited in a cultural work reuse facodi.project_profiles (one profile per person, linked to many works)
-- with relationship_kind 'cultural_credit'. Their public visibility rests on a documented public credit
-- (public_source_url is mandatory), never on a FACODI collaboration; a portrait still requires consent.
-- The publishing channel is recorded as the publisher, never as the work's attribution.

alter table facodi.project_profiles drop constraint project_profiles_relationship_kind_check;
alter table facodi.project_profiles add constraint project_profiles_relationship_kind_check check (relationship_kind = any (array[
  'founder','academic_reference','student_led_program','technology_collaboration','code_repository',
  'creative_influence','contribution_path','candidate_contributor','cultural_credit']));

alter table facodi.project_profiles drop constraint facodi_project_public_consent_guard;
alter table facodi.project_profiles add constraint facodi_project_public_consent_guard check (
  publication_state <> 'published' or (verification_state = 'verified_public' and public_source_url is not null
    and (entity_kind <> 'person' or consent_for_public_credit or relationship_kind = 'cultural_credit')));

alter table facodi.project_profiles add constraint facodi_cultural_credit_portrait_consent check (
  relationship_kind <> 'cultural_credit' or consent_for_public_credit or photo_url is null);

drop policy project_profiles_public_read on facodi.project_profiles;
create policy project_profiles_public_read on facodi.project_profiles for select to anon, authenticated using (
  publication_state = 'published' and verification_state = 'verified_public'
  and (entity_kind <> 'person' or consent_for_public_credit or relationship_kind = 'cultural_credit'));

create table facodi.learning_object_people (
  learning_object_id uuid not null references facodi.learning_objects(id) on delete cascade,
  profile_id uuid not null references facodi.project_profiles(id) on delete restrict,
  role text not null check (role in ('creator','director','screenwriter','producer','performer','crew',
    'advisor','institution','promoter','distributor','rights_holder')),
  credit_label text check (credit_label is null or char_length(credit_label) between 2 and 160),
  source_url text not null check (source_url ~ '^https://'),
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  primary key (learning_object_id, profile_id, role)
);
comment on table facodi.learning_object_people is
  'Documented credits of a cultural work: who created, made, advised, hosted or distributed it. The uploading channel is not a credit unless a source documents its role.';
create index learning_object_people_profile_idx on facodi.learning_object_people(profile_id);

alter table facodi.learning_object_people enable row level security;
create policy learning_object_people_public_read on facodi.learning_object_people for select to anon, authenticated using (
  exists (select 1 from facodi.learning_objects o where o.id = learning_object_people.learning_object_id
    and o.published and o.status in ('active','published'))
  and exists (select 1 from facodi.project_profiles pp where pp.id = learning_object_people.profile_id));
create policy learning_object_people_editor_manage on facodi.learning_object_people for all to authenticated
  using ((select facodi.is_facodi_editor())) with check ((select facodi.is_facodi_editor()));

revoke all on facodi.learning_object_people from anon, authenticated;
grant select on facodi.learning_object_people to anon, authenticated;
grant insert, update, delete on facodi.learning_object_people to authenticated;

-- Ingestion: the rights observation may name an attribution; the channel is only the publisher.
CREATE OR REPLACE FUNCTION facodi_culture_private.publish_owner_authorized_references_v1(p_youtube_ids text[], p_authorization_reference text, p_owner_reports_full_viewing boolean DEFAULT false)
 RETURNS TABLE(object_id uuid, title text)
 LANGUAGE sql
 SET search_path TO ''
AS $function$
with candidates as materialized (
select o.id, o.source_id,o.updated_at object_updated_at,y.id video_id,y.updated_at video_updated_at,s.id source_pk,s.updated_at source_updated_at,s.metadata source_meta,y.channel_title
from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id join facodi.external_sources s on s.learning_object_id=o.id and s.metadata->>'culture_batch'='culture-pilot-v1'
where o.object_type='video' and o.status='draft' and not o.published and o.metadata#>>'{culture,batch}'='culture-pilot-v1'
and o.source_id ~ '^[A-Za-z0-9_-]{11}$' and o.source_url='https://www.youtube.com/watch?v='||o.source_id and y.status='pending' and y.youtube_video_id=o.source_id and y.canonical_url=o.source_url
and s.metadata->>'youtube_id'=o.source_id and s.metadata#>>'{provider_observation,outcome}'='metadata_found' and s.metadata#>>'{provider_observation,http_status}'='200'
and s.metadata#>>'{provider_observation,observed_author}'=y.channel_title and s.metadata#>>'{source_documentation,publisher_url}' like 'https://%'
and not exists(select 1 from facodi.learning_objects d where d.id<>o.id and d.published and d.object_type='video' and (d.source_id=o.source_id or d.source_url=o.source_url))
and (select count(*) from facodi.youtube_videos x where x.learning_object_id=o.id)=1
and (select count(*) from facodi.external_sources x where x.learning_object_id=o.id and x.metadata->>'culture_batch'='culture-pilot-v1')=1
and not (s.metadata ? 'culture_release_receipt_v1') and not (s.metadata ? 'culture_owner_authorization_v1')
and cardinality(p_youtube_ids) between 1 and 200 and length(btrim(p_authorization_reference)) between 20 and 2000 and o.source_id = any(p_youtube_ids) and o.source_id <> 'RXsC-xV7RMk'
for update of o,y,s
), receipts as (
update facodi.external_sources s set metadata=s.metadata||jsonb_build_object('culture_owner_authorization_v1',jsonb_build_object('id',gen_random_uuid(),'decision','publish_original_reference','authorized_at',now(),'authorization_source',p_authorization_reference,'owner_reports_full_viewing',p_owner_reports_full_viewing,'owner_reports_embedding_available',true,'independent_review_attested',false,'redistribution_authorized',false,'object_id',c.id,'video_id',c.video_id,'youtube_id',c.source_id,'provider_observation',c.source_meta->'provider_observation','source_documentation',c.source_meta->'source_documentation','rights_observation',c.source_meta->'rights_observation')) from candidates c where s.id=c.source_pk returning s.learning_object_id
), audiovisual as (
update facodi.youtube_videos y set status='published' from candidates c join receipts r on r.learning_object_id=c.id where y.id=c.video_id returning y.learning_object_id
)
update facodi.learning_objects o set status='active',published=true,metadata=o.metadata||jsonb_build_object('publication_scope','original_youtube_reference','publication_basis','owner_authorized_original_embedding','culture_release_contract','owner_authorized_reference_v1','full_video_reviewed',false,'content_license_verified',false,'culture_credit',jsonb_strip_nulls(jsonb_build_object('license',c.source_meta#>>'{rights_observation,license}','attribution',c.source_meta#>>'{rights_observation,attribution}','publisher',c.channel_title,'source_url',coalesce(c.source_meta#>>'{rights_observation,source_url}',c.source_meta#>>'{source_documentation,publisher_url}'))),'embedding_attestation','owner_reported_available','redistribution_authorized',false,'review_scope','owner_authorized_original_reference') from candidates c join audiovisual a on a.learning_object_id=c.id where o.id=c.id returning o.id,o.title;
$function$;

-- Backfill: rows whose attribution was only the channel fallback keep the channel as publisher.
update facodi.learning_objects o
set metadata = jsonb_set(o.metadata, '{culture_credit}',
  (o.metadata->'culture_credit') - 'attribution' || jsonb_build_object('publisher', y.channel_title))
from facodi.youtube_videos y
where y.learning_object_id = o.id
  and o.metadata ? 'culture_credit'
  and o.metadata#>>'{culture_credit,attribution}' = y.channel_title
  and not exists (select 1 from facodi.external_sources s where s.learning_object_id = o.id
    and s.metadata#>>'{rights_observation,attribution}' is not null);

-- Documented rights attributions also keep the publishing channel visible as publisher.
update facodi.learning_objects o
set metadata = jsonb_set(o.metadata, '{culture_credit,publisher}', to_jsonb(y.channel_title))
from facodi.youtube_videos y
where y.learning_object_id = o.id and o.metadata ? 'culture_credit'
  and not (o.metadata->'culture_credit' ? 'publisher') and y.channel_title is not null;
