import test from 'node:test';
import assert from 'node:assert/strict';
import { compareMigrationLedger } from './check-migration-drift.mjs';

test('reports ledger entries without SQL and local SQL never applied, after the baseline only', () => {
  const drift = compareMigrationLedger(
    ['20261101000000', '20261202000000', '20261203000000', '20261204000000'],
    ['20261101000000_old.sql', '20261202000000_ok.sql', '20261205000000_pending.sql', 'README.md'],
    ['20261203000000_kf_archived.sql'],
    '20261201000000',
  );
  assert.deepEqual(drift, { unversioned: ['20261204000000'], unapplied: ['20261205000000'] });
});
