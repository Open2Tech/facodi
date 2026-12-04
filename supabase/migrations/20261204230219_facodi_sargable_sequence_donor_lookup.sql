-- Compare donor IDs as uuid so the donor lookups can use indexes. The guard
-- accepts only canonical lowercase UUID text, exactly what uuid::text produced,
-- so matching semantics are unchanged (verified: identical anon output hashes).
do $$
declare f regprocedure;
begin
  foreach f in array array[
    'facodi.list_public_editorial_sequence_page_v1(text,uuid,integer)',
    'facodi.get_public_editorial_sequence_summaries_v1(uuid[])',
    'facodi.list_public_editorial_sequence_directory_page_v1(text,uuid,integer)',
    'facodi.list_public_editorial_sequences_v2(uuid,text)'
  ]::regprocedure[] loop
    execute regexp_replace(
      pg_get_functiondef(f),
      '(\w+\.\w+)::text=rel\.metadata->>''donor_object_id''',
      '\1=(case when rel.metadata->>''donor_object_id'' ~ ''^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' then (rel.metadata->>''donor_object_id'')::uuid end)',
      'g');
  end loop;
end $$;
