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

-- Distinguish missing direct associations from existing approved sequence access.
-- This diagnostic does not create a redundant direct relation or infer legacy approval.
with gaps as (
 select uv.id,u.learning_object_id unit_object_id,y.learning_object_id video_object_id,u.id unit_id,u.code
 from facodi.unit_videos uv join public.videos pv on pv.id=uv.video_id
 join facodi.youtube_videos y on y.youtube_video_id=pv.youtube_id and y.status='published'
 join facodi.curricular_units u on u.id=uv.curricular_unit_id
 where not exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=u.learning_object_id and r.child_object_id=y.learning_object_id and r.relation_type='contains')
), via_sequence as (
 select distinct g.id from gaps g
 cross join lateral facodi.list_public_editorial_sequences_v2(g.unit_id,g.code) seq
 join facodi.learning_object_relations m on m.parent_object_id=seq.playlist_id and m.child_object_id=g.video_object_id and m.relation_type='contains'
 join facodi.learning_objects v on v.id=m.child_object_id and v.object_type='video' and v.published and v.status='active'
 where m.metadata->>'review_status'='approved' and m.metadata->>'review_scope'='title_and_channel_only'
)
select count(*) matched_without_direct_relation,count(*) filter(where s.id is not null) accessible_via_approved_sequence,count(*) filter(where s.id is null) remaining_without_sequence from gaps g left join via_sequence s on s.id=g.id;
