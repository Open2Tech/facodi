-- Extend the disposable lab-progress fixture; never run in production.
create function auth.jwt() returns jsonb
language sql stable set search_path = ''
as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
revoke all on function auth.jwt() from public;
grant execute on function auth.jwt() to anon,authenticated,service_role;
-- Only the column needed to validate the additive FK index.
create table facodi.analysis_jobs (resource_suggestion_id uuid);
