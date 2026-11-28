CREATE OR REPLACE FUNCTION facodi.kf_record_curation_editorial_v1(p_receipt uuid, p_version text, p_decision text, p_evidence text, p_syllabus_url text, p_order_id text, p_qc_ids jsonb, p_attested boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r facodi.kf_bridge_receipts%rowtype; actor uuid:=auth.uid(); v_role text:=facodi.kf_editor_live_role_v1(); review jsonb;
begin
 if actor is null or v_role is null then raise exception 'Editorial role required' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('pass','revision_required','reject') or length(btrim(coalesce(p_evidence,''))) not between 80 and 4000 then raise exception 'Invalid decision or evidence' using errcode='22023';end if;
 select * into r from facodi.kf_bridge_receipts where id=p_receipt and payload->>'contract'='curation_association.v1' for update;
 if not found or r.status not in ('received','reviewed') or p_version is distinct from encode(sha256(convert_to(r.payload::text,'UTF8')),'hex') then raise exception 'Receipt unavailable or version changed' using errcode='40001';end if;
 if r.status='reviewed' and (p_decision<>'revision_required' or (v_role<>'admin' and r.payload->'review'->>'reviewer_user_id' is distinct from actor::text)) then raise exception 'Only the reviewer or an administrator may reopen this review' using errcode='42501';end if;
 if exists(select 1 from facodi.kf_release_authorizations where receipt_id=r.id and revoked_at is null and expires_at>now()) then raise exception 'Revoke active authorization before revision' using errcode='22023';end if;
 if jsonb_array_length(coalesce(r.payload->'editorial_history','[]'::jsonb))>=50 then raise exception 'Review history limit reached; administrative resolution required' using errcode='22023';end if;
 review:=jsonb_build_object('reviewer_user_id',actor,'reviewer',actor::text,'evidence',btrim(p_evidence),'reviewed_at',clock_timestamp(),'review_scope','facodi_editorial_not_institutional');
 if p_decision='pass' then
   if p_attested is distinct from true or coalesce(p_syllabus_url,'') !~ '^https://[^[:space:]<>]{5,990}$' or coalesce(p_order_id,'') !~ '^[1-9][0-9]{0,8}$' or jsonb_typeof(p_qc_ids) is distinct from 'array' then raise exception 'Current syllabus, order, quality checks and attestation required' using errcode='22023';end if;
   if jsonb_array_length(p_qc_ids)<>4 or (select count(distinct x) from jsonb_array_elements(p_qc_ids) x where jsonb_typeof(x)='number' and x::text ~ '^[1-9][0-9]{0,8}$')<>4 then raise exception 'Four distinct native quality check IDs required' using errcode='22023';end if;
   review:=review||jsonb_build_object('curriculum_current_verified',true,'independent_review_passed',true,'reference_rights_verified',true,'fit','supplementary','syllabus_url',p_syllabus_url,'odoo_order_id',p_order_id,'passed_qc_ids',p_qc_ids);
 end if;
 update facodi.kf_bridge_receipts set status=case p_decision when 'pass' then 'reviewed' when 'reject' then 'rejected' else 'received' end,
 payload=(payload-array['release_authorization','authorized_by','authorization_recorded_at'])||jsonb_build_object('editorial_history',coalesce(payload->'editorial_history','[]'::jsonb)||case when jsonb_typeof(payload->'review')='object' then jsonb_build_array(jsonb_build_object('review',payload->'review','decision',payload->>'decision','editorial_decision',payload->>'editorial_decision','authorization',(select jsonb_build_object('authorized_by',payload->>'authorized_by','payload_hash',a.payload_hash,'authorized_at',a.authorized_at,'expires_at',a.expires_at,'revoked_at',a.revoked_at) from facodi.kf_release_authorizations a where a.receipt_id=r.id),'superseded_at',clock_timestamp())) else '[]'::jsonb end,'review',review,'decision',p_decision,'editorial_decision',case when p_decision='pass' then 'pass' when p_decision='reject' then 'reject' else 'pending' end,'release_mode','scheduled') where id=r.id;
 return jsonb_build_object('ok',true,'decision',p_decision);
end $function$
;
CREATE OR REPLACE FUNCTION facodi.kf_list_curation_editorial_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 (r.status='reviewed' and (v_role='admin' or coalesce(r.payload->'review'->>'reviewer_user_id'=auth.uid()::text,false)) and not coalesce(a.revoked_at is null and a.expires_at>now(),false)) can_reopen,
 jsonb_array_length(coalesce(r.payload->'editorial_history','[]'::jsonb)) review_history_count,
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
end $function$
;

