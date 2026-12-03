import { randomUUID } from 'node:crypto';
import { lstat, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createPublicCatalogueReader } from './seo-public-catalogue-reader.mjs';
import { createStagedCatalogueBundle, assertStagedCatalogueBundle } from './seo-catalogue-contract.mjs';

// This is staging, not a publication cache. There is deliberately no reader
// in the deployment or Worker until a withdrawal-aware revision is available.
const staging = path.resolve('.facodi-seo-staging');
const destination = path.join(staging, 'catalogue-v1.json');
const lock = path.join(staging, 'export.lock');
const temporary = path.join(staging, 'catalogue-' + randomUUID() + '.tmp');

function isPublicKey(key) {
  if (typeof key !== 'string') return false;
  if (key.startsWith('sb_publishable_')) return true;
  try {
    const parts = key.split('.');
    return parts.length === 3 && JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'anon';
  } catch {
    return false;
  }
}

const reader = createPublicCatalogueReader();
if (reader.isBuildPlaceholder) throw new Error('Public catalogue export requires a live project, not a CI placeholder.');
if (!isPublicKey(process.env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error('Public catalogue export requires an anon or publishable key; privileged keys are forbidden.');
}

await mkdir(staging, { recursive: true, mode: 0o700 });
const info = await lstat(staging);
if (!info.isDirectory() || info.isSymbolicLink()) throw new Error('Invalid SEO staging directory.');
try {
  await mkdir(lock, { mode: 0o700 });
} catch (error) {
  if (error?.code === 'EEXIST') throw new Error('SEO catalogue export is already running or has a stale lock.');
  throw error;
}

try {
  // A failed refresh must not leave the previous export looking current.
  await rm(destination, { force: true });
  const catalogue = await reader.readPublicCatalogue();
  const bundle = createStagedCatalogueBundle(catalogue);
  assertStagedCatalogueBundle(bundle);
  await writeFile(temporary, JSON.stringify(bundle) + '\n', { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  await rename(temporary, destination);
  console.log('FACODI SEO export staged (not publishable): ' + JSON.stringify(bundle.counts));
} finally {
  await rm(temporary, { force: true });
  await rm(lock, { recursive: true, force: true });
  console.log('FACODI SEO export read summary: ' + JSON.stringify(reader.summary()));
}
