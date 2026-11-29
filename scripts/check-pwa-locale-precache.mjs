import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The generated Workbox manifest must not pull deferred locales during installation.
const dir = process.argv[2] ?? 'dist';
const worker = readFileSync(join(dir, 'sw.js'), 'utf8');
const assets = readdirSync(join(dir, 'assets'));
for (const locale of ['es', 'fr']) {
  const chunks = assets.filter(name => new RegExp('^' + locale + '-[A-Za-z0-9_-]+[.]js$').test(name));
  assert.equal(chunks.length, 1, 'Expected a dedicated chunk for ' + locale);
  assert.ok(!worker.includes('assets/' + chunks[0]), 'Locale is still precached: ' + chunks[0]);
}
assert.ok(worker.includes('index.html'), 'Offline app shell must remain precached');
assert.ok(worker.includes('facodi-secondary-locales-v1'), 'On-demand locale cache is missing');
console.log('PWA locale precache guard passed.');
