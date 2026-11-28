do $reconcile$
declare n integer; links integer;
begin
with eligible as (
 select distinct o.id,o.source_id,o.source_url,o.title,o.description,o.language,pv.channel_name
 from facodi.learning_objects o join public.videos pv on pv.youtube_id=o.source_id
 join facodi.unit_videos uv on uv.video_id=pv.id
 join facodi.curricular_units u on u.id=uv.curricular_unit_id
 join facodi.courses c on c.id=u.course_id
 join facodi.learning_objects p on p.id=u.learning_object_id
 join facodi.learning_object_relations r on r.parent_object_id=u.learning_object_id and r.child_object_id=o.id and r.relation_type='contains'
 where o.object_type='video' and o.source_type='youtube' and o.published and o.status='active'
 and o.source_id in ('5577ZbBIjTY','j30FhufdR5c','JDiD-OBl-ow','b1EMX3wyqCY','po6hw4T9lEk','szWU3UznZa8','yJxxTf0IQC8')
 and o.source_url='https://www.youtube.com/watch?v='||pv.youtube_id
 and o.title=pv.title and o.metadata->>'channel_name'=pv.channel_name
 and o.metadata->>'youtube_video_id'=pv.youtube_id
 and o.metadata->>'review_status'='approved' and o.metadata->>'review_scope'='title_and_channel_only'
 and o.metadata->>'publication_type'='external_reference_link_only'
 and uv.metadata->>'review_status'='approved' and uv.metadata->>'review_scope'='title_and_channel_only'
 and uv.metadata->>'youtube_id'=pv.youtube_id and uv.metadata->>'publication_type'='external_reference_link_only'
 and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only'
 and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active'
 and not exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2)
 and (select count(*) from facodi.learning_objects x where x.object_type='video' and (x.source_id=o.source_id or x.source_url=o.source_url))=1
 and not exists(select 1 from facodi.youtube_videos y where y.youtube_video_id=o.source_id or y.learning_object_id=o.id)
), inserted as (
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,description,channel_title,language,metadata,status)
 select id,source_id,source_url,title,description,channel_name,language,jsonb_build_object('reconciliation_batch','kf_legacy_approved_20261128','source_scope','existing_public_object_and_approved_legacy_metadata','full_video_reviewed',false,'fresh_playback_verified',false,'clinical_accuracy_reviewed',false),'published'
 from eligible on conflict(youtube_video_id) do nothing returning id
)
select count(*) into n from inserted;
if n<>7 then raise exception 'Expected exactly seven identities, got %',n;end if;
select count(*) into links from facodi.unit_videos uv join public.videos pv on pv.id=uv.video_id join facodi.youtube_videos y on y.youtube_video_id=pv.youtube_id join facodi.curricular_units u on u.id=uv.curricular_unit_id join facodi.learning_object_relations r on r.parent_object_id=u.learning_object_id and r.child_object_id=y.learning_object_id and r.relation_type='contains' where y.metadata->>'reconciliation_batch'='kf_legacy_approved_20261128' and uv.metadata->>'review_status'='approved' and r.metadata->>'review_status'='approved';
if links<>17 then raise exception 'Expected 17 reconciled existing relations, got %',links;end if;
end $reconcile$;
