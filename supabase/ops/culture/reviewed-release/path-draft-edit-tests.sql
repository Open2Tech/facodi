-- Disposable fixture only, after path-native-tests.sql has rolled back.
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","app_metadata":{"role":"editor"}}',true);
do $$
declare path uuid:='50000000-0000-4000-8000-000000000001';
 video uuid:='10000000-0000-4000-8000-000000000001';
 snap jsonb; edited jsonb; proposal jsonb;
 review jsonb:='{"order_checked":true,"activities_checked":true,"scope_checked":true,"independent_review_attested":true}';
begin
 snap:=facodi.get_cultural_path_review_v1(path);
 proposal:=jsonb_build_array(jsonb_build_object('video_id',video,'activity','New synthetic activity.'));
 begin perform facodi.edit_cultural_path_draft_v1(path,snap,proposal||proposal);
   raise exception 'duplicate accepted'; exception when invalid_parameter_value then null; end;
 begin perform facodi.edit_cultural_path_draft_v1(path,snap,'[]');
   raise exception 'empty accepted'; exception when invalid_parameter_value then null; end;
 begin perform facodi.edit_cultural_path_draft_v1(path,snap,jsonb_build_array(jsonb_build_object('video_id','10000000-0000-4000-8000-000000000099','activity','Missing member.')));
   raise exception 'missing accepted'; exception when sqlstate 'PT409' then null; end;
 begin perform facodi.edit_cultural_path_draft_v1(path,snap,jsonb_build_array(jsonb_build_object('video_id',video,'activity','   ')));
   raise exception 'blank accepted'; exception when invalid_parameter_value then null; end;
 if facodi.get_cultural_path_review_v1(path) is distinct from snap then raise exception 'failed edit mutated draft'; end if;
 edited:=facodi.edit_cultural_path_draft_v1(path,snap,proposal);
 if edited->>'eligible' is distinct from 'false' or edited->>'published' is distinct from 'false'
    or edited#>>'{members,0,activity}' is distinct from 'New synthetic activity.'
    or edited#>>'{members,0,review_status}' is distinct from 'pending'
    or edited#>>'{members,0,position}' is distinct from '1' then raise exception 'draft edit invalid'; end if;
 begin perform facodi.edit_cultural_path_draft_v1(path,snap,proposal);
   raise exception 'stale edit accepted'; exception when sqlstate 'PT409' then null; end;
 begin perform facodi.release_reviewed_cultural_path_v1(path,edited,review,'Synthetic self review forbidden.');
   raise exception 'self release accepted'; exception when sqlstate 'PT409' then null; end;
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","app_metadata":{"role":"editor"}}',true);
 edited:=facodi.get_cultural_path_review_v1(path);
 if edited->>'eligible' is distinct from 'true' then raise exception 'independent review not eligible'; end if;
 perform facodi.release_reviewed_cultural_path_v1(path,edited,review,'Synthetic independent draft review.');
 begin perform facodi.edit_cultural_path_draft_v1(path,facodi.get_cultural_path_review_v1(path),proposal);
   raise exception 'public edit accepted'; exception when sqlstate 'PT409' then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 if has_function_privilege('anon','facodi.edit_cultural_path_draft_v1(uuid,jsonb,jsonb)','execute')
 or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
     where n.nspname='facodi_culture_private' and p.proname='edit_cultural_path_draft_v1'
       and has_function_privilege('anon',p.oid,'execute'))
 then raise exception 'anonymous edit grant'; end if;
end $$;
rollback;
