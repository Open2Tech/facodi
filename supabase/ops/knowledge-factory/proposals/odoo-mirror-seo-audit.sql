-- Proposal: extend existing private mirror audit; no new credentials, writes to Odoo, or scheduler.
-- Do not deploy until CI and review gates have passed.
do $patch$
declare d text:=pg_get_functiondef('facodi.kf_audit_odoo_mirror_remote_v1()'::regprocedure);
begin
 if encode(sha256(convert_to(d,'UTF8')),'hex') <> 'a69aa08c5f5ff9346dd3009ee35b73d295bc4ee19ae1b852e96a5bf16652c8a2' then raise exception 'Mirror audit baseline changed'; end if;
 d:=replace(d,$before$'id','name','active','is_published','total_slides'$before$,$after$'id','name','active','is_published','total_slides','website_meta_title','website_meta_description'$after$);
 d:=replace(d,$before$   end if;
  exception when others then$before$,$after$    -- SEO is a separate observable outcome, not a publication gate.
    result:=result||jsonb_build_object('seo',(
      select jsonb_build_object('scope','expected_remote_channels','observed_channels',count(*),
        'fields_available',count(*) filter(where x ? 'website_meta_title' and x ? 'website_meta_description'),
        'complete_channels',count(*) filter(where jsonb_typeof(x->'website_meta_title')='string' and length(btrim(x->>'website_meta_title'))>0 and jsonb_typeof(x->'website_meta_description')='string' and length(btrim(x->>'website_meta_description'))>0),
        'missing_title',count(*) filter(where x ? 'website_meta_title' and not coalesce(jsonb_typeof(x->'website_meta_title')='string' and length(btrim(x->>'website_meta_title'))>0,false)),
        'missing_description',count(*) filter(where x ? 'website_meta_description' and not coalesce(jsonb_typeof(x->'website_meta_description')='string' and length(btrim(x->>'website_meta_description'))>0,false)))
      from jsonb_array_elements(b) x join jsonb_array_elements(expected) e on x->>'id'=e->>'id'
    ));
   end if;
  exception when others then$after$);
 execute d;
end $patch$;
