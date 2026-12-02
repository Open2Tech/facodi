-- Proposal for #584. NOT an automatic migration. Rehearse in a disposable DB first.
-- Restrict recovery to existing, released, uniquely mapped articles; all-or-nothing.
begin;
create or replace function facodi.kf_reconcile_ambiguous_mirror_slides_v1(p_batch jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare
  expected jsonb; identities jsonb; actual jsonb; mappings jsonb;
  n integer; identity_count integer; k text; db text;
  hdr extensions.http_header[]; r extensions.http_response;
  step text:='input';
begin
  if jsonb_typeof(p_batch) is distinct from 'array' then
    return jsonb_build_object('ok',false,'reason','ambiguous_invalid_batch');
  end if;
  n:=jsonb_array_length(p_batch);
  if n not between 1 and 3 then
    return jsonb_build_object('ok',false,'reason','ambiguous_batch_limit');
  end if;
  if not pg_try_advisory_xact_lock(391726,3) then
    return jsonb_build_object('ok',false,'reason','ambiguous_mirror_busy');
  end if;
  step:='ledger';
  select coalesce(jsonb_agg(jsonb_build_object(
    'external_id',d.external_id,'remote_id',s.remote_id,
    'channel_key',d.channel_key,'channel_id',c.remote_id,
    'title',d.title,'seq',d.seq,'html',d.html_content,'hash',b.x->>'hash'
  ) order by b.ord),'[]'::jsonb) into expected
  from jsonb_array_elements(p_batch) with ordinality b(x,ord)
  join facodi.kf_odoo_mirror_slides_v1 d on d.external_id=b.x->>'external_id'
  join facodi.kf_odoo_mirror_state s on s.external_id=d.external_id
    and s.model='slide.slide' and s.active and s.released
    and s.channel_key=d.channel_key and s.remote_id>0
  join facodi.kf_odoo_mirror_state c on c.external_id=d.channel_key
    and c.model='slide.channel' and c.active and c.released and c.remote_id>0
  where d.external_id ~ '^__import__[.]facodi_mirror_[a-z0-9_]+$'
    and d.channel_key ~ '^__import__[.]facodi_mirror_[a-z0-9_]+$'
    and b.x->>'hash'=encode(sha256(convert_to(jsonb_build_array(
      d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex')
    and b.x->>'channel_key'=d.channel_key
    and b.x->>'title'=d.title and b.x->>'seq'=d.seq::text
    and b.x->>'html_content'=d.html_content
    and not exists(select 1 from facodi.kf_odoo_mirror_state z
      where z.model=s.model and z.remote_id=s.remote_id and z.external_id<>s.external_id)
    and not exists(select 1 from facodi.kf_odoo_mirror_state z
      where z.model=c.model and z.remote_id=c.remote_id and z.external_id<>c.external_id);
  if jsonb_array_length(expected)<>n or
      (select count(distinct e->>'remote_id') from jsonb_array_elements(expected)e)<>n or
      (select count(distinct e->>'external_id') from jsonb_array_elements(expected)e)<>n then
    return jsonb_build_object('ok',false,'reason','ambiguous_unverified_local_identity');
  end if;
  select jsonb_agg(to_jsonb(t)) into identities from (
    select split_part(e->>'external_id','.',2) name,'slide.slide'::text model,
      (e->>'remote_id')::integer res_id from jsonb_array_elements(expected)e
    union
    select split_part(e->>'channel_key','.',2),'slide.channel'::text,
      (e->>'channel_id')::integer from jsonb_array_elements(expected)e
  ) t;
  identity_count:=jsonb_array_length(identities);
  step:='credential';
  select decrypted_secret into k from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
  if k is null then return jsonb_build_object('ok',false,'reason','ambiguous_credential_unavailable'); end if;
  hdr:=array[extensions.http_header('Authorization','bearer '||k)];
  select decrypted_secret into db from vault.decrypted_secrets where name='facodi_kf_odoo_database';
  if db is not null and db ~ '^[a-zA-Z0-9_-]{1,100}$' then
    hdr:=hdr||extensions.http_header('X-Odoo-Database',db);
  end if;
  -- No extra calls on successful imports; at most two bounded reads on ambiguity.
  step:='external_identity';
  select * into r from extensions.http(('POST',
    'https://edu-facodi.odoo.com/json/2/ir.model.data/search_read',hdr,'application/json',
    jsonb_build_object('domain',jsonb_build_array(
      jsonb_build_array('module','=','__import__'),
      jsonb_build_array('name','in',(select jsonb_agg(i->>'name') from jsonb_array_elements(identities)i))),
      'fields',jsonb_build_array('module','name','model','res_id'),
      'limit',identity_count+1)::text)::extensions.http_request);
  if r.status is distinct from 200 or coalesce(octet_length(r.content),0) not between 1 and 100000 then
    return jsonb_build_object('ok',false,'reason','ambiguous_identity_read_failed','http_status',r.status);
  end if;
  mappings:=r.content::jsonb;
  if jsonb_typeof(mappings) is distinct from 'array' then
    return jsonb_build_object('ok',false,'reason','ambiguous_invalid_identity_response');
  end if;
  if jsonb_array_length(mappings)<>identity_count or exists(
    select 1 from jsonb_array_elements(identities)i where
      (select count(*) from jsonb_array_elements(mappings)m
       where m->>'module'='__import__' and m->>'name'=i->>'name'
         and m->>'model'=i->>'model' and m->'res_id'=i->'res_id')<>1
  ) then return jsonb_build_object('ok',false,'reason','ambiguous_identity_mismatch'); end if;
  step:='article_fields';
  select * into r from extensions.http(('POST',
    'https://edu-facodi.odoo.com/json/2/slide.slide/search_read',hdr,'application/json',
    jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('id','in',
      (select jsonb_agg(e->'remote_id') from jsonb_array_elements(expected)e))),
      'fields',jsonb_build_array('id','name','channel_id','sequence','html_content','active','is_published','is_preview','slide_category'),
      'context',jsonb_build_object('active_test',false),'limit',n+1)::text)::extensions.http_request);
  if r.status is distinct from 200 or coalesce(octet_length(r.content),0) not between 1 and 3000000 then
    return jsonb_build_object('ok',false,'reason','ambiguous_article_read_failed','http_status',r.status);
  end if;
  actual:=r.content::jsonb;
  if jsonb_typeof(actual) is distinct from 'array' then
    return jsonb_build_object('ok',false,'reason','ambiguous_invalid_article_response');
  end if;
  if jsonb_array_length(actual)<>n or exists(
    select 1 from jsonb_array_elements(expected)e where
      (select count(*) from jsonb_array_elements(actual)x
       where x->'id'=e->'remote_id' and x->>'name'=e->>'title'
         and x->'channel_id'->0=e->'channel_id' and x->'sequence'=e->'seq'
         and (x->>'html_content'=e->>'html' or x->>'html_content'=facodi.kf_mirror_expected_html_v1(e->>'html'))
         and x->'active'='true'::jsonb and x->'is_published'='true'::jsonb
         and x->'is_preview'='true'::jsonb and x->>'slide_category'='article')<>1
  ) then return jsonb_build_object('ok',false,'reason','ambiguous_article_mismatch'); end if;
  step:='desired_recheck';
  if exists(select 1 from jsonb_array_elements(expected)e where not exists(
    select 1 from facodi.kf_odoo_mirror_slides_v1 d
    join facodi.kf_odoo_mirror_state s on s.external_id=d.external_id
      and s.model='slide.slide' and s.active and s.released
      and s.channel_key=d.channel_key and s.remote_id=(e->>'remote_id')::integer
    join facodi.kf_odoo_mirror_state c on c.external_id=d.channel_key
      and c.model='slide.channel' and c.active and c.released
      and c.remote_id=(e->>'channel_id')::integer
    where d.external_id=e->>'external_id' and d.channel_key=e->>'channel_key'
      and e->>'hash'=encode(sha256(convert_to(jsonb_build_array(
        d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex')
  )) then return jsonb_build_object('ok',false,'reason','ambiguous_desired_changed'); end if;
  -- IDs ordered exactly like the original batch; existing caller owns ledger writes.
  return jsonb_build_object('ok',true,'reason','verified_readback','ids',
    (select jsonb_agg(e->'remote_id' order by ord)
      from jsonb_array_elements(expected) with ordinality t(e,ord)));
exception when others then
  return jsonb_build_object('ok',false,'reason','ambiguous_readback_exception','stage',step,'sqlstate',SQLSTATE);
end $fn$;
revoke all on function facodi.kf_reconcile_ambiguous_mirror_slides_v1(jsonb)
  from public,anon,authenticated,service_role;

-- Guard the exact observed live function; do not overwrite newer implementation.
do $patch$
declare d text:=pg_get_functiondef('facodi.kf_odoo_elearning_sync_v1(integer)'::regprocedure);
  before_text text:=$before$result:=facodi.kf_odoo_mirror_load_v1(model,fields,rows_data);
 if result->>'ok' is distinct from 'true' then return result||jsonb_build_object('phase',phase); end if;$before$;
  after_text text:=$after$result:=facodi.kf_odoo_mirror_load_v1(model,fields,rows_data);
 if phase='slides' and result->>'ok' is distinct from 'true' and result->>'reason'='transport_exception' then
  result:=facodi.kf_reconcile_ambiguous_mirror_slides_v1(batch);
 end if;
 if result->>'ok' is distinct from 'true' then return result||jsonb_build_object('phase',phase); end if;$after$;
begin
 if encode(sha256(convert_to(d,'UTF8')),'hex') <> '3cf08f2bb0a088ae02ff8cb6d0c7e10759526f05ba2ffa15409d31e042cbda3c' then
  raise exception 'Mirror baseline changed; re-review proposal';
 end if;
 if length(d)-length(replace(d,before_text,''))<>length(before_text) then
  raise exception 'Mirror patch anchor not unique';
 end if;
 execute replace(d,before_text,after_text);
end $patch$;
-- Existing ACLs and security invoker properties remain unchanged.
commit;
