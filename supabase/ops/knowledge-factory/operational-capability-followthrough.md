# Operational capability follow-through — 2026-11-29

## Reference staging, not capacity override

Action 1185 previous SHA 837a3c5a14912bd352a78248834ffe08765a0eb7023f426f701b30ea662e8937; applied SHA c4447ed100819a3fb34fd8626103d7acbfce2b26a1f55c9c5d116c910931b9ab, exact readback verified.

Replace only the admission predicate with:

```python
    # KF-REFERENCE-ADMISSION-v2: stage one verified candidate independently of manufacturing capacity; dispatcher retains both caps.
    pending_reference = Task.search_count(central+[('stage_id','in',[15,16,17,18,19,21])])
    auto_today = Task.with_context(active_test=False).search_count(central+[('description','ilike','KF-REFERENCE-AUTO-v1: '),('create_date','>=',today+' 00:00:00')])
    if not pending_reference and not auto_today:
```

Previously the predicate additionally required available MO capacity and counted all manually created reference missions that day. Stage one automatic mission per UTC day, at most one pending reference, preserving source identity, scope checks and per-relation deduplication. Display existing daily/open manufacturing counts, pending count and automatic admissions in Control Tower; native dispatcher 1181 unchanged SHA 9972fe7cba3481615ee7a7f2b38a7646fd5fd06b1a58b35645e47237320fc26b (2 new MOs/day, 6 open). No bypass, new cron, or artificial QC. Roll back by restoring the former predicate and summary using exact current hash; preserve mission/receipt.

Actual snapshot HTTP200 automatically created task135 for existing public UC16851156, relation ba77f54b-3135-403e-84b7-709342dcb8a6. Existing outbox returned receipt_prepared; receipt 0c40f284-a205-4080-bd37-590c6c1a075a, hash aeddc083d6976f36d25734d8a09b9b90b04aaa3656741deaaf2f80c6c40649d2, stage15 to stage16 after snapshot HTTP200. Replay returned awaiting_mission and awaiting_native_closure, second snapshot HTTP200, only tasks134/135, no MO for task135, received receipt not applied. Daily MO capacity exhausted; native manufacture/closure and report await actual capacity. Triggers were invoked by operator for acceptance; not a claim of unattended full cycle.

## Authenticated progress acceptance

Rollback-only SQL verifies two synthetic users under authenticated role with JWT claims, no persisted fixtures. Community PT/EN start, complete, reopen, unmark; editorial playlist aggregation; IFES course aggregation; isolation of reads, aggregates, cross-user insert rejection and update denial. 10/10 passed. Existing auth trigger writes only profile; no actual student account used. This is backend authenticated contract coverage, not browser login/session/UI E2E. No new policies or provider calls.

## Remaining boundaries

Odoo1 connector daily quota 50/50, private Odoo API connector still available for scoped actions. Native closure for task135, real successful AV confirmation, strict editorial release, authenticated browser and isolated full restore not claimed. No separate scheduler or quota increase.


## Pending mission visibility and curation revision — 01:48 UTC

Action 1185 patched via SHA-guarded connector from c4447ed100819a3fb34fd8626103d7acbfce2b26a1f55c9c5d116c910931b9ab to b9b0d943414a560519d12b6a99407161e7e146e5c651cb4570ca6b56de04cf34. Only in the existing reference delivery consumer, before its existing "len(orders)!=1" continue, populate the existing read-only backend trace for stage16 with receipt, source, context, exact reason (duplicate native orders, daily/open capacity, or waiting dispatcher), and actual counts; write only if trace changes. Normal successful native order handling unchanged. Snapshot HTTP200, task135 readback shows 2/2 new MOs today, 5/6 open, waiting capacity. No new order, scheduler, provider call or approval.

QC23 on MO6 now has a concrete proposed sequence (facodi-toxicologia-molecular-toxicocinetica, three existing Portuguese lessons; English Ninja Nerd drug metabolism as complementary item), existing object reused from Biology UC14881211, no direct Bioquímica relation or sequence membership, original chapters confirm phases I/II. Current FUC link catalogued and historically verified by code/year/title; fresh full FUC read failed. Note marker KF-CURATION-SEQUENCE-PROPOSAL-v1 readback; quality_state still none, existing revision_required receipt unchanged, no publication or authorization bypass. Independent review and release remain pending.
