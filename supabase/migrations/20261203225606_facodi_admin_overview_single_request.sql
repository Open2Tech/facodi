set local lock_timeout='2s';
create or replace function facodi.get_admin_content_overview_v1()
returns table(kind text,total bigint,draft bigint,active bigint,published_state bigint,archived bigint,published bigint)
language plpgsql stable security invoker
set search_path = pg_temp
as $function$
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'false'
     or (auth.jwt()->'app_metadata'->>'role') is distinct from 'admin' then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  return query
    select 'courses'::text,count(*),count(*) filter(where c.status='draft'),count(*) filter(where c.status='active'),count(*) filter(where c.status='published'),count(*) filter(where c.status='archived'),count(*) filter(where c.published) from facodi.courses c
    union all
    select 'curricular_units'::text,count(*),count(*) filter(where u.status='draft'),count(*) filter(where u.status='active'),count(*) filter(where u.status='published'),count(*) filter(where u.status='archived'),count(*) filter(where u.published) from facodi.curricular_units u
    union all
    select 'learning_objects'::text,count(*),count(*) filter(where o.status='draft'),count(*) filter(where o.status='active'),count(*) filter(where o.status='published'),count(*) filter(where o.status='archived'),count(*) filter(where o.published) from facodi.learning_objects o;
end;
$function$;
revoke all on function facodi.get_admin_content_overview_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.get_admin_content_overview_v1() to authenticated;
comment on function facodi.get_admin_content_overview_v1() is 'Admin-only RLS-respecting overview; one aggregate scan per content table, no cron or KF/Odoo dependency.';
notify pgrst,'reload schema';
