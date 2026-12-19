create index facodi_bibliographic_keyword_search_gin on facodi.keywords using gin (to_tsvector('facodi.bibliographic'::regconfig, keyword));
