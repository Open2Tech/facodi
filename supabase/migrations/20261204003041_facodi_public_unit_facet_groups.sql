set local lock_timeout='2s';
create or replace function facodi.get_public_unit_facet_groups_v1()
returns jsonb
language sql stable security invoker
set search_path = pg_temp
as $function$
  select coalesce(jsonb_agg(to_jsonb(g) order by g.course_slug,g.year,g.semester),'[]'::jsonb)
  from (
    select c.slug as course_slug,coalesce(nullif(c.code,''),c.title) as course_label,
      u.year,u.semester,count(*) as item_count
    from facodi.curricular_units u
    join facodi.courses c on c.id=u.course_id
    where u.status='active' and c.published and c.status='active'
    group by c.slug,coalesce(nullif(c.code,''),c.title),u.year,u.semester
  ) g;
$function$;
revoke all on function facodi.get_public_unit_facet_groups_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.get_public_unit_facet_groups_v1() to anon,authenticated;
comment on function facodi.get_public_unit_facet_groups_v1() is 'Grouped curricular catalogue facets under caller RLS, same active-unit and published-course filters as listUnits; JSON scalar avoids row cap.';
notify pgrst,'reload schema';
