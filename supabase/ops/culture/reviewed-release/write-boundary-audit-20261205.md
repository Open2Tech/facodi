# Culture publication write boundary — 2026-12-05

Hosted read-only and rollback audit: 20 consistent pilot drafts, no published pilot, 20 unique canonical video and provenance rows, six records with publisher-specific rights evidence, zero review receipts. Both review RPC migrations installed; anonymous reads returned no draft objects, pending videos or private provenance.

P0 reproduction: a rollback-only UPDATE using a synthetic authenticated editor JWT changed one pilot object's publication flag without a review receipt; all changes rolled back. This is a database authorization gap, not an actual published incident.

The candidate preserves both public RPC signatures and their original checks, moves their implementations into a non-exposed schema, and blocks direct pilot state/identity/receipt changes, deletion and post-release edits for API roles. Normal draft enrichment remains allowed. Privileged database maintenance remains trusted; do not use it to bypass review. The three pilot sequence drafts and any future cultural batch need their own publication contract before release. No KF/Odoo changes, additional jobs or approvals.

Deployment gate: both disposable SQL and local Auth/PostgREST CI must pass. Verify the hosted private schema is not exposed and compare existing RPC definitions against the reviewed originals before installing. Apply the exact tested candidate as a migration, record its generated version in Git, verify direct-write rejection in rollback and anonymous visibility, and confirm the public RPC signatures. No production mutation from this candidate until those gates are satisfied.

Independent editorial review is still required for actual publication. No video playback verification or curricular approval inferred from oEmbed.
