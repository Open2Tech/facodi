CREATE OR REPLACE FUNCTION facodi.kf_reference_delivery_manifest_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
select coalesce(jsonb_agg(x.m order by x.task_id),'[]'::jsonb) from (
 select b.source_task_id task_id,jsonb_build_object('contract','reference_delivery.v1','scope','original_link_only','task_id',b.source_task_id,'receipt_id',b.id,'digest',encode(sha256(convert_to(b.payload::text,'UTF8')),'hex'),
 'source_id',o.source_id,'unit_code',u.code,'relation_id',r.id,'author',b.payload->>'author','context',b.payload->>'context','source_status',200,'full_content_reviewed',false,'catalog_change',false) m
 from facodi.kf_bridge_receipts b join facodi.learning_object_relations r on r.id::text=b.payload->>'relation_id' and r.relation_type='contains'
 join facodi.learning_objects o on o.id=r.child_object_id and o.id::text=b.payload->>'object_id'
 join facodi.curricular_units u on u.learning_object_id=r.parent_object_id and u.id::text=b.payload->>'unit_id'
 join facodi.courses c on c.id=u.course_id join facodi.learning_objects parent on parent.id=u.learning_object_id
 where b.status='received' and b.payload->>'contract'='reference_delivery.v1' and b.payload->>'scope'='original_link_only'
 and b.event_key='kf:reference-delivery:v1:'||r.id::text and b.payload->>'source_status'='200' and b.payload->>'review_scope'='title_and_channel_only'
 and b.payload->'full_content_reviewed'='false'::jsonb and b.payload->'rehosting_authorized'='false'::jsonb and b.payload->'institutional_approval'='false'::jsonb and b.payload->'catalog_change'='false'::jsonb
 and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only'
 and o.object_type='video' and o.published and o.status='active' and o.source_id~'^[A-Za-z0-9_-]{11}$' and o.source_id=b.payload->>'source_id' and o.source_url='https://www.youtube.com/watch?v='||o.source_id and o.source_url=b.payload->>'url' and o.title=b.payload->>'title'
 and u.published and u.status='active' and u.code=b.payload->>'unit_code' and c.slug=b.payload->>'course_slug' and c.published and c.status='active' and parent.published and parent.status='active'
 and length(btrim(coalesce(b.payload->>'context',''))) between 40 and 1000 and length(btrim(coalesce(b.payload->>'author',''))) between 1 and 250
 and (select count(*) from facodi.learning_objects z where z.source_id=o.source_id or z.source_url=o.source_url)=1
 order by b.source_task_id limit 20
) x;
$function$
;
