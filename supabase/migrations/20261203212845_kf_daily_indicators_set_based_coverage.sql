SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
-- Preserve the existing indicator contract; aggregate covered units and playlist flags once.
CREATE OR REPLACE FUNCTION facodi.kf_capture_daily_indicators_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare stamp timestamptz:=clock_timestamp(); day date:=(stamp at time zone 'UTC')::date; review jsonb; saved facodi.kf_daily_indicators%rowtype;
begin
 if not pg_try_advisory_xact_lock(391726,32) then return jsonb_build_object('reason','busy');end if;
 review:=facodi.kf_curricular_reuse_review_metrics_v1();
 with eligible_units as materialized (
select u.id,c.id course_id,u.learning_object_id from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where u.published and u.status='active' and c.published and c.status='active'
), coverage as materialized (
select r.parent_object_id, true covered, bool_or(o.object_type='playlist') has_playlist
from eligible_units u join facodi.learning_object_relations r on r.parent_object_id=u.learning_object_id join facodi.learning_objects o on o.id=r.child_object_id
where r.relation_type='contains' and o.published and o.status in ('active','published') and o.object_type in ('playlist','module','document','external_resource','video')
group by r.parent_object_id
), units as materialized (
select u.id,u.course_id,coalesce(x.covered,false) covered,coalesce(x.has_playlist,false) has_playlist from eligible_units u left join coverage x on x.parent_object_id=u.learning_object_id
)
 insert into facodi.kf_daily_indicators(observation_day,observed_at,courses,units,covered,with_playlist,reviewed,released,automatically_released,mirror_channels,mirror_slides)
 select day,stamp,count(distinct course_id),count(*),count(*) filter(where covered),count(*) filter(where has_playlist),(review->>'assessed')::integer,(review->>'released')::integer,(review->>'automatically_released')::integer,
 (select count(*) from facodi.kf_odoo_mirror_channels_v1 d join facodi.kf_odoo_mirror_state m on m.external_id=d.external_id and m.active and m.released),
 (select count(*) from facodi.kf_odoo_mirror_slides_v1 d join facodi.kf_odoo_mirror_state m on m.external_id=d.external_id and m.active)
 from units
 on conflict(observation_day) do update set observed_at=excluded.observed_at,courses=excluded.courses,units=excluded.units,covered=excluded.covered,with_playlist=excluded.with_playlist,reviewed=excluded.reviewed,released=excluded.released,automatically_released=excluded.automatically_released,mirror_channels=excluded.mirror_channels,mirror_slides=excluded.mirror_slides where kf_daily_indicators.observed_at<=excluded.observed_at
 returning * into saved;
 return jsonb_build_object('reason','observed','observation',to_jsonb(saved));
end $function$;
