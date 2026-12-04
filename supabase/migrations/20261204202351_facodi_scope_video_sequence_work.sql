set local lock_timeout = '2s';

do $guard$
begin
  if md5(pg_get_functiondef('facodi.list_public_sequences_for_video_v1(uuid)'::regprocedure))
    <> '4146db8bc47633d44f4b574d259f4320' then
    raise exception 'Unexpected public video sequence function definition';
  end if;
end;
$guard$;

-- Resolve the video's eligible playlists before calculating lesson ranks.
-- The lateral query retains the same lesson order and caller visibility rules.
create or replace function facodi.list_public_sequences_for_video_v1(p_video_id uuid)
returns table (
  playlist_id uuid,
  playlist_slug text,
  playlist_title text,
  lesson_position integer,
  item_count integer
)
language sql
stable
security invoker
set search_path = facodi, pg_temp
as $function$
with playlists as materialized (
  select pl.id, pl.slug, pl.title
  from facodi.learning_object_relations r
  join facodi.learning_objects pl on pl.id = r.parent_object_id
  where r.child_object_id = p_video_id and r.relation_type = 'contains'
    and r.metadata->>'review_status' = 'approved'
    and r.metadata->>'review_scope' = 'title_and_channel_only'
    and pl.object_type = 'playlist' and pl.published and pl.status = 'active'
    and pl.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
)
select pl.id as playlist_id, pl.slug as playlist_slug, pl.title as playlist_title,
       lesson.lesson_position, lesson.item_count
from playlists pl
cross join lateral (
  select list.lesson_position, list.item_count
  from (
    select r.child_object_id,
      row_number() over (order by r.position, y.youtube_video_id)::integer as lesson_position,
      count(*) over ()::integer as item_count
    from facodi.learning_object_relations r
    join facodi.learning_objects v on v.id = r.child_object_id
    join facodi.youtube_videos y on y.learning_object_id = v.id
    where r.parent_object_id = pl.id and r.relation_type = 'contains'
      and r.metadata->>'review_status' = 'approved'
      and r.metadata->>'review_scope' = 'title_and_channel_only'
      and v.object_type = 'video' and v.published and v.status = 'active'
      and y.status = 'published'
  ) list
  where list.child_object_id = p_video_id
) lesson
order by pl.title, pl.id
limit 20;
$function$;
