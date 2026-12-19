import { readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

// Read-only comparison of the production migration ledger with versioned SQL.
// History before the 2026-12-01 alignment is intentionally not replayed (see checkpoint).
export const DRIFT_BASELINE = '20261201000000';
const PROJECT_REF = 'wvkjainfwsyiyfcmbtid';
const VERSION = /^(\d{14})_/;

export function compareMigrationLedger(remoteVersions, migrationFiles, archivedFiles, baseline = DRIFT_BASELINE) {
  const versions = files => new Set(files.map(file => VERSION.exec(file)?.[1]).filter(Boolean));
  const local = versions(migrationFiles);
  const archived = versions(archivedFiles);
  const remote = new Set(remoteVersions.filter(version => version > baseline));
  return {
    unversioned: [...remote].filter(version => !local.has(version) && !archived.has(version)).sort(),
    unapplied: [...local].filter(version => version > baseline && !remote.has(version)).sort(),
  };
}

async function main() {
  const root = new URL('../supabase/', import.meta.url);
  const [migrations, archived] = await Promise.all([
    readdir(new URL('migrations/', root)),
    readdir(new URL('ops/knowledge-factory/history/', root)),
  ]);
  const output = execFileSync('supabase', ['db', 'query', `--remote=${PROJECT_REF}`, '--read-only', '--output-format', 'json',
    // The project is shared with Tube/Open2; only FACODI-touching migrations are versioned here.
    `select version from supabase_migrations.schema_migrations where version > '${DRIFT_BASELINE}'
       and (name ilike '%facodi%' or name ilike 'kf\\_%' or array_to_string(statements, ' ') ilike '%facodi.%')`], {
    encoding: 'utf8',
    // The pinned v2 devDependency lacks --remote/--read-only; use the installed v3 CLI instead.
    env: { ...process.env, PATH: process.env.PATH.split(':').filter(dir => !dir.endsWith('node_modules/.bin')).join(':') },
  });
  const rows = JSON.parse(output.slice(output.indexOf('{'))).rows;
  const drift = compareMigrationLedger(rows.map(row => row.version), migrations, archived);
  console.log('FACODI_MIGRATION_DRIFT ' + JSON.stringify({ remote: rows.length, ...drift }));
  if (drift.unversioned.length || drift.unapplied.length) process.exitCode = 1;
}

if (import.meta.main) await main();
