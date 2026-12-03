set local lock_timeout='3s';
do $migration$
declare v_definition text;
begin
  v_definition := pg_get_viewdef('facodi.kf_curricular_depth_rows_v1'::regclass, true);
  if strpos(v_definition, 'public_links AS NOT MATERIALIZED') > 0 then return; end if;
  if strpos(v_definition, 'public_links AS MATERIALIZED') = 0 then
    raise exception 'Unexpected curricular depth view definition; refusing to replace';
  end if;
  execute 'CREATE OR REPLACE VIEW facodi.kf_curricular_depth_rows_v1 WITH (security_invoker=true) AS ' || replace(v_definition,'public_links AS MATERIALIZED','public_links AS NOT MATERIALIZED');
end;
$migration$;
notify pgrst,'reload schema';
