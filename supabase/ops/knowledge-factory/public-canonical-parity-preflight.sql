-- Read-only preflight before retiring legacy curricular video reads.
-- Run as database operator. No changes to public permissions, progress or content.
begin;
set local role anon;
with legacy as (
 select uv.id,u.learning_object_id parent_id,pv.youtube_id,pv.title legacy_title,pv.language legacy_language,
 y.id identity,y.learning_object_id child_id,y.status canonical_status,y.title canonical_title,y.language canonical_language,y.canonical_url
 from facodi.unit_videos uv join public.videos pv on pv.id=uv.video_id
 join facodi.curricular_units u on u.id=uv.curricular_unit_id
 left join facodi.youtube_videos y on y.youtube_video_id=pv.youtube_id
), parity as (
 select l.*,exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id and o.published and o.status='active'
 where r.parent_object_id=l.parent_id and r.child_object_id=l.child_id and r.relation_type='contains' and l.canonical_status='published') direct_visible
 from legacy l
)
select count(*) legacy_public,count(*) filter(where identity is not null) matched_identity,count(*) filter(where direct_visible) matched_published_direct,
 count(*) filter(where not direct_visible) missing_direct,
 count(*) filter(where legacy_title is distinct from canonical_title) title_diff,
 count(*) filter(where legacy_language is distinct from canonical_language) language_diff,
 count(*) filter(where canonical_url is distinct from 'https://www.youtube.com/watch?v='||youtube_id) url_diff
from parity;
reset role;
-- Owner-only progress referential parity. Boolean result only, not counts or identities.
-- This is not a migration or a test of application-level progress semantics.
select not exists (
 select 1 from facodi.video_progress p
 left join facodi.unit_videos uv on uv.id=p.unit_video_id
 left join public.videos pv on pv.id=uv.video_id
 left join facodi.curricular_units u on u.id=uv.curricular_unit_id
 left join facodi.youtube_videos y on y.youtube_video_id=pv.youtube_id
 where uv.id is null or y.id is null or not exists (
 select 1 from facodi.learning_object_relations r where r.parent_object_id=u.learning_object_id and r.child_object_id=y.learning_object_id and r.relation_type='contains')
) as all_existing_legacy_progress_has_direct_canonical_mapping;
rollback;
