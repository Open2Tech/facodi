# SOPHIA / VERITAS — private audiovisual admission by receipt

Migration `20261128165631_kf_private_av_receipt_scoped_batches_v1` generalizes four existing functions (lexical review, AV claim, finish and evidence projection). They all call `kf_private_av_candidate_admitted_v1` (private invoker, postgres/service_role only). The existing five-resource pilot retains its exact receipt and mission identity. New batches require a unique received `resource_curation_candidate.v1` receipt, explicit `av_review_enabled: true`, matching `editorial_batch`, one to five items, exact resource UUID, canonical YouTube ID and complete candidate metadata. A missing, duplicated, disabled or mismatched receipt fails closed. All existing public/draft resource eligibility checks, lexical support, provider matching and daily/circuit limits remain. No new service, cron, secret or public grant. Scope is evidence collection only, not publication or a claim of full audiovisual review.

## Tests

- Five original candidates remain eligible. Rollback-only new batch with an explicit receipt admitted; unregistered batch, wrong YouTube ID, mutated candidate and disabled batch refused. No external provider calls or synthetic receipt persisted.
- Current claim returns `daily_limit` (one global daily attempt). Evidence projection returned zero new qualifying matches.
- The only actual lexical-review batch remains the original five. A positive end-to-end second batch, generic manufacturing assurance/receipt aggregation and first independent editorial authorization are not yet validated. Do not fabricate receipt or curricular evidence to test a production publication.
