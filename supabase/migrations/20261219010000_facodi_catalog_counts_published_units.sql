create or replace function facodi.get_public_catalog_counts_v1()
returns table(courses bigint, units bigint, resources bigint, videos bigint)
language sql stable security invoker
set search_path = facodi, pg_temp
as $function$
  select
    (select count(*) from facodi.courses c where c.published and c.status = 'active'),
    (select count(*) from facodi.curricular_units u join facodi.courses c on c.id = u.course_id
      where u.published and u.status = 'active' and c.published and c.status = 'active'),
    count(*), count(*) filter (where lo.object_type = 'video')
  from facodi.learning_objects lo
  where lo.published and lo.status in ('active', 'published');
$function$;
revoke all on function facodi.get_public_catalog_counts_v1() from public;
grant execute on function facodi.get_public_catalog_counts_v1() to anon, authenticated;
