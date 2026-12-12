-- Public search recomputed unaccent + to_tsvector over ~13k published objects
-- on every text query (~0.85 s warm, cold peaks over the 3 s anon timeout).
-- Index the exact same normalisations through immutable wrappers and narrow
-- matches to index hits first (definer prefilter, see below); the original predicates still decide every
-- row, so results are unchanged (production rollback test: identical hashes
-- for matches and search_public_resources_v4 across 45 query/filter combos;
-- typical queries 0.8 s -> 0.07-0.18 s).
create extension if not exists pg_trgm with schema extensions;

create or replace function facodi_search_internal.title_norm(p_title text)
returns text language sql immutable parallel safe
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p_title, ''))) $$;
revoke all on function facodi_search_internal.title_norm(text) from public;
grant execute on function facodi_search_internal.title_norm(text) to anon, authenticated, service_role;
create index if not exists facodi_public_search_title_trgm on facodi.learning_objects
  using gin (facodi_search_internal.title_norm(title) extensions.gin_trgm_ops)
  where published and status in ('active', 'published');

create or replace function facodi_search_internal.content_vector(p_title text, p_description text, p_tags text[], p_keywords text[])
returns tsvector language sql immutable parallel safe
as $$
  select to_tsvector('simple'::regconfig, lower(extensions.unaccent('extensions.unaccent'::regdictionary,
    coalesce(p_title, '') || ' ' || coalesce(p_description, '') || ' ' ||
    pg_catalog.array_to_string(coalesce(p_tags, '{}'::text[]), ' ') || ' ' || pg_catalog.array_to_string(coalesce(p_keywords, '{}'::text[]), ' '))))
$$;
revoke all on function facodi_search_internal.content_vector(text,text,text[],text[]) from public;
grant execute on function facodi_search_internal.content_vector(text,text,text[],text[]) to anon, authenticated, service_role;
create index if not exists facodi_public_search_content_vector_gin on facodi.learning_objects
  using gin (facodi_search_internal.content_vector(title, description, tags, keywords))
  where published and status in ('active', 'published');
-- Index-backed prefilter, used for terms of 3+ characters (trigram minimum;
-- shorter terms match most of the catalogue and keep the original scan). Definer only because RLS keeps non-leakproof
-- predicates from driving index scans; it returns ids of published objects and
-- is not exposed through the API. matches() still reads learning_objects as
-- the caller, under RLS and with every original predicate.
create or replace function facodi_search_internal.public_text_candidates(p_tsq tsquery, p_like text)
returns table(id uuid) language sql stable security definer
set search_path = pg_catalog, pg_temp
as $$
  select lo.id from facodi.learning_objects lo
  where p_like <> '' and lo.published and lo.status in ('active', 'published')
    and facodi_search_internal.content_vector(lo.title, lo.description, lo.tags, lo.keywords) @@ p_tsq
  union
  select lo.id from facodi.learning_objects lo
  where p_like <> '' and lo.published and lo.status in ('active', 'published')
    and facodi_search_internal.title_norm(lo.title) like '%' || p_like || '%'
$$;
revoke all on function facodi_search_internal.public_text_candidates(tsquery,text) from public;
grant execute on function facodi_search_internal.public_text_candidates(tsquery,text) to anon, authenticated, service_role;

do $$
declare
  f constant regprocedure := 'facodi_search_internal.matches(text,text,text,text)';
  def text := pg_get_functiondef(f);
begin
  if md5(def) <> '9aef7d6ed9adf3eacfce8cd11b215c14' then
    raise exception 'Unexpected definition for %', f;
  end if;
  def := replace(def, E'  ),\n  docs as (\n', E'  ),\n  hits as (\n'
    || E'    select h.id from params p, facodi_search_internal.public_text_candidates(p.tsq, p.q_like) h\n'
    || E'    where length(p.q_like) >= 3\n'
    || E'  ),\n  docs as (\n');
  def := replace(def, E'    where lo.published and lo.status in (''active'', ''published'')\n      and nullif(',
    E'    where lo.published and lo.status in (''active'', ''published'')\n      and (length(p.q_like) < 3 or lo.id in (select h.id from hits h))\n      and nullif(');
  if def !~ 'hits as' or def !~ 'select h.id from hits h' then
    raise exception 'Search rewrite anchors not found';
  end if;
  execute def;
end $$;

analyze facodi.learning_objects;
