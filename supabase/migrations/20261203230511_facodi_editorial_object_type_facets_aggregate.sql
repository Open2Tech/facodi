set local lock_timeout='2s';
create or replace function facodi.get_editorial_object_type_facets_v1()
returns table(value text, item_count bigint)
language plpgsql stable security invoker
set search_path = pg_temp
as $function$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'false' or not facodi.is_facodi_editor() then
   raise exception 'Editor required' using errcode='42501';
 end if;
 return query select o.object_type,count(*) from facodi.learning_objects o group by o.object_type order by count(*) desc,o.object_type asc;
end;
$function$;
revoke all on function facodi.get_editorial_object_type_facets_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.get_editorial_object_type_facets_v1() to authenticated;
comment on function facodi.get_editorial_object_type_facets_v1() is 'Exact grouped editorial object counts under caller RLS; replaces transferring thousands of object_type rows.';
notify pgrst,'reload schema';
