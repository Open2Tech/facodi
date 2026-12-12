import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Preserve offline core locales while keeping non-English locale chunks out of HTML preloads.
const dir = process.argv[2] ?? 'dist';
const worker = readFileSync(join(dir, 'sw.js'), 'utf8');
const assets = readdirSync(join(dir, 'assets'));
const html = readFileSync(join(dir, 'index.html'), 'utf8');
for (const locale of ['en', 'pt', 'es', 'fr']) {
  const chunks = assets.filter(name => new RegExp('^' + locale + '-[A-Za-z0-9_-]+[.]js$').test(name));
  assert.equal(chunks.length, 1, 'Expected a dedicated chunk for ' + locale);
  const path = 'assets/' + chunks[0];
  const core = locale === 'pt' || locale === 'en';
  assert.equal(worker.includes(path), core, 'Unexpected locale precache policy: ' + chunks[0]);
  assert.equal(html.includes(path), locale === 'en', 'Unexpected eager locale in HTML: ' + chunks[0]);
}
assert.ok(worker.includes('index.html'), 'Offline app shell must remain precached');
assert.ok(worker.includes('NetworkOnly') && worker.includes('PrecacheFallbackPlugin'), 'Online navigations must use the network with an offline shell fallback');
assert.ok(worker.includes('facodi-secondary-locales-v1'), 'On-demand locale cache is missing');
console.log('PWA locale precache guard passed.');
