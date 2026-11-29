create or replace function facodi.list_my_editorial_sequences_v1(p_user_id uuid, p_limit integer default 4)
returns table(total bigint, items jsonb)
language sql stable security invoker
set search_path = facodi, pg_temp
as $function$
  with latest as materialized (
    select ep.playlist_id, max(ep.updated_at) as updated_at
    from facodi.editorial_playlist_progress ep
    where ep.user_id = (select auth.uid()) and ep.user_id = p_user_id
    group by ep.playlist_id
  ), recent as (
    select playlist_id, updated_at from latest
    order by updated_at desc, playlist_id
    limit least(100, greatest(0, coalesce(p_limit, 4)))
  ), summaries as (
    select pl.id, pl.slug, pl.title, recent.updated_at,
      count(r.child_object_id) as total_items,
      count(ep.video_id) as started_items,
      count(ep.completed_at) as completed_items
    from recent
    join facodi.learning_objects pl on pl.id = recent.playlist_id
    join facodi.learning_object_relations r on r.parent_object_id = pl.id
    join facodi.learning_objects v on v.id = r.child_object_id
    left join facodi.editorial_playlist_progress ep
      on ep.playlist_id = pl.id and ep.video_id = v.id
      and ep.user_id = (select auth.uid()) and ep.user_id = p_user_id
    where pl.object_type = 'playlist' and pl.published and pl.status = 'active'
      and pl.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
      and r.relation_type = 'contains'
      and r.metadata->>'review_status' = 'approved'
      and r.metadata->>'review_scope' = 'title_and_channel_only'
      and v.object_type = 'video' and v.published and v.status = 'active'
    group by pl.id, recent.updated_at
  )
  select (select count(*) from latest),
    coalesce(jsonb_agg(jsonb_build_object(
      'slug', slug, 'title', title, 'total', total_items,
      'started', started_items, 'completed', completed_items,
      'updatedAt', updated_at
    ) order by updated_at desc, id), '[]'::jsonb)
  from summaries;
$function$;
revoke all on function facodi.list_my_editorial_sequences_v1(uuid,integer) from public, anon;
grant execute on function facodi.list_my_editorial_sequences_v1(uuid,integer) to authenticated;
