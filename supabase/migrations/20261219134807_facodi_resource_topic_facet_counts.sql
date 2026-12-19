CREATE OR REPLACE FUNCTION facodi.list_public_resource_topics_v1(
  p_search text DEFAULT '',
  p_language text DEFAULT NULL,
  p_object_type text DEFAULT NULL,
  p_area text DEFAULT NULL
)
RETURNS TABLE(tag text, item_count integer)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = facodi, pg_temp
AS $function$
  WITH topics AS (
    SELECT unnest(ARRAY[
      'biblioteconomia','turismo','catalogacao','arquivologia','metadados','hotelaria',
      'hospitalidade','patrimonio-cultural','bases-de-dados','matematica','calculo',
      'algebra','estatistica','fisica','quimica','biologia','bioquimica',
      'biotecnologia-vegetal','genetica','micropropagacao','crispr','psicologia',
      'neurociencias','educacao','historia','arqueologia','comunicacao','programacao',
      'git','engenharia','qualidade','pdca','melhoria-continua','snc-ap',
      'contabilidade-publica','fiscalidade','marketing','direito','odoo-20',
      'field-service','planning','mrp','desporto','saude','medicina','literatura',
      'ingles','odoo','odoo-19','erp','recursos-humanos','recrutamento',
      'avaliacao-desempenho','assiduidade','remuneracao','contabilidade','frota',
      'helpdesk','inventario','redes','dev-containers','low-code','python','cloud',
      'react','gestao','tecnologia'
    ]) AS tag
  )
  SELECT t.tag, count(*)::integer AS item_count
  FROM facodi_search_internal.matches(p_search, p_language, NULL, p_area) AS m
  CROSS JOIN LATERAL (
    SELECT DISTINCT regexp_replace(lower(extensions.unaccent(btrim(raw.tag))), '[[:space:]_]+', '-', 'g') AS tag
    FROM unnest(m.tags) AS raw(tag)
  ) AS normalized
  JOIN topics t ON t.tag = normalized.tag
  WHERE nullif(btrim(p_object_type), '') IS NULL OR m.object_type = btrim(p_object_type)
  GROUP BY t.tag
  ORDER BY count(*) DESC, t.tag;
$function$;
