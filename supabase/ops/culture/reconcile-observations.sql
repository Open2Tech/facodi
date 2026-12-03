-- Copy actual recorded provider observations into the existing canonical AV evidence contract.
-- No title/channel/duration edits, status changes, rights claims, or approvals.
begin;
select pg_advisory_xact_lock(391726,77);
with eligible as (
  select y.id, o.source_id, s.metadata->'provider_observation' as observed
  from facodi.learning_objects o
  join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=o.source_id
  join facodi.external_sources s on s.learning_object_id=o.id and s.metadata->>'culture_batch'='culture-pilot-v1'
  where o.source_type='tube' and o.object_type='video' and o.metadata#>>'{culture,batch}'='culture-pilot-v1'
    and o.status='draft' and not o.published and y.status='pending'
    and o.source_id ~ '^[A-Za-z0-9_-]{11}$'
    and y.canonical_url='https://www.youtube.com/watch?v='||o.source_id
    and s.metadata#>>'{provider_observation,method}'='youtube_oembed'
    and s.metadata#>>'{provider_observation,outcome}'='metadata_found'
    and s.metadata#>>'{provider_observation,http_status}'='200'
    and nullif(btrim(s.metadata#>>'{provider_observation,observed_title}'),'') is not null
    and nullif(btrim(s.metadata#>>'{provider_observation,observed_author}'),'') is not null
    and y.channel_title=s.metadata#>>'{provider_observation,observed_author}'
    and not (y.metadata ? 'source_evidence' or y.metadata ? 'metadata_verified_from_youtube_oembed')
), unique_observations as (
  select id from eligible group by id having count(*)=1
)
update facodi.youtube_videos y
set metadata=y.metadata||jsonb_build_object(
  'metadata_verified_from_youtube_oembed',true,
  'source_evidence',jsonb_build_object(
    'method','youtube_oembed','status',200,
    'title',e.observed->>'observed_title','author',e.observed->>'observed_author',
    'checked_at',e.observed->>'checked_at','scope','provider_metadata_only',
    'origin','culture_pilot_private_provenance',
    'playback_verified',false,'editorial_approval',false))
from eligible e join unique_observations u on u.id=e.id
where y.id=e.id and y.status='pending'
  and not (y.metadata ? 'source_evidence' or y.metadata ? 'metadata_verified_from_youtube_oembed');
commit;
