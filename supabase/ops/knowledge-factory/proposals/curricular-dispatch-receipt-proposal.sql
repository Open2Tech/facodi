-- Proposal only: do not auto-apply or deploy during provider instability.
-- Requires the existing v1 claim RPC and analysis_jobs. No worker/cron replacement.
begin;
create table facodi.kf_curricular_dispatch_receipts (
  request_id uuid primary key,
  observed_at timestamptz not null default clock_timestamp(),
  disposition text not null check (disposition in ('claimed','busy','running','daily_limit','empty')),
  job_id uuid unique,
  check ((disposition='claimed') = (job_id is not null))
);
alter table facodi.kf_curricular_dispatch_receipts enable row level security;
revoke all on facodi.kf_curricular_dispatch_receipts from public,anon,authenticated,service_role;
grant select,insert on facodi.kf_curricular_dispatch_receipts to service_role;
-- Existing Supabase service_role bypasses RLS; no learner policy.
create or replace function facodi.kf_claim_curricular_reuse_review_correlated_v1(p_request uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare receipt facodi.kf_curricular_dispatch_receipts%rowtype; claim jsonb; reason text; job uuid;
begin
 if p_request is null then raise exception 'Missing dispatch identity'; end if;
 -- Same lock as the existing claim; no parallel reservations or additional capacity.
 if not pg_try_advisory_xact_lock(391726,29) then
   return jsonb_build_object('reason','busy','request_id',p_request);
 end if;
 select * into receipt from facodi.kf_curricular_dispatch_receipts where request_id=p_request;
 if found then
   -- Never return a lease or candidate to a repeated delivery.
   return jsonb_build_object('reason','already_dispatched','request_id',p_request,
     'disposition',receipt.disposition,'job_id',receipt.job_id);
 end if;
 claim:=facodi.kf_claim_curricular_reuse_review_v1();
 reason:=claim->>'reason';
 if reason is null or reason not in ('claimed','busy','running','daily_limit','empty') then
   raise exception 'Unexpected claim result';
 end if;
 if reason='claimed' then
   job:=(claim->>'job_id')::uuid;
   if job is null or nullif(claim->>'lease_token','') is null then raise exception 'Missing claim identity'; end if;
   update facodi.analysis_jobs set input_payload=input_payload||jsonb_build_object('dispatch_request_id',p_request::text)
   where id=job and request_source='kf_curricular_reuse_ai_v1' and job_type='match_video_to_curriculum'
     and status='running' and lease_token=(claim->>'lease_token')::uuid
     and input_payload->>'dispatch_request_id' is null;
   if not found then raise exception 'Claim identity mismatch'; end if;
 end if;
 insert into facodi.kf_curricular_dispatch_receipts(request_id,disposition,job_id)
 values(p_request,reason,job);
 return claim||jsonb_build_object('request_id',p_request);
end $$;
revoke all on function facodi.kf_claim_curricular_reuse_review_correlated_v1(uuid) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_claim_curricular_reuse_review_correlated_v1(uuid) to service_role,postgres;
create or replace function facodi.kf_read_curricular_dispatch_receipt_v1(p_request uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare receipt facodi.kf_curricular_dispatch_receipts%rowtype; job_status text;
begin
 if p_request is null then raise exception 'Missing dispatch identity'; end if;
 select * into receipt from facodi.kf_curricular_dispatch_receipts where request_id=p_request;
 if not found then return jsonb_build_object('reason','unknown_acknowledgment','request_id',p_request); end if;
 if receipt.disposition='claimed' then
   select status into job_status from facodi.analysis_jobs where id=receipt.job_id
     and request_source='kf_curricular_reuse_ai_v1' and job_type='match_video_to_curriculum'
     and input_payload->>'dispatch_request_id'=p_request::text;
   if not found then return jsonb_build_object('reason','receipt_identity_mismatch','request_id',p_request); end if;
 end if;
 return jsonb_build_object('reason','receipt_found','request_id',p_request,
   'disposition',receipt.disposition,'job_id',receipt.job_id,'job_status',job_status,
   'observed_at',receipt.observed_at);
end $$;
revoke all on function facodi.kf_read_curricular_dispatch_receipt_v1(uuid) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_read_curricular_dispatch_receipt_v1(uuid) to postgres,service_role;
commit;
