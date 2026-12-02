\set ON_ERROR_STOP on
-- Run ONLY against disposable kf_rehearsal.
do $$ begin if current_database()<>'kf_rehearsal' then raise exception 'Fixture database only';end if;end $$;
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema facodi;
grant usage on schema facodi to service_role,anon,authenticated;
create table facodi.analysis_jobs(id uuid primary key,request_source text not null,job_type text not null,status text not null,lease_token uuid,input_payload jsonb not null);
grant select,insert,update on facodi.analysis_jobs to service_role;
create table facodi.fixture_control(mode text not null);
insert into facodi.fixture_control values('claimed');
grant select on facodi.fixture_control to service_role;
-- Existing claim contract stub. Real quotas/lease logic are not reimplemented.
create function facodi.kf_claim_curricular_reuse_review_v1() returns jsonb language plpgsql security invoker set search_path='' as $$
declare mode text; j uuid:=gen_random_uuid(); token uuid:=gen_random_uuid();
begin
 if not pg_try_advisory_xact_lock(391726,29) then return jsonb_build_object('reason','busy');end if;
 select c.mode into mode from facodi.fixture_control c;
 if mode='bad_claim' then return jsonb_build_object('reason','claimed','job_id',j,'lease_token',token);end if;
 if mode<>'claimed' then return jsonb_build_object('reason',mode);end if;
 insert into facodi.analysis_jobs values(j,'kf_curricular_reuse_ai_v1','match_video_to_curriculum','running',token,'{}');
 return jsonb_build_object('reason','claimed','job_id',j,'lease_token',token,'candidate',jsonb_build_object('id','fixture'));
end $$;
revoke all on function facodi.kf_claim_curricular_reuse_review_v1() from public;
grant execute on function facodi.kf_claim_curricular_reuse_review_v1() to service_role;
\ir curricular-dispatch-receipt-proposal.sql
create function facodi.assert_true(ok boolean,msg text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',msg;end if;raise notice 'PASS: %',msg;end$$;
set role service_role;
do $$
declare r uuid:='00000000-0000-4000-8000-000000000001'; a jsonb;b jsonb;
begin
 a:=facodi.kf_claim_curricular_reuse_review_correlated_v1(r);
 perform facodi.assert_true(a->>'reason'='claimed' and a->>'request_id'=r::text and a ? 'lease_token','first claim carries identity and lease');
 b:=facodi.kf_claim_curricular_reuse_review_correlated_v1(r);
 perform facodi.assert_true(b->>'reason'='already_dispatched' and b->>'job_id'=a->>'job_id' and not(b ? 'lease_token') and not(b ? 'candidate'),'same request cannot run twice');
 perform facodi.assert_true((select count(*)=1 from facodi.analysis_jobs),'exactly one job');
 b:=facodi.kf_read_curricular_dispatch_receipt_v1(r);
 perform facodi.assert_true(b->>'job_status'='running' and not(b ? 'lease_token'),'lost response reconciles to exact running job');
 update facodi.analysis_jobs set status='needs_review',lease_token=null where id=(a->>'job_id')::uuid;
 perform facodi.assert_true(facodi.kf_read_curricular_dispatch_receipt_v1(r)->>'job_status'='needs_review','completed result remains correlated');
 perform facodi.assert_true(facodi.kf_read_curricular_dispatch_receipt_v1('00000000-0000-4000-8000-000000000002')->>'reason'='unknown_acknowledgment','missing receipt is unknown not failed');
 update facodi.analysis_jobs set input_payload='{}' where id=(a->>'job_id')::uuid;
 perform facodi.assert_true(facodi.kf_read_curricular_dispatch_receipt_v1(r)->>'reason'='receipt_identity_mismatch','mismatched receipt fails closed');
end $$;
reset role;
update facodi.fixture_control set mode='daily_limit';
set role service_role;
do $$declare r uuid:='00000000-0000-4000-8000-000000000003';begin
 perform facodi.assert_true(facodi.kf_claim_curricular_reuse_review_correlated_v1(r)->>'reason'='daily_limit','quota disposition preserved');
 perform facodi.assert_true(facodi.kf_claim_curricular_reuse_review_correlated_v1(r)->>'reason'='already_dispatched','quota receipt blocks same request replay');
 perform facodi.assert_true((select count(*)=1 from facodi.analysis_jobs),'no extra job on quota');
end$$;
reset role;
update facodi.fixture_control set mode='bad_claim';
set role service_role;
do $$declare r uuid:='00000000-0000-4000-8000-000000000004';begin
 begin perform facodi.kf_claim_curricular_reuse_review_correlated_v1(r);raise exception 'fixture_expected_failure';exception when others then if sqlerrm='fixture_expected_failure' then raise;end if;end;
 perform facodi.assert_true(facodi.kf_read_curricular_dispatch_receipt_v1(r)->>'reason'='unknown_acknowledgment','invalid claim cannot create receipt');
end$$;
reset role;
select facodi.assert_true(not has_function_privilege('anon','facodi.kf_claim_curricular_reuse_review_correlated_v1(uuid)','EXECUTE') and not has_function_privilege('authenticated','facodi.kf_read_curricular_dispatch_receipt_v1(uuid)','EXECUTE') and not has_table_privilege('authenticated','facodi.kf_curricular_dispatch_receipts','SELECT'),'learner ACL denied');
\if :{?keep_fixture}
  \echo 'Keeping disposable fixture for independent-session checks'
\else
-- No rollback of existing jobs; drop only proposal objects in disposable fixture.
drop function facodi.kf_read_curricular_dispatch_receipt_v1(uuid);
drop function facodi.kf_claim_curricular_reuse_review_correlated_v1(uuid);
drop table facodi.kf_curricular_dispatch_receipts;
select facodi.assert_true(to_regprocedure('facodi.kf_claim_curricular_reuse_review_v1()') is not null and (select count(*)=1 from facodi.analysis_jobs),'rollback preserves original queue');
\endif
