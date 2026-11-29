create or replace function facodi.kf_pull_reference_delivery_v1() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare k text; db text; headers extensions.http_header[]; resp extensions.http_response; ref jsonb; mos jsonb; mo jsonb; checks jsonb; works jsonb; tid integer; oid integer; tag text; n integer;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('facodi.kf_pull_reference_delivery_v1',0)) then return jsonb_build_object('ok',true,'reason','busy');end if;
 select m into ref from jsonb_array_elements(facodi.kf_reference_delivery_manifest_v1()) m
 join facodi.kf_bridge_receipts b on b.id::text=m->>'receipt_id' where b.status='received' order by b.created_at,b.id limit 1;
 if ref is null then return jsonb_build_object('ok',true,'reason','empty');end if;
 tid:=(ref->>'task_id')::integer;
 tag:='KF-REFERENCE-DELIVERY-v1: '||(ref->>'receipt_id')||' · '||(ref->>'digest');
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
 if k is null or length(k)<20 then return jsonb_build_object('ok',false,'reason','credential_unavailable');end if;
 headers:=array[extensions.http_header('Authorization','bearer '||k)];
 select decrypted_secret into db from vault.decrypted_secrets where name='facodi_kf_odoo_database';
 if db is not null and db~'^[a-zA-Z0-9_-]{1,100}$' then headers:=headers||extensions.http_header('X-Odoo-Database',db);end if;
 perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','5000');
 select * into resp from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/mrp.production/search_read',headers,'application/json',jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('company_id','=',1),jsonb_build_array('project_id','=',1),jsonb_build_array('origin','=','KF-MISSION-'||tid),jsonb_build_array('product_id.default_code','=','KF-REFERENCE'),jsonb_build_array('bom_id.code','=','KF-BOM-REFERENCE'),jsonb_build_array('state','=','done')),'fields',jsonb_build_array('id','state','origin','product_qty','workorder_ids'),'limit',2)::text)::extensions.http_request);
 if resp.status<>200 then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',false,'reason','order_http','status',resp.status);end if;
 if length(resp.content)>20000 then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',false,'reason','oversize_order');end if;
 mos:=resp.content::jsonb;
 if jsonb_typeof(mos) is distinct from 'array' or jsonb_array_length(mos)<>1 then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',true,'reason','awaiting_native_closure');end if;
 mo:=mos->0;
 if mo->>'state' is distinct from 'done' or mo->>'origin' is distinct from 'KF-MISSION-'||tid or (mo->>'product_qty')::numeric<>1 or jsonb_typeof(mo->'workorder_ids') is distinct from 'array' or jsonb_array_length(mo->'workorder_ids')<>3 then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',true,'reason','order_scope_mismatch');end if;
 oid:=(mo->>'id')::integer;
 select * into resp from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/quality.check/search_read',headers,'application/json',jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('production_id','=',oid)),'fields',jsonb_build_array('id','quality_state','note','workorder_id','point_id'),'limit',4)::text)::extensions.http_request);
 if resp.status<>200 then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',false,'reason','quality_http','status',resp.status);end if;
 if length(resp.content)>40000 then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',false,'reason','oversize_quality');end if;
 checks:=resp.content::jsonb;
 if jsonb_typeof(checks) is distinct from 'array' or jsonb_array_length(checks)<>3 or (select count(distinct c->'point_id'->>0) from jsonb_array_elements(checks) c where c->>'quality_state'='pass' and c->'point_id'->>0 in ('43','44','45') and position(tag in coalesce(c->>'note',''))>0 and mo->'workorder_ids' @> jsonb_build_array((c->'workorder_id'->>0)::integer))<>3 then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',true,'reason','quality_not_reconciled');end if;
 select * into resp from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/mrp.workorder/search_read',headers,'application/json',jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('production_id','=',oid)),'fields',jsonb_build_array('id','state','operation_id'),'limit',4)::text)::extensions.http_request);
 perform extensions.http_reset_curlopt();
 if resp.status<>200 then return jsonb_build_object('ok',false,'reason','workorder_http','status',resp.status);end if;
 if length(resp.content)>20000 then return jsonb_build_object('ok',false,'reason','oversize_workorders');end if;
 works:=resp.content::jsonb;
 if jsonb_typeof(works) is distinct from 'array' or jsonb_array_length(works)<>3 or (select count(distinct w->'operation_id'->>0) from jsonb_array_elements(works) w where w->>'state'='done' and w->'operation_id'->>0 in ('43','44','45') and mo->'workorder_ids' @> jsonb_build_array((w->>'id')::integer))<>3 then return jsonb_build_object('ok',true,'reason','workorders_not_reconciled');end if;
 update facodi.kf_bridge_receipts b set status='applied' where b.id::text=ref->>'receipt_id' and b.status='received' and encode(sha256(convert_to(b.payload::text,'UTF8')),'hex')=ref->>'digest';
 get diagnostics n=row_count;
 return jsonb_build_object('ok',true,'reason',case when n=1 then 'receipt_reconciled' else 'unchanged' end,'task_id',tid,'order_id',oid,'receipt_id',ref->>'receipt_id','operations_done',3,'quality_pass',3);
exception when others then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',false,'reason','reference_outbox_error','sqlstate',SQLSTATE);
end $$;
revoke all on function facodi.kf_pull_reference_delivery_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_pull_reference_delivery_v1() to postgres;

