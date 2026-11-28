-- Align public area and topic filtering with FACODI study-area definitions.
-- Keep existing signatures and invoker permissions. Normalize topic aliases on read.
CREATE OR REPLACE FUNCTION facodi.list_public_resource_topics_v1(p_search text DEFAULT ''::text, p_language text DEFAULT NULL::text, p_object_type text DEFAULT NULL::text, p_area text DEFAULT NULL::text)
 RETURNS TABLE(tag text, item_count integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
WITH params AS (
 SELECT lower(extensions.unaccent(btrim(left(coalesce(p_search,''),120)))) q,
 websearch_to_tsquery('simple'::regconfig,lower(extensions.unaccent(btrim(left(coalesce(p_search,''),120))))) tsq,
 nullif(lower(btrim(coalesce(p_language,''))),'') lang,
 nullif(btrim(coalesce(p_object_type,'')),'') kind,
 nullif(lower(btrim(coalesce(p_area,''))),'') area
),
matched AS (
 SELECT lo.tags,lower(extensions.unaccent(lo.title)) title_norm,
 lower(extensions.unaccent(coalesce(lo.title,'')||' '||
  array_to_string(coalesce(lo.tags,'{}'::text[]),' '))) area_text
 FROM facodi.learning_objects lo CROSS JOIN params p
 WHERE lo.published AND lo.status IN ('active','published')
 AND nullif(lo.metadata->>'canonical_playlist_slug','') IS NULL
 AND (p.lang IS NULL OR lower(lo.language)=p.lang OR split_part(lower(lo.language),'-',1)=p.lang)
 AND (p.kind IS NULL OR lo.object_type=p.kind)
 AND (p.q='' OR to_tsvector('simple'::regconfig,lower(extensions.unaccent(
   coalesce(lo.title,'')||' '||coalesce(lo.description,'')||' '||
   array_to_string(coalesce(lo.tags,'{}'::text[]),' ')))) @@ p.tsq
   OR lower(extensions.unaccent(lo.title)) LIKE '%'||p.q||'%')
),
area_matched AS (
 SELECT m.tags FROM matched m CROSS JOIN params p
 where p.area is null or case p.area
      when 'mathematics' then m.area_text ~ 'matemat|calculo|algebra|estatistic|probabil|trigonometri|geometri|equacoes|equations|recorrenc'
      when 'technology' then m.area_text ~ 'program|software|dados|python|git|linux|sql|excel|web|informat|tecnolog|comput|algorit|react|javascript|cloud'
      when 'science' then m.area_text ~ 'fisic|physics|chemistr|quimic|astro|biolog|cienc|biotec|genetic|botanic|ecolog|microbiolog'
      when 'psychology' then m.area_text ~ 'psicolog|psychol|psicoterap|psiquiatr|psychiatr|neuro|cerebr|brain|cognit|sinaps|synaps|farmacol|pharmacol|dopamin|tdah|\mmental\M'
      when 'management' then m.area_text ~ 'gestao|gestion|administra|contab|financ|empreend|marketing|negoci|econom|qualidade|quality|fiscal|snc-ap|pdca'
      when 'languages' then m.area_text ~ 'lingu|idiom|ingles|english|literat|teaching|gramatic|comunicac|communication|jornalism|journalism'
      when 'education' then m.area_text ~ 'educa|pedagog|ensino|didatic'
      when 'engineering' then m.area_text ~ 'engenhari|engineering|mecanic|mechanic|eletrotecn|electrical|estrutur|structures|construc|construction|hidraulic|hydraulic|termofluid'
      when 'health' then m.area_text ~ 'saude|health|medicin|biomedic|enfermag|nursing|fisiolog|physiolog|anatomi|anatomy|nutric|nutrition|farmacol|pharmacol|toxicolog|desporto|sport'
      when 'law' then m.area_text ~ 'direito|juridic|juridical|legislac|legislation|(^|[^a-z0-9])law($|[^a-z0-9])|fiscalidade|snc-ap|administracao publica'
      when 'humanities' then m.area_text ~ 'histor|arqueolog|archaeolog|patrimonio|heritage|filosof|philosoph|sociolog|antropolog|anthropolog|mitolog|mytholog|patrimonio cultural|cultural heritage'
      when 'erp' then m.area_text ~ 'odoo|(^|[^a-z0-9])erp($|[^a-z0-9])|sistemas de gestao|enterprise resource planning|field service|ptplus'
      else false end
),
topics AS (
 SELECT unnest(ARRAY['matematica','calculo','algebra','estatistica','fisica','quimica','biologia','bioquimica','biotecnologia-vegetal','genetica','micropropagacao','crispr','psicologia','neurociencias','educacao','historia','arqueologia','comunicacao','programacao','git','engenharia','qualidade','pdca','melhoria-continua','snc-ap','contabilidade-publica','fiscalidade','marketing','direito','odoo-20','field-service','planning','mrp','desporto','saude','medicina','literatura','ingles','odoo','odoo-19','erp','recursos-humanos','recrutamento','avaliacao-desempenho','assiduidade','remuneracao','contabilidade','frota','helpdesk','inventario','redes','dev-containers','low-code','python','cloud','react','gestao','tecnologia']) tag
)
SELECT t.tag,count(*)::integer item_count
FROM topics t JOIN area_matched m ON exists (select 1 from unnest(coalesce(m.tags,'{}'::text[])) as raw(tag) where regexp_replace(lower(extensions.unaccent(btrim(raw.tag))), '[[:space:]_]+', '-', 'g') = t.tag)
GROUP BY t.tag HAVING count(*)>0
ORDER BY count(*) DESC,t.tag;
$function$

;
CREATE OR REPLACE FUNCTION facodi.search_public_resources_v4(p_search text DEFAULT ''::text, p_language text DEFAULT NULL::text, p_object_type text DEFAULT NULL::text, p_tag text DEFAULT NULL::text, p_page integer DEFAULT 1, p_page_size integer DEFAULT 12, p_area text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
  with params as (
    select q,
      websearch_to_tsquery('simple'::regconfig, q) tsq,
      replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') q_like,
      nullif(btrim(lower(coalesce(p_language, ''))), '') lang,
      nullif(btrim(coalesce(p_object_type, '')), '') kind,
      nullif(btrim(coalesce(p_tag, '')), '') tag,
      nullif(btrim(lower(coalesce(p_area, ''))), '') area,
      least(greatest(coalesce(p_page_size, 12), 1), 50) size,
      least(greatest(coalesce(p_page, 1), 1), 1000) page
    from (select lower(extensions.unaccent(btrim(left(coalesce(p_search, ''), 120)))) q) s
  ),
  docs as (
    select lo.id, lo.slug, lo.title, lo.description, lo.object_type, lo.language,
      lo.tags, lo.metadata, lo.source_url,
      lower(extensions.unaccent(coalesce(lo.title, '') || ' ' ||
        array_to_string(coalesce(lo.tags, '{}'::text[]), ' '))) area_text,
      lower(extensions.unaccent(coalesce(lo.title, ''))) title_norm,
      to_tsvector('simple'::regconfig, lower(extensions.unaccent(
        coalesce(lo.title, '') || ' ' || coalesce(lo.description, '') || ' ' ||
        array_to_string(coalesce(lo.tags, '{}'::text[]), ' ')))) vec
    from facodi.learning_objects lo, params p
    where lo.published and lo.status in ('active', 'published')
      and nullif(lo.metadata->>'canonical_playlist_slug','') is null
      and (p.lang is null or lower(lo.language) = p.lang or split_part(lower(lo.language), '-', 1) = p.lang)
      and (p.tag is null or lo.tags @> array[p.tag]::text[] or exists (select 1 from unnest(coalesce(lo.tags,'{}'::text[])) as raw(tag) where regexp_replace(lower(extensions.unaccent(btrim(raw.tag))), '[[:space:]_]+', '-', 'g') = regexp_replace(lower(extensions.unaccent(btrim(p.tag))), '[[:space:]_]+', '-', 'g')))
  ),
  matches as (
    select d.*,
      case when p.q = '' then 0::real else (ts_rank(d.vec, p.tsq)
        + case when d.title_norm = p.q then 3 when d.title_norm like p.q_like || '%' then 2
               when d.title_norm like '%' || p.q_like || '%' then 1 else 0 end)::real end relevance
    from docs d, params p
    where p.q = '' or d.vec @@ p.tsq or d.title_norm like '%' || p.q_like || '%'
  ),
  area_matches as (
    select m.* from matches m, params p
    where p.area is null or case p.area
      when 'mathematics' then m.area_text ~ 'matemat|calculo|algebra|estatistic|probabil|trigonometri|geometri|equacoes|equations|recorrenc'
      when 'technology' then m.area_text ~ 'program|software|dados|python|git|linux|sql|excel|web|informat|tecnolog|comput|algorit|react|javascript|cloud'
      when 'science' then m.area_text ~ 'fisic|physics|chemistr|quimic|astro|biolog|cienc|biotec|genetic|botanic|ecolog|microbiolog'
      when 'psychology' then m.area_text ~ 'psicolog|psychol|psicoterap|psiquiatr|psychiatr|neuro|cerebr|brain|cognit|sinaps|synaps|farmacol|pharmacol|dopamin|tdah|\mmental\M'
      when 'management' then m.area_text ~ 'gestao|gestion|administra|contab|financ|empreend|marketing|negoci|econom|qualidade|quality|fiscal|snc-ap|pdca'
      when 'languages' then m.area_text ~ 'lingu|idiom|ingles|english|literat|teaching|gramatic|comunicac|communication|jornalism|journalism'
      when 'education' then m.area_text ~ 'educa|pedagog|ensino|didatic'
      when 'engineering' then m.area_text ~ 'engenhari|engineering|mecanic|mechanic|eletrotecn|electrical|estrutur|structures|construc|construction|hidraulic|hydraulic|termofluid'
      when 'health' then m.area_text ~ 'saude|health|medicin|biomedic|enfermag|nursing|fisiolog|physiolog|anatomi|anatomy|nutric|nutrition|farmacol|pharmacol|toxicolog|desporto|sport'
      when 'law' then m.area_text ~ 'direito|juridic|juridical|legislac|legislation|(^|[^a-z0-9])law($|[^a-z0-9])|fiscalidade|snc-ap|administracao publica'
      when 'humanities' then m.area_text ~ 'histor|arqueolog|archaeolog|patrimonio|heritage|filosof|philosoph|sociolog|antropolog|anthropolog|mitolog|mytholog|patrimonio cultural|cultural heritage'
      when 'erp' then m.area_text ~ 'odoo|(^|[^a-z0-9])erp($|[^a-z0-9])|sistemas de gestao|enterprise resource planning|field service|ptplus'
      else false end
  ),
  results as (
    select m.* from area_matches m, params p where p.kind is null or m.object_type = p.kind
  ),
  paged as (
    select r.* from results r
    order by r.relevance desc, r.title, r.id
    limit (select size from params) offset (select (page - 1) * size from params)
  )
  select jsonb_build_object(
    'total', (select count(*) from results),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'slug', x.slug, 'title', x.title, 'description', x.description,
        'object_type', x.object_type, 'language', x.language, 'tags', x.tags,
        'metadata', x.metadata, 'source_url', x.source_url)
        order by x.relevance desc, x.title, x.id) from paged x), '[]'::jsonb),
    'types', coalesce((select jsonb_agg(jsonb_build_object('value', t.object_type, 'count', t.n)
        order by t.n desc, t.object_type)
        from (select object_type, count(*) n from area_matches group by object_type) t), '[]'::jsonb)
  );
$function$

;
