-- Run only against a disposable database with the candidate installed.
-- Negative contract tests require no real account, synthetic reviewer, or production data.
begin;
do $$
begin
  if has_function_privilege('anon','facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text)','EXECUTE') then
    raise exception 'anonymous execute leak';
  end if;
  if has_function_privilege('service_role','facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text)','EXECUTE') then
    raise exception 'service role execute leak';
  end if;
  if not has_function_privilege('authenticated','facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text)','EXECUTE') then
    raise exception 'authenticated execute missing';
  end if;
  if (select prosecdef from pg_proc where oid='facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text)'::regprocedure) then
    raise exception 'unexpected definer rights';
  end if;
end $$;
set local role authenticated;
do $$
begin
  begin
    perform facodi.release_reviewed_cultural_video_v1(null,null,null,null,'{}'::jsonb,'No authenticated editor identity.');
    raise exception 'unexpected success';
  exception when insufficient_privilege then
    if sqlerrm<>'culture_editor_required' then raise; end if;
  end;
end $$;
rollback;
