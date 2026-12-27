SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION facodi_search_internal.title_norm(p_title text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT lower(extensions.unaccent('extensions.unaccent'::pg_catalog.regdictionary,
    coalesce(p_title, '')))
$$;

REVOKE ALL ON FUNCTION facodi_search_internal.title_norm(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION facodi_search_internal.title_norm(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION facodi_search_internal.content_vector(
  p_title text,
  p_description text,
  p_tags text[],
  p_keywords text[]
)
RETURNS tsvector
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT pg_catalog.to_tsvector(
    'simple'::pg_catalog.regconfig,
    lower(extensions.unaccent(
      'extensions.unaccent'::pg_catalog.regdictionary,
      coalesce(p_title, '') || ' ' ||
      coalesce(p_description, '') || ' ' ||
      pg_catalog.array_to_string(coalesce(p_tags, '{}'::text[]), ' ') || ' ' ||
      pg_catalog.array_to_string(coalesce(p_keywords, '{}'::text[]), ' ')
    ))
  )
$$;

REVOKE ALL ON FUNCTION facodi_search_internal.content_vector(text,text,text[],text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION facodi_search_internal.content_vector(text,text,text[],text[]) TO anon, authenticated, service_role;
