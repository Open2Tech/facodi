-- Bounded observations for the draft pilot, not an approval or playback test.
-- Execute manually through an authorised operations session. At most five previously unchecked IDs.
begin;
set local statement_timeout='30s';
do $$
declare c record; response extensions.http_response; info jsonb; observation jsonb;
begin
  if not pg_try_advisory_xact_lock(391726,75) then return; end if;
  if not extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','4000') then raise exception 'Cannot bound oEmbed timeout'; end if;
  for c in select s.id,o.source_id from facodi.external_sources s join facodi.learning_objects o on o.id=s.learning_object_id
    where o.source_type='tube' and o.status='draft' and not o.published and o.metadata#>>'{culture,batch}'='culture-pilot-v1'
      and s.metadata->>'culture_batch'='culture-pilot-v1'
      and o.source_id ~ '^[A-Za-z0-9_-]{11}$'
      and not (s.metadata ? 'provider_observation') order by o.source_id limit 5
  loop
    info:=null;
    begin
      select * into response from extensions.http_get('https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||c.source_id);
      if response.status=200 then info:=response.content::jsonb; end if;
      observation:=jsonb_strip_nulls(jsonb_build_object('method','youtube_oembed','checked_at',now(),'http_status',response.status,
        'outcome',case when response.status=200 and info->>'type'='video' and nullif(btrim(info->>'title'),'') is not null and nullif(btrim(info->>'author_name'),'') is not null
          and info->>'thumbnail_url' like 'https://i.ytimg.com/vi/'||c.source_id||'/%' then 'metadata_found' else 'inconclusive' end,
        'observed_title',left(info->>'title',500),'observed_author',left(info->>'author_name',240),'playback_verified',false,'editorial_approval',false));
    exception when others then
      observation:=jsonb_build_object('method','youtube_oembed','checked_at',now(),'outcome','transport_or_response_error','playback_verified',false,'editorial_approval',false);
    end;
    update facodi.external_sources set metadata=metadata||jsonb_build_object('provider_observation',observation) where id=c.id;
  end loop;
  perform extensions.http_reset_curlopt();
exception when others then
  perform extensions.http_reset_curlopt();
  raise;
end $$;
commit;
