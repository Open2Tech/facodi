-- Remove only this patch, refuse if the patched function has drifted.
do $patch$
declare d text:=pg_get_functiondef('facodi.kf_audit_odoo_mirror_remote_v1()'::regprocedure);
begin
 if strpos(d,$after$'id','name','active','is_published','total_slides','website_meta_title','website_meta_description'$after$)=0 or strpos(d,$after$    -- SEO is a separate observable outcome, not a publication gate.
    result:=result||jsonb_build_object('seo',(
      select jsonb_build_object('scope','expected_remote_channels','observed_channels',count(*),
        'fields_available',count(*) filter(where x ? 'website_meta_title' and x ? 'website_meta_description'),
        'complete_channels',count(*) filter(where jsonb_typeof(x->'website_meta_title')='string' and length(btrim(x->>'website_meta_title'))>0 and jsonb_typeof(x->'website_meta_description')='string' and length(btrim(x->>'website_meta_description'))>0),
        'missing_title',count(*) filter(where x ? 'website_meta_title' and not coalesce(jsonb_typeof(x->'website_meta_title')='string' and length(btrim(x->>'website_meta_title'))>0,false)),
        'missing_description',count(*) filter(where x ? 'website_meta_description' and not coalesce(jsonb_typeof(x->'website_meta_description')='string' and length(btrim(x->>'website_meta_description'))>0,false)))
      from jsonb_array_elements(b) x join jsonb_array_elements(expected) e on x->>'id'=e->>'id'
    ));
   end if;
  exception when others then$after$)=0 then raise exception 'Patched definition not found'; end if;
 d:=replace(d,$after$'id','name','active','is_published','total_slides','website_meta_title','website_meta_description'$after$,$before$'id','name','active','is_published','total_slides'$before$);
 d:=replace(d,$after$    -- SEO is a separate observable outcome, not a publication gate.
    result:=result||jsonb_build_object('seo',(
      select jsonb_build_object('scope','expected_remote_channels','observed_channels',count(*),
        'fields_available',count(*) filter(where x ? 'website_meta_title' and x ? 'website_meta_description'),
        'complete_channels',count(*) filter(where jsonb_typeof(x->'website_meta_title')='string' and length(btrim(x->>'website_meta_title'))>0 and jsonb_typeof(x->'website_meta_description')='string' and length(btrim(x->>'website_meta_description'))>0),
        'missing_title',count(*) filter(where x ? 'website_meta_title' and not coalesce(jsonb_typeof(x->'website_meta_title')='string' and length(btrim(x->>'website_meta_title'))>0,false)),
        'missing_description',count(*) filter(where x ? 'website_meta_description' and not coalesce(jsonb_typeof(x->'website_meta_description')='string' and length(btrim(x->>'website_meta_description'))>0,false)))
      from jsonb_array_elements(b) x join jsonb_array_elements(expected) e on x->>'id'=e->>'id'
    ));
   end if;
  exception when others then$after$,$before$   end if;
  exception when others then$before$);
 if encode(sha256(convert_to(d,'UTF8')),'hex') <> 'a69aa08c5f5ff9346dd3009ee35b73d295bc4ee19ae1b852e96a5bf16652c8a2' then raise exception 'Rollback baseline mismatch'; end if;
 execute d;
end $patch$;
