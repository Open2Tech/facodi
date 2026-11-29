# Catalog temporary-file incident — 2026-11-29

Production project `wvkjainfwsyiyfcmbtid`. At 20:22 UTC a 24-link curation batch failed with SQLSTATE 53100 (temporary file, no space left on device); zero partial links persisted. At 20:28 the batch was recovered in four six-link operations without joining the full depth view; all 24 relations were visible as anon.

At 20:27 database size was 104 MB, temp_files 44,628, cumulative temp_bytes 179 GB, work_mem 2184 kB, temp_file_limit -1. These counters are cumulative, not disk occupancy. Physical free space not established. Queryid 1528364652594536274: 7,149 calls, 2,682,344 temp blocks written (~20 GiB), PostgREST listing learning_objects filtered by published/status, ordered by slug, paginated with offset and exact count. Source callsite not confirmed. Avoid conflating this with the original failed curation statement.

Applied migration 20261129203151 (see history): B-tree on slug, 344 kB, valid/ready; bounded lock/statement timeout. No RLS, access, schema contract, cron, or global settings changes. Existing type/slug composite cannot provide global slug ordering.

SQL benchmark as anon with same projection, filters and ORDER BY slug, limit 100:
| Offset | Before execution | After execution | Temp before / after |
|---|---:|---:|---|
| 0 | 20.251 ms | 0.543 ms | none / none |
| 3000 | 46.518 ms | 53.948 ms (warm repeat) | 640 blocks written, 5096 kB sort disk / none |
First post-index deep-page execution 3066.023 ms (25 shared reads; variable runtime), no temp spill. Do not claim all pages faster. 5814 visible public objects and zero non-public visible to anon. No API/frontend latency claim.

Next: locate listing callers in actual facodi branch, reduce payload/metadata where not needed, use cursor pagination with stable (slug,id) semantics where appropriate, and avoid repeated exact counts. Measure real PostgREST queryid deltas and disk utilization in dashboard. Coordinate with concurrent performance work; no global work_mem increase. Production migration is already applied; history file is evidence, not a new deployment. If regression warrants rollback, review dependency/use first and drop only this index via a separately tracked migration. No data deletion. Continue bounded idempotent production while monitoring SQLSTATE 53100.
