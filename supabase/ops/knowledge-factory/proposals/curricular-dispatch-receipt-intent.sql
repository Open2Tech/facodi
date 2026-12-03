-- Phase 2a proposal only. No transport, cron changes, paid calls or production deployment.
-- One private dispatch identity per UTC hour; this is not an analysis queue.
begin;
create table facodi.kf_curricular_dispatch_intents (
  slot_utc timestamptz primary key,
  request_id uuid not null unique default gen_random_uuid(),
  prepared_at timestamptz not null default clock_timestamp(),
  send_reserved_at timestamptz,
  check (slot_utc = (date_trunc('hour',slot_utc at time zone 'UTC') at time zone 'UTC')),
  check (send_reserved_at is null or send_reserved_at >= prepared_at)
);
alter table facodi.kf_curricular_dispatch_intents enable row level security;
revoke all on facodi.kf_curricular_dispatch_intents from public,anon,authenticated,service_role;

create or replace function facodi.kf_prepare_curricular_dispatch_v1()
returns jsonb language plpgsql security invoker set search_path='' as $intent$
declare
  slot timestamptz := date_trunc('hour',statement_timestamp() at time zone 'UTC') at time zone 'UTC';
  intent facodi.kf_curricular_dispatch_intents%rowtype;
begin
  insert into facodi.kf_curricular_dispatch_intents(slot_utc) values(slot)
  on conflict (slot_utc) do nothing;
  select * into strict intent from facodi.kf_curricular_dispatch_intents where slot_utc=slot;
  return jsonb_build_object('reason','prepared','request_id',intent.request_id,
    'slot_utc',intent.slot_utc,'send_reserved',intent.send_reserved_at is not null);
end $intent$;

-- Commit this reservation before the sole transport attempt. If the sender dies
-- after reserving, the acknowledgment is unknown; never reclaim to retry.
create or replace function facodi.kf_reserve_curricular_dispatch_send_v1(p_request uuid)
returns jsonb language plpgsql security invoker set search_path='' as $intent$
declare
  slot timestamptz := date_trunc('hour',statement_timestamp() at time zone 'UTC') at time zone 'UTC';
  reserved uuid;
begin
  if p_request is null then raise exception 'Missing dispatch identity'; end if;
  update facodi.kf_curricular_dispatch_intents set send_reserved_at=clock_timestamp()
  where request_id=p_request and slot_utc=slot and send_reserved_at is null
  returning request_id into reserved;
  if found then
    return jsonb_build_object('reason','send_reserved','request_id',reserved);
  end if;
  if exists(select 1 from facodi.kf_curricular_dispatch_intents where request_id=p_request and send_reserved_at is not null) then
    return jsonb_build_object('reason','already_reserved','request_id',p_request);
  end if;
  return jsonb_build_object('reason','unknown_or_expired_intent','request_id',p_request);
end $intent$;

revoke all on function facodi.kf_prepare_curricular_dispatch_v1() from public,anon,authenticated,service_role;
revoke all on function facodi.kf_reserve_curricular_dispatch_send_v1(uuid) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_prepare_curricular_dispatch_v1() to postgres;
grant execute on function facodi.kf_reserve_curricular_dispatch_send_v1(uuid) to postgres;
commit;
