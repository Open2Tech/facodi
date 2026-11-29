import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, relative, isAbsolute } from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

// Decimal bytes, consistent with Vite's build output. The 2026-11-29 baseline
// from PR #367 is 233.08 kB gzip for the entry JS; leave ~12% headroom.
export const budgets = { entryGzip: 260_000, initialGzip: 420_000 };

function attribute(tag, name) {
  return tag.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*["\']([^"\']+)["\']', 'i'))?.[1];
}

export function measureBuild(directory = 'dist') {
  const root = resolve(directory);
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const entries = new Set();
  const initial = new Set();
  for (const tag of html.match(/<(?:script|link)\b[^>]*>/gi) ?? []) {
    const module = /^<script\b/i.test(tag) && attribute(tag, 'type') === 'module';
    const preload = /^<link\b/i.test(tag) && attribute(tag, 'rel') === 'modulepreload';
    if (!module && !preload) continue;
    const url = attribute(tag, module ? 'src' : 'href');
    if (!url) continue;
    const local = new URL(url, 'https://facodi-build.invalid/');
    if (local.origin !== 'https://facodi-build.invalid') continue;
    if (!local.pathname.endsWith('.js')) continue;
    const path = resolve(root, '.' + decodeURIComponent(local.pathname));
    const rel = relative(root, path);
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('Invalid asset path: ' + url);
    initial.add(path);
    if (module) entries.add(path);
  }
  if (!entries.size) throw new Error('No local entry JavaScript found in index.html');
  const size = path => gzipSync(readFileSync(path)).length;
  const sum = paths => [...paths].reduce((total, path) => total + size(path), 0);
  const assets = readdirSync(join(root, 'assets'))
    .filter(name => name.endsWith('.js'))
    .map(name => join(root, 'assets', name))
    .filter(path => statSync(path).isFile());
  return { entryGzip: sum(entries), initialGzip: sum(initial), initialChunks: initial.size,
    allJavaScriptGzip: sum(assets), allJavaScriptChunks: assets.length };
}

export function checkBudgets(metrics, limits = budgets) {
  return Object.entries(limits).flatMap(([metric, limit]) =>
    metrics[metric] > limit ? [metric + ': ' + metrics[metric] + ' > ' + limit + ' bytes'] : []);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const metrics = measureBuild(process.argv[2] ?? 'dist');
  console.log(JSON.stringify({ metrics, budgets }, null, 2));
  const failures = checkBudgets(metrics);
  if (failures.length) {
    console.error('Performance budget exceeded:\n' + failures.join('\n'));
    process.exitCode = 1;
  }
}
