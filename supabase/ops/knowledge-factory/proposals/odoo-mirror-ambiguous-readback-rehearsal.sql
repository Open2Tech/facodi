\set ON_ERROR_STOP on
-- Run ONLY against a fresh disposable database named kf_rehearsal.
do $$ begin
  if current_database()<>'kf_rehearsal' or exists(select 1 from pg_namespace where nspname in ('facodi','vault','extensions')) then
    raise exception 'Disposable empty kf_rehearsal database required';
  end if;
end $$;
create schema facodi;
create schema vault;
create schema extensions;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create table vault.decrypted_secrets(name text primary key,decrypted_secret text);
insert into vault.decrypted_secrets values ('facodi_kf_odoo_read_api_key','fixture-only-not-a-real-credential'),('facodi_kf_odoo_database','fixture');
create type extensions.http_header as (field text,value text);
create function extensions.http_header(text,text) returns extensions.http_header language sql immutable as $$ select row($1,$2)::extensions.http_header $$;
create type extensions.http_request as (method text,uri text,headers extensions.http_header[],content_type text,content text);
create type extensions.http_response as (status integer,content text);
create table facodi.courses(slug text,published boolean,learning_object_id uuid);
create table facodi.kf_odoo_mirror_channels_v1(external_id text primary key,channel_key text,title text,description text,priority integer);
create table facodi.kf_odoo_mirror_slides_v1(external_id text primary key,channel_key text,title text,seq integer,html_content text,priority integer);
create table facodi.kf_odoo_mirror_state(external_id text primary key,model text,channel_key text,remote_id integer,content_hash text,active boolean default true,released boolean default false,synced_at timestamptz default now());
create sequence facodi.identity_reads;
create sequence facodi.article_reads;
create table facodi.fixture_remote (id integer primary key,article jsonb);
create table facodi.fixture_mapping (entry jsonb);
-- Stub only: no HTTP extension, socket, network credential, or production connection.
create function extensions.http(p extensions.http_request) returns extensions.http_response language plpgsql as $$
declare m text:=current_setting('kf.mock_mode',true); v jsonb; 
begin
 if p.uri like '%/load' then
   if m='normal' then return row(200,'{"ids":[101,102],"messages":[]}')::extensions.http_response; end if;
   if m='reject' then return row(200,'{"ids":[],"messages":[{"type":"error","message":"fixture rejection"}]}')::extensions.http_response; end if;
   raise exception 'simulated response lost after remote commit';
 elsif p.uri like '%/ir.model.data/search_read' then
   perform nextval('facodi.identity_reads');
   if m='identity_http' then return row(503,'unavailable')::extensions.http_response; end if;
   if m='malformed' then return row(200,'not JSON')::extensions.http_response; end if;
   if m='oversize' then return row(200,repeat('x',100001))::extensions.http_response; end if;
   select jsonb_agg(entry) into v from facodi.fixture_mapping;
   if m='missing_identity' then v:=v-0; end if;
   if m='duplicate_identity' then v:=v||jsonb_build_array(v->0); end if;
   if m='wrong_parent' then
     select jsonb_agg(case when entry->>'model'='slide.channel' then jsonb_set(entry,'{res_id}','999'::jsonb) else entry end) into v from facodi.fixture_mapping;
   end if;
   return row(200,v::text)::extensions.http_response;
 elsif p.uri like '%/slide.slide/search_read' then
   perform nextval('facodi.article_reads');
   if m='article_http' then return row(503,'unavailable')::extensions.http_response; end if;
   if m='stale' then update facodi.kf_odoo_mirror_slides_v1 set title='changed while reading' where seq=1; end if;
   if m='mapping_changed' then update facodi.kf_odoo_mirror_state set remote_id=999 where remote_id=101; end if;
   select jsonb_agg(article order by id desc) into v from facodi.fixture_remote;
   if m='partial' then v:=v-0; end if;
   if m='title' then v:=jsonb_set(v,'{0,name}','"wrong"'::jsonb); end if;
   if m='html' then v:=jsonb_set(v,'{0,html_content}','"wrong"'::jsonb); end if;
   if m='sequence' then v:=jsonb_set(v,'{0,sequence}','999'::jsonb); end if;
   if m='parent' then v:=jsonb_set(v,'{0,channel_id}','[999,"Wrong"]'::jsonb); end if;
   if m in ('active','is_published','is_preview') then v:=jsonb_set(v,array['0',m],'false'::jsonb); end if;
   if m='category' then v:=jsonb_set(v,'{0,slide_category}','"video"'::jsonb); end if;
   if m='missing_field' then v:=jsonb_set(v,'{0}',(v->0)-'html_content'); end if;
   if m='duplicate_article' then v:=jsonb_build_array(v->0,v->0); end if;
   return row(200,v::text)::extensions.http_response;
 end if;
 raise exception 'unexpected fixture endpoint';
end $$;
CREATE OR REPLACE FUNCTION facodi.kf_mirror_expected_html_v1(p_html text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
with pieces as (select m[1] piece, ord from regexp_matches(p_html,'(<[^>]*>|[^<]+)','g') with ordinality t(m,ord))
select case when string_agg(piece,'' order by ord)=p_html then string_agg(case when left(piece,1)='<' then piece else replace(piece,'&quot;','"') end,'' order by ord) else p_html end from pieces
$function$;

CREATE OR REPLACE FUNCTION facodi.kf_odoo_elearning_sync_v1(p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare batch jsonb; fields jsonb; rows_data jsonb; result jsonb; item jsonb; i integer; model text; phase text; lim integer:=greatest(1,least(coalesce(p_limit,30),50));
begin
 if not pg_try_advisory_xact_lock(391726,3) then return jsonb_build_object('ok',true,'phase','busy'); end if;
 -- Withdraw obsolete managed slides and channels, never touch unrelated external IDs.
 select jsonb_agg(to_jsonb(x) order by x.external_id) into batch from (select s.external_id,s.channel_key,s.model from facodi.kf_odoo_mirror_state s where s.active and s.model='slide.slide' and not exists(select 1 from facodi.kf_odoo_mirror_slides_v1 d where d.external_id=s.external_id) order by s.external_id limit lim) x;
 if batch is null then
 select jsonb_agg(to_jsonb(x) order by x.external_id) into batch from (select s.external_id,s.channel_key,s.model from facodi.kf_odoo_mirror_state s where s.active and s.model='slide.channel' and not exists(select 1 from facodi.kf_odoo_mirror_channels_v1 d where d.external_id=s.external_id) order by s.external_id limit lim) x;
 end if;
 if batch is not null then
 phase:='retire';model:=batch->0->>'model';fields:='["id","active","is_published"]'::jsonb;
 select jsonb_agg(jsonb_build_array(x->>'external_id','False','False') order by ord) into rows_data from jsonb_array_elements(batch) with ordinality t(x,ord);
 else
 -- Create / update native courses before their content.
 select jsonb_agg(to_jsonb(x) order by x.priority,x.external_id) into batch from (
 select d.*,encode(sha256(convert_to(jsonb_build_array(d.title,d.description)::text,'UTF8')),'hex') hash,coalesce(s.released and s.active,false) released
 from facodi.kf_odoo_mirror_channels_v1 d left join facodi.kf_odoo_mirror_state s on s.external_id=d.external_id
 where s.external_id is null or not s.active or s.synced_at < now()-interval '7 days' or s.content_hash is distinct from encode(sha256(convert_to(jsonb_build_array(d.title,d.description)::text,'UTF8')),'hex')
 order by d.priority,d.external_id limit lim) x;
 if batch is not null then
 phase:='channels';model:='slide.channel';fields:='["id","name","description","channel_type","visibility","enroll","is_published","active"]'::jsonb;
 select jsonb_agg(jsonb_build_array(x->>'external_id',x->>'title',x->>'description','documentation','public','public',case when x->>'released'='true' then 'True' else 'False' end,'True') order by ord) into rows_data from jsonb_array_elements(batch) with ordinality t(x,ord);
 else
 -- Release complete courses before proceeding with the next batches.
 select jsonb_agg(to_jsonb(x) order by x.external_id) into batch from (
 select s.external_id,s.channel_key,s.content_hash hash from facodi.kf_odoo_mirror_state s where s.model='slide.channel' and s.active and not s.released
 and exists(select 1 from facodi.kf_odoo_mirror_slides_v1 d where d.channel_key=s.external_id)
 and not exists(select 1 from facodi.kf_odoo_mirror_slides_v1 d left join facodi.kf_odoo_mirror_state ss on ss.external_id=d.external_id where d.channel_key=s.external_id and (ss.external_id is null or not ss.active or ss.content_hash is distinct from encode(sha256(convert_to(jsonb_build_array(d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex')))
 order by s.external_id limit lim) x;
 if batch is not null then
 phase:='publish_channels';model:='slide.channel';fields:='["id","is_published","promote_strategy","promoted_slide_id/id"]'::jsonb;
 select jsonb_agg(jsonb_build_array(x->>'external_id','True',case when c.priority=1 then 'specific' else 'none' end,case when c.priority=1 then (select d.external_id from facodi.kf_odoo_mirror_slides_v1 d where d.channel_key=x->>'external_id' order by d.seq,d.external_id limit 1) else '' end) order by ord) into rows_data from jsonb_array_elements(batch) with ordinality t(x,ord) join facodi.kf_odoo_mirror_channels_v1 c on c.external_id=x->>'external_id';
 else
 select jsonb_agg(to_jsonb(x) order by x.priority,x.channel_key,x.seq,x.external_id) into batch from (
 select d.*,encode(sha256(convert_to(jsonb_build_array(d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex') hash
 from facodi.kf_odoo_mirror_slides_v1 d join facodi.kf_odoo_mirror_state parent on parent.external_id=d.channel_key and parent.active
 left join facodi.kf_odoo_mirror_state s on s.external_id=d.external_id
 where s.external_id is null or not s.active or s.synced_at < now()-interval '7 days' or s.content_hash is distinct from encode(sha256(convert_to(jsonb_build_array(d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex')
 order by case when d.channel_key=(select '__import__.facodi_mirror_course_'||replace(c.learning_object_id::text,'-','') from facodi.courses c where c.slug='lesti' and c.published limit 1) then 2 else d.priority end,d.channel_key,d.seq,d.external_id limit lim) x;
 if batch is null then return jsonb_build_object('ok',true,'phase','idle'); end if;
 phase:='slides';model:='slide.slide';fields:='["id","channel_id/id","name","sequence","slide_category","html_content","is_published","active","is_preview"]'::jsonb;
 select jsonb_agg(jsonb_build_array(x->>'external_id',x->>'channel_key',x->>'title',x->>'seq','article',x->>'html_content','True','True','True') order by ord) into rows_data from jsonb_array_elements(batch) with ordinality t(x,ord);
 end if;
 end if;
 end if;
 result:=facodi.kf_odoo_mirror_load_v1(model,fields,rows_data);
 if result->>'ok' is distinct from 'true' then return result||jsonb_build_object('phase',phase); end if;
 i:=0;
 for item in select x from jsonb_array_elements(batch) x loop
 if phase='retire' then update facodi.kf_odoo_mirror_state set active=false,released=false,synced_at=now() where external_id=item->>'external_id';
 elsif phase='publish_channels' then update facodi.kf_odoo_mirror_state set released=true,synced_at=now() where external_id=item->>'external_id';
 else
 insert into facodi.kf_odoo_mirror_state(external_id,model,channel_key,remote_id,content_hash,active,released)
 values(item->>'external_id',model,item->>'channel_key',(result->'ids'->>i)::integer,item->>'hash',true,case when phase='slides' then true else coalesce((item->>'released')::boolean,false) end)
 on conflict(external_id) do update set remote_id=excluded.remote_id,channel_key=excluded.channel_key,content_hash=excluded.content_hash,active=true,released=excluded.released,synced_at=now();
 end if;
 i:=i+1;
 end loop;
 return jsonb_build_object('ok',true,'phase',phase,'processed',i);
end $function$;

CREATE OR REPLACE FUNCTION facodi.kf_odoo_mirror_load_v1(p_model text, p_fields jsonb, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare key text; db text; hdr extensions.http_header[]; r extensions.http_response; b jsonb;
begin
 if p_model not in ('slide.channel','slide.slide') or jsonb_typeof(p_data) is distinct from 'array' or jsonb_array_length(p_data) not between 1 and 50 then raise exception 'Invalid mirror batch'; end if;
 if exists(select 1 from jsonb_array_elements(p_data) x where x->>0 not like '__import__.facodi_mirror_%') then raise exception 'Invalid mirror identifier'; end if;
 select decrypted_secret into key from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
 if key is null then raise exception 'Mirror credential not configured'; end if;
 hdr:=array[extensions.http_header('Authorization','bearer '||key)];
 select decrypted_secret into db from vault.decrypted_secrets where name='facodi_kf_odoo_database';
 if db is not null and db ~ '^[a-zA-Z0-9_-]{1,100}$' then hdr:=hdr||extensions.http_header('X-Odoo-Database',db); end if;
 select * into r from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/'||p_model||'/load',hdr,'application/json',jsonb_build_object('fields',p_fields,'data',p_data,'context',jsonb_build_object('tracking_disable',true,'mail_create_nosubscribe',true,'active_test',false))::text)::extensions.http_request);
 if r.status<>200 then return jsonb_build_object('ok',false,'reason','remote_http','status',r.status); end if;
 b:=r.content::jsonb;
 if jsonb_typeof(b->'ids') is distinct from 'array' or jsonb_array_length(b->'ids')<>jsonb_array_length(p_data) or exists(select 1 from jsonb_array_elements(coalesce(b->'messages','[]'::jsonb)) m where m->>'type'='error') then return jsonb_build_object('ok',false,'reason','remote_import_failed','messages', (select jsonb_agg(jsonb_build_object('type',m->>'type','message',left(m->>'message',240))) from jsonb_array_elements(coalesce(b->'messages','[]'::jsonb)) m)); end if;
 return jsonb_build_object('ok',true,'ids',b->'ids');
exception when others then return jsonb_build_object('ok',false,'reason','transport_exception');
end $function$;

revoke all on function facodi.kf_odoo_elearning_sync_v1(integer) from public,anon,authenticated,service_role;
revoke all on function facodi.kf_odoo_mirror_load_v1(text,jsonb,jsonb) from public,anon,authenticated,service_role;
do $$ begin
 if encode(sha256(convert_to(pg_get_functiondef('facodi.kf_odoo_elearning_sync_v1(integer)'::regprocedure),'UTF8')),'hex')<>'3cf08f2bb0a088ae02ff8cb6d0c7e10759526f05ba2ffa15409d31e042cbda3c' then raise exception 'Fixture baseline differs from observed definition'; end if;
end $$;
\ir odoo-mirror-ambiguous-readback.sql
create function facodi.fixture_reset(mode text) returns void language plpgsql as $$
begin
 perform set_config('kf.mock_mode',mode,false);
 truncate facodi.kf_odoo_mirror_state,facodi.kf_odoo_mirror_slides_v1,facodi.kf_odoo_mirror_channels_v1,facodi.fixture_remote,facodi.fixture_mapping;
 perform setval('facodi.identity_reads',1,false); perform setval('facodi.article_reads',1,false);
 insert into facodi.kf_odoo_mirror_channels_v1 values ('__import__.facodi_mirror_course_test','__import__.facodi_mirror_course_test','Fixture course','Fixture only',1);
 insert into facodi.kf_odoo_mirror_state(external_id,model,channel_key,remote_id,content_hash,active,released) select external_id,'slide.channel',channel_key,10,encode(sha256(convert_to(jsonb_build_array(title,description)::text,'UTF8')),'hex'),true,true from facodi.kf_odoo_mirror_channels_v1;
 insert into facodi.kf_odoo_mirror_slides_v1 values
 ('__import__.facodi_mirror_slide_b','__import__.facodi_mirror_course_test','First',1,'<p>&quot;test&quot;</p>',1),
 ('__import__.facodi_mirror_slide_a','__import__.facodi_mirror_course_test','Second',2,'<p>Second</p>',1);
 insert into facodi.kf_odoo_mirror_state(external_id,model,channel_key,remote_id,content_hash,active,released) select external_id,'slide.slide',channel_key,100+seq,'old',true,true from facodi.kf_odoo_mirror_slides_v1;
 insert into facodi.fixture_mapping select jsonb_build_object('module','__import__','name',split_part(external_id,'.',2),'model',model,'res_id',remote_id) from facodi.kf_odoo_mirror_state;
 insert into facodi.fixture_remote select 100+seq,jsonb_build_object('id',100+seq,'name',title,'channel_id',jsonb_build_array(10,'Fixture course'),'sequence',seq,'html_content',facodi.kf_mirror_expected_html_v1(html_content),'active',true,'is_published',true,'is_preview',true,'slide_category','article') from facodi.kf_odoo_mirror_slides_v1;
end $$;
do $tests$
declare mode text; result jsonb; changed int; read_count boolean;
begin
 foreach mode in array array['normal','lost_response','reject','identity_http','malformed','oversize','missing_identity','duplicate_identity','wrong_parent','article_http','partial','title','html','sequence','parent','active','is_published','is_preview','category','missing_field','duplicate_article','stale','mapping_changed'] loop
   perform facodi.fixture_reset(mode);
   result:=facodi.kf_odoo_elearning_sync_v1(2);
   select count(*) into changed from facodi.kf_odoo_mirror_state where model='slide.slide' and content_hash<>'old';
   if mode in ('normal','lost_response') then
     if result->>'ok' is distinct from 'true' or changed<>2 then raise exception 'Expected success for %, result %',mode,result; end if;
     if exists(select 1 from facodi.kf_odoo_mirror_state s join facodi.kf_odoo_mirror_slides_v1 d using(external_id) where s.remote_id<>100+d.seq or s.content_hash is distinct from encode(sha256(convert_to(jsonb_build_array(d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex')) then raise exception 'Wrong ID or hash for %',mode; end if;
   else
     if result->>'ok' is distinct from 'false' or changed<>0 then raise exception 'Unsafe acknowledgement for %, result %',mode,result; end if;
   end if;
   select is_called into read_count from facodi.identity_reads;
   if mode in ('normal','reject') and read_count then raise exception 'Unnecessary readback in %',mode; end if;
   if mode='lost_response' and not read_count then raise exception 'Missing identity readback'; end if;
   raise notice 'PASS: %',mode;
 end loop;
 if has_function_privilege('anon','facodi.kf_reconcile_ambiguous_mirror_slides_v1(jsonb)','EXECUTE') or has_function_privilege('authenticated','facodi.kf_reconcile_ambiguous_mirror_slides_v1(jsonb)','EXECUTE') or has_function_privilege('service_role','facodi.kf_reconcile_ambiguous_mirror_slides_v1(jsonb)','EXECUTE') then raise exception 'Unexpected helper privilege'; end if;
 raise notice 'PASS: helper ACL';
end $tests$;
\ir odoo-mirror-ambiguous-readback-rollback.sql
do $$ begin
 if to_regprocedure('facodi.kf_reconcile_ambiguous_mirror_slides_v1(jsonb)') is not null then raise exception 'Rollback left helper'; end if;
 if encode(sha256(convert_to(pg_get_functiondef('facodi.kf_odoo_elearning_sync_v1(integer)'::regprocedure),'UTF8')),'hex')<>'3cf08f2bb0a088ae02ff8cb6d0c7e10759526f05ba2ffa15409d31e042cbda3c' then raise exception 'Rollback baseline mismatch'; end if;
 raise notice 'PASS: exact rollback';
end $$;
