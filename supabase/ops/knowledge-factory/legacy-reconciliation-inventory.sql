-- Read-only operational inventory. Never use public schema in frontend.
-- Existing relations are not proof of public visibility or pedagogical approval.
with inventory as (
 select uv.id, v.youtube_id,
 exists(select 1 from facodi.youtube_videos y where y.youtube_video_id=v.youtube_id) as identity_matched,
 exists(select 1 from facodi.youtube_videos y join facodi.learning_objects o on o.id=y.learning_object_id where y.youtube_video_id=v.youtube_id and y.status='published' and o.published and o.status='active') as public_match,
 exists(select 1 from facodi.youtube_videos y join facodi.curricular_units u on u.id=uv.curricular_unit_id join facodi.learning_object_relations r on r.parent_object_id=u.learning_object_id and r.child_object_id=y.learning_object_id and r.relation_type='contains' where y.youtube_video_id=v.youtube_id) as canonical_present
 from facodi.unit_videos uv left join public.videos v on v.id=uv.video_id
)
select count(*) total, count(*) filter(where identity_matched) identity_matched,
 count(*) filter(where canonical_present) canonical_present,
 count(*) filter(where public_match) public_match,
 count(distinct youtube_id) filter(where not identity_matched) missing_distinct_identities,
 count(*) filter(where identity_matched and not canonical_present) missing_relations_with_identity
from inventory;
