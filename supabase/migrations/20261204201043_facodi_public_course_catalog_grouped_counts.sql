-- Count published units in one pass so the catalogue does not run one count per course.
create function facodi.list_public_course_catalog_v1()
returns table (course facodi.courses, unit_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with unit_counts as (
    select u.course_id, count(*)::integer as unit_count
    from facodi.curricular_units u
    where u.published and u.status = 'active'
    group by u.course_id
  )
  select c, coalesce(uc.unit_count, 0)
  from facodi.courses c
  left join unit_counts uc on uc.course_id = c.id
  where c.published and c.status = 'active'
  order by c.title, c.id
  limit 500;
$$;

revoke all on function facodi.list_public_course_catalog_v1() from public;
grant execute on function facodi.list_public_course_catalog_v1() to anon, authenticated;
