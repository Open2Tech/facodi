-- Disposable PostgreSQL CI fixture, never apply to a real Supabase database.
-- Intentionally fails on a database where these schemas or roles already exist.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema facodi;
create table auth.users (
  id uuid primary key,
  email text,
  aud text,
  role text
);
create function auth.uid() returns uuid
language sql stable set search_path = ''
as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
                  nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
$$;
revoke all on function auth.uid() from public;
grant usage on schema auth, facodi to authenticated, anon, service_role;
grant execute on function auth.uid() to authenticated, anon, service_role;
