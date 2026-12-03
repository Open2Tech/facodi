set local lock_timeout='2s';
create or replace function facodi.get_editorial_status_counts_v1(p_kind text,p_title_pattern text default null,p_object_type text default null)
returns table(draft bigint,active bigint,published bigint,archived bigint)
language plpgsql stable security invoker
set search_path = pg_temp
as $function$
declare object_filter text;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'false' or not facodi.is_facodi_editor() then
   raise exception 'Editor required' using errcode='42501';
 end if;
 if p_kind is null or p_kind not in ('courses','curricular_units','learning_objects') then
   raise exception 'Invalid content kind' using errcode='22023';
 end if;
 object_filter := case when p_kind='learning_objects' then 'and ($2 is null or t.object_type=$2)' else 'and ($2::text is null or true)' end;
 return query execute format('select count(*) filter(where t.status=''draft''),count(*) filter(where t.status=''active''),count(*) filter(where t.status=''published''),count(*) filter(where t.status=''archived'') from facodi.%I t where ($1 is null or t.title ilike $1) %s',p_kind,object_filter)
 using p_title_pattern,p_object_type;
end;
$function$;
revoke all on function facodi.get_editorial_status_counts_v1(text,text,text) from public,anon,authenticated,service_role;
grant execute on function facodi.get_editorial_status_counts_v1(text,text,text) to authenticated;
comment on function facodi.get_editorial_status_counts_v1(text,text,text) is 'Editor-only, caller RLS status counts in one scan; exact existing title ILIKE pattern and optional resource type.';
notify pgrst,'reload schema';
