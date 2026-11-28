
-- Narrow editorial RPCs. No direct client access to the private receipt/authorization tables.
create or replace function facodi.kf_editor_live_role_v1() returns text
language sql stable security definer set search_path='' as $$
 select case when u.raw_app_meta_data->>'role' in ('editor','admin') and u.raw_app_meta_data->>'role'=auth.jwt()->'app_metadata'->>'role' then u.raw_app_meta_data->>'role' else null end
 from auth.users u where u.id=auth.uid() and (u.banned_until is null or u.banned_until<=now()) and u.deleted_at is null
$$;
revoke all on function facodi.kf_editor_live_role_v1() from public,anon,authenticated,service_role;
create or replace function facodi.kf_list_curation_editorial_v1()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_role text:=facodi.kf_editor_live_role_v1(); result jsonb;
begin
 if v_role is null then raise exception 'Editorial role required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.receipt_id),'[]'::jsonb) into result from (
 select r.id receipt_id,r.source_task_id mission_id,r.status,r.created_at,encode(sha256(convert_to(r.payload::text,'UTF8')),'hex') version,
 u.title unit_title,u.code unit_code,c.slug course_slug,o.title resource_title,o.source_url,o.language,
 r.payload->>'decision' decision,r.payload->>'editorial_decision' editorial_decision,
 r.payload->'review'->>'evidence' review_note,r.payload->'review'->>'syllabus_url' syllabus_url,
 r.payload->'review'->>'odoo_order_id' order_id,r.payload->'review'->'passed_qc_ids' qc_ids,
 coalesce(r.payload->'review'->>'reviewer_user_id'=auth.uid()::text,false) own_review,
 coalesce(a.revoked_at is null and a.expires_at>now() and a.payload_hash=encode(sha256(convert_to(r.payload::text,'UTF8')),'hex'),false) authorized,
 a.expires_at, v_role='admin' can_authorize,
 coalesce(r.payload->'review'->>'reviewer_user_id'<>auth.uid()::text,false) distinct_reviewer
 from facodi.kf_bridge_receipts r
 join facodi.curricular_units u on u.id::text=r.payload->>'unit_id'
 join facodi.courses c on c.id=u.course_id
 join facodi.learning_objects o on o.id::text=r.payload->>'resource_id'
 left join facodi.kf_release_authorizations a on a.receipt_id=r.id
 where r.payload->>'contract'='curation_association.v1'
 order by r.created_at desc,r.id limit 100
 ) q;
 return result;
end $$;
revoke all on function facodi.kf_list_curation_editorial_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_list_curation_editorial_v1() to authenticated;

create or replace function facodi.kf_record_curation_editorial_v1(p_receipt uuid,p_version text,p_decision text,p_evidence text,p_syllabus_url text,p_order_id text,p_qc_ids jsonb,p_attested boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r facodi.kf_bridge_receipts%rowtype; actor uuid:=auth.uid(); v_role text:=facodi.kf_editor_live_role_v1(); review jsonb;
begin
 if actor is null or v_role is null then raise exception 'Editorial role required' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('pass','revision_required','reject') or length(btrim(coalesce(p_evidence,''))) not between 80 and 4000 then raise exception 'Invalid decision or evidence' using errcode='22023';end if;
 select * into r from facodi.kf_bridge_receipts where id=p_receipt and payload->>'contract'='curation_association.v1' for update;
 if not found or r.status<>'received' or p_version is distinct from encode(sha256(convert_to(r.payload::text,'UTF8')),'hex') then raise exception 'Receipt unavailable or version changed' using errcode='40001';end if;
 if exists(select 1 from facodi.kf_release_authorizations where receipt_id=r.id) then raise exception 'Existing authorization requires administrative resolution' using errcode='22023';end if;
 review:=jsonb_build_object('reviewer_user_id',actor,'reviewer',actor::text,'evidence',btrim(p_evidence),'reviewed_at',clock_timestamp(),'review_scope','facodi_editorial_not_institutional');
 if p_decision='pass' then
   if p_attested is distinct from true or coalesce(p_syllabus_url,'') !~ '^https://[^[:space:]<>]{5,990}$' or coalesce(p_order_id,'') !~ '^[1-9][0-9]{0,8}$' or jsonb_typeof(p_qc_ids) is distinct from 'array' then raise exception 'Current syllabus, order, quality checks and attestation required' using errcode='22023';end if;
   if jsonb_array_length(p_qc_ids)<>4 or (select count(distinct x) from jsonb_array_elements(p_qc_ids) x where jsonb_typeof(x)='number' and x::text ~ '^[1-9][0-9]{0,8}$')<>4 then raise exception 'Four distinct native quality check IDs required' using errcode='22023';end if;
   review:=review||jsonb_build_object('curriculum_current_verified',true,'independent_review_passed',true,'reference_rights_verified',true,'fit','supplementary','syllabus_url',p_syllabus_url,'odoo_order_id',p_order_id,'passed_qc_ids',p_qc_ids);
 end if;
 update facodi.kf_bridge_receipts set status=case p_decision when 'pass' then 'reviewed' when 'reject' then 'rejected' else 'received' end,
 payload=payload||jsonb_build_object('review',review,'decision',p_decision,'editorial_decision',case when p_decision='pass' then 'pass' when p_decision='reject' then 'reject' else 'pending' end,'release_mode','scheduled') where id=r.id;
 return jsonb_build_object('ok',true,'decision',p_decision);
end $$;
revoke all on function facodi.kf_record_curation_editorial_v1(uuid,text,text,text,text,text,jsonb,boolean) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_record_curation_editorial_v1(uuid,text,text,text,text,text,jsonb,boolean) to authenticated;

create or replace function facodi.kf_authorize_curation_editorial_v1(p_receipt uuid,p_version text,p_confirm boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r facodi.kf_bridge_receipts%rowtype; actor uuid:=auth.uid(); reviewer uuid; new_payload jsonb; expires timestamptz:=now()+interval '48 hours';
begin
 if actor is null or facodi.kf_editor_live_role_v1() is distinct from 'admin' then raise exception 'Administrator role required' using errcode='42501';end if;
 if p_confirm is distinct from true then raise exception 'Explicit confirmation required' using errcode='22023';end if;
 select * into r from facodi.kf_bridge_receipts where id=p_receipt and payload->>'contract'='curation_association.v1' for update;
 if not found or r.status<>'reviewed' or r.payload->>'decision' is distinct from 'pass' or r.payload->>'editorial_decision' is distinct from 'pass' or p_version is distinct from encode(sha256(convert_to(r.payload::text,'UTF8')),'hex') then raise exception 'Receipt unavailable or version changed' using errcode='40001';end if;
 if not pg_input_is_valid(coalesce(r.payload->'review'->>'reviewer_user_id',''),'uuid') then raise exception 'Authenticated review required' using errcode='22023';end if;
 reviewer:=(r.payload->'review'->>'reviewer_user_id')::uuid;
 if reviewer=actor or not exists(select 1 from auth.users u where u.id=reviewer and u.raw_app_meta_data->>'role' in ('editor','admin') and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then raise exception 'A distinct active editorial reviewer is required' using errcode='42501';end if;
 if exists(select 1 from facodi.kf_release_authorizations a where a.receipt_id=r.id and a.revoked_at is null and a.expires_at>now()) then raise exception 'Authorization already active' using errcode='22023';end if;
 new_payload:=r.payload||jsonb_build_object('release_authorization','editorial_admin','release_mode','scheduled','authorized_by',actor,'authorization_recorded_at',clock_timestamp());
 update facodi.kf_bridge_receipts set payload=new_payload where id=r.id;
 insert into facodi.kf_release_authorizations(receipt_id,payload_hash,authorized_at,expires_at,revoked_at) values(r.id,encode(sha256(convert_to(new_payload::text,'UTF8')),'hex'),now(),expires,null)
 on conflict(receipt_id) do update set payload_hash=excluded.payload_hash,authorized_at=excluded.authorized_at,expires_at=excluded.expires_at,revoked_at=null;
 return jsonb_build_object('ok',true,'expires_at',expires,'queued',true);
end $$;
revoke all on function facodi.kf_authorize_curation_editorial_v1(uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_authorize_curation_editorial_v1(uuid,text,boolean) to authenticated;

create or replace function facodi.kf_revoke_curation_editorial_v1(p_receipt uuid,p_version text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r facodi.kf_bridge_receipts%rowtype;
begin
 if auth.uid() is null or facodi.kf_editor_live_role_v1() is distinct from 'admin' then raise exception 'Administrator role required' using errcode='42501';end if;
 select * into r from facodi.kf_bridge_receipts where id=p_receipt and payload->>'contract'='curation_association.v1' for update;
 if not found or r.status<>'reviewed' or p_version is distinct from encode(sha256(convert_to(r.payload::text,'UTF8')),'hex') then raise exception 'Receipt unavailable or version changed' using errcode='40001';end if;
 update facodi.kf_release_authorizations set revoked_at=now() where receipt_id=r.id and revoked_at is null;
 if not found then raise exception 'No active authorization' using errcode='22023';end if;
 return jsonb_build_object('ok',true,'revoked',true);
end $$;
revoke all on function facodi.kf_revoke_curation_editorial_v1(uuid,text) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_revoke_curation_editorial_v1(uuid,text) to authenticated;

