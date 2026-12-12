-- Disposable fixture only. Run after the original path-tests.sql (which rolls back).
-- The original fixture has a released Tube O2 member and a draft path.
begin;
-- Represent a separately ingested native reference using a synthetic fixture.
update facodi.learning_objects set source_type='youtube',
 metadata=metadata||'{"culture_release_contract":"owner_authorized_reference_v1","publication_scope":"original_youtube_reference"}'
 where id='10000000-0000-4000-8000-000000000001';
update facodi.external_sources set metadata=(metadata-'culture_release_receipt_v1')||
 jsonb_build_object('origin','public_web_editorial_curation','culture_owner_authorization_v1',metadata->'culture_release_receipt_v1')
 where learning_object_id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","app_metadata":{"role":"editor"}}',true);
do $$ declare snap jsonb; begin
 snap:=facodi.get_cultural_path_review_v1('50000000-0000-4000-8000-000000000001');
 if snap->>'eligible' is distinct from 'true' then raise exception 'native owner-authorized member not eligible'; end if;
end $$;
reset role;
-- Reject provider-origin mismatch, even with a matching receipt.
update facodi.external_sources set metadata=jsonb_set(metadata,'{origin}','"tube-o2"')
 where learning_object_id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 if facodi.get_cultural_path_review_v1('50000000-0000-4000-8000-000000000001')->>'eligible' is distinct from 'false'
 then raise exception 'mismatched provider accepted'; end if;
end $$;
reset role;
update facodi.external_sources set metadata=jsonb_set(metadata,'{origin}','"public_web_editorial_curation"')
 where learning_object_id='10000000-0000-4000-8000-000000000001';
-- Reject extra provenance even when only one source has the correct origin.
insert into facodi.external_sources(id,learning_object_id,metadata)
 values('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001',
 '{"culture_batch":"culture-pilot-v1","origin":"tube-o2"}');
set local role authenticated;
do $$ begin
 if facodi.get_cultural_path_review_v1('50000000-0000-4000-8000-000000000001')->>'eligible' is distinct from 'false'
 then raise exception 'ambiguous provenance accepted'; end if;
end $$;
reset role;
delete from facodi.external_sources where id='40000000-0000-4000-8000-000000000002';
update facodi.external_sources set metadata=jsonb_set(metadata,'{culture_owner_authorization_v1,youtube_id}','"WRONG_ID000"')
 where learning_object_id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 if facodi.get_cultural_path_review_v1('50000000-0000-4000-8000-000000000001')->>'eligible' is distinct from 'false'
 then raise exception 'mismatched receipt accepted'; end if;
end $$;
reset role;
update facodi.external_sources set metadata=jsonb_set(metadata,'{culture_owner_authorization_v1,youtube_id}','"TEST_ONLY01"')
 where learning_object_id='10000000-0000-4000-8000-000000000001';
update facodi.external_sources set metadata=metadata||'{"culture_withdrawal_receipt_v1":{"id":"fixture"}}'
 where learning_object_id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 if facodi.get_cultural_path_review_v1('50000000-0000-4000-8000-000000000001')->>'eligible' is distinct from 'false'
 then raise exception 'withdrawn reference accepted'; end if;
end $$;
reset role;
update facodi.external_sources set metadata=metadata-'culture_withdrawal_receipt_v1'
 where learning_object_id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ declare snap jsonb; receipt uuid; begin
 snap:=facodi.get_cultural_path_review_v1('50000000-0000-4000-8000-000000000001');
 if snap->>'eligible' is distinct from 'true' then raise exception 'native reference not eligible after restoring fixture'; end if;
 receipt:=facodi.release_reviewed_cultural_path_v1('50000000-0000-4000-8000-000000000001',snap,
 '{"order_checked":true,"activities_checked":true,"scope_checked":true,"independent_review_attested":true}',
 'Synthetic independent native reference review.');
 if receipt is null then raise exception 'native path release failed'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id='50000000-0000-4000-8000-000000000001')
 then raise exception 'released native path not visible'; end if;
end $$;
rollback;
