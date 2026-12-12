-- Public sequence RPCs already filter publication explicitly, but as invoker
-- every row also paid for ~25 permissive RLS policies on
-- learning_object_relations (cold anon calls up to 1-4 s; 3 s anon timeout).
-- Run them as definer and add the one predicate their bodies left to RLS:
-- the parent unit's learning object must be public. Verified on production in
-- rolled-back transactions: identical anon output hashes for every playlist,
-- unit, unit code, video and slug, with 8-30x lower latency.
do $$
declare
  f record;
  def text;
  ulo constant text := ' join facodi.learning_objects ulo on ulo.id = u.learning_object_id'
    || ' and ulo.published and ulo.status in (''active'',''published'')';
begin
  for f in
    select * from (values
      ('facodi.list_public_editorial_sequence_directory_page_v1(text,uuid,integer)'::regprocedure, 'cbad3e825fd3647875d004f0a8d6add8', true),
      ('facodi.get_public_editorial_sequence_summaries_v1(uuid[])'::regprocedure, '29332dde5be88093ae11fe9f4c258862', true),
      ('facodi.list_public_editorial_sequences_v2(uuid,text)'::regprocedure, '121855b15123e910c2def3b36b0447c9', true),
      ('facodi.get_public_editorial_playlist_v2(text)'::regprocedure, 'e63fd9f54e1550e9b6cee317943678e0', true),
      ('facodi.list_public_sequences_for_video_v1(uuid)'::regprocedure, '0c8a2c97bb4114ce918c7561d01c6e44', false)
    ) v(fn, expected_md5, joins_unit)
  loop
    def := pg_get_functiondef(f.fn);
    if md5(def) <> f.expected_md5 then
      raise exception 'Unexpected definition for %', f.fn;
    end if;
    if f.joins_unit then
      def := regexp_replace(def, '(join facodi\.courses c on c\.id ?= ?u\.course_id)', '\1' || ulo, 'i');
      if def !~ 'join facodi\.learning_objects ulo' then
        raise exception 'Unit join not found in %', f.fn;
      end if;
      execute def;
    end if;
    -- Existing grants (anon, authenticated only) are kept by ALTER FUNCTION.
    execute format('alter function %s security definer', f.fn);
  end loop;
end $$;
