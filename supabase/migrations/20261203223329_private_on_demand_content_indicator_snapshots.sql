set local lock_timeout='3s';
set local statement_timeout='25s';
create materialized view private.facodi_course_coverage_snapshot_v1 as
select course_id,course_code,count(*)::integer as units,
count(*) filter (where coverage_status='video_and_reading')::integer as units_video_and_reading,
count(*) filter (where coverage_status='video_only')::integer as units_video_only,
count(*) filter (where coverage_status='reading_only')::integer as units_reading_only,
count(*) filter (where coverage_status='no_approved_resources')::integer as units_without_approved_resources,
sum(video_count)::bigint as video_associations,sum(reading_count)::bigint as reading_associations,
sum(collection_count)::bigint as collection_associations,
transaction_timestamp() as refreshed_at
from facodi.course_unit_content_coverage group by course_id,course_code;
create unique index facodi_course_coverage_snapshot_v1_course_idx on private.facodi_course_coverage_snapshot_v1(course_id);
revoke all on private.facodi_course_coverage_snapshot_v1 from public,anon,authenticated,service_role;
comment on materialized view private.facodi_course_coverage_snapshot_v1 is 'Administrative snapshot of existing approved direct-resource coverage semantics. Not a publication authority. Refresh explicitly after batches; no cron. Not exposed to clients.';
create materialized view private.content_operations_snapshot_v1 as
select 1 as id,
(select count(*) from facodi.courses where published and status='active') as published_courses,
(select count(*) from facodi.curricular_units where published and status='active') as published_units,
(select count(*) from facodi.learning_objects where published and status in ('active','published')) as published_objects,
(select count(*) from facodi.learning_object_relations) as object_relations,
(select count(*) from public.videos) as open2_videos,
(select count(*) from public.playlists where is_public) as open2_public_playlists,
transaction_timestamp() as refreshed_at;
create unique index content_operations_snapshot_v1_id_idx on private.content_operations_snapshot_v1(id);
revoke all on private.content_operations_snapshot_v1 from public,anon,authenticated,service_role;
comment on materialized view private.content_operations_snapshot_v1 is 'Administrative inventory snapshot; counts are not user-facing access checks. Refresh explicitly after content batches; no cron.';
