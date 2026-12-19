import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, relative, isAbsolute } from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

// Decimal gzip bytes measured by this script, not network transfer or route-ready cost.
// 2026-12-03 baseline (17846cec): entry 147626, initial 381230, all JS 861452.
// Keep the existing initial JS limit and restore meaningful entry headroom; also bound CSS and total JS.
// 2026-12-19: all JS reached 998676 locally (~999.5k in CI) before cultural credits; ceiling raised 1% to keep growth visible.
// 2026-12-19: FACODI Prepara and private goal support add the route and localized form; keep 4 KB of explicit headroom.
export const budgets = { entryGzip: 180_000, initialGzip: 420_000, initialCssGzip: 25_000, allJavaScriptGzip: 1_014_000 };

function attribute(tag, name) {
  return tag.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*["\']([^"\']+)["\']', 'i'))?.[1];
}

export function measureBuild(directory = 'dist') {
  const root = resolve(directory);
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const entries = new Set();
  const initial = new Set();
  const styles = new Set();
  for (const tag of html.match(/<(?:script|link)\b[^>]*>/gi) ?? []) {
    const module = /^<script\b/i.test(tag) && attribute(tag, 'type') === 'module';
    const preload = /^<link\b/i.test(tag) && attribute(tag, 'rel') === 'modulepreload';
    const stylesheet = /^<link\b/i.test(tag) && attribute(tag, 'rel') === 'stylesheet';
    if (!module && !preload && !stylesheet) continue;
    const url = attribute(tag, module ? 'src' : 'href');
    if (!url) continue;
    const local = new URL(url, 'https://facodi-build.invalid/');
    if (local.origin !== 'https://facodi-build.invalid') continue;
    if (!local.pathname.endsWith(stylesheet ? '.css' : '.js')) continue;
    const path = resolve(root, '.' + decodeURIComponent(local.pathname));
    const rel = relative(root, path);
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('Invalid asset path: ' + url);
    if (stylesheet) styles.add(path);
    else initial.add(path);
    if (module) entries.add(path);
  }
  if (!entries.size) throw new Error('No local entry JavaScript found in index.html');
  const sizes = new Map();
  const size = path => {
    if (!sizes.has(path)) sizes.set(path, gzipSync(readFileSync(path)).length);
    return sizes.get(path);
  };
  const sum = paths => [...paths].reduce((total, path) => total + size(path), 0);
  const assets = readdirSync(join(root, 'assets'))
    .filter(name => name.endsWith('.js'))
    .map(name => join(root, 'assets', name))
    .filter(path => statSync(path).isFile());
  const describe = paths => [...paths].map(path => ({ asset: relative(root, path), gzipBytes: size(path) }))
    .sort((a, b) => b.gzipBytes - a.gzipBytes || a.asset.localeCompare(b.asset));
  return { entryGzip: sum(entries), initialGzip: sum(initial), initialChunks: initial.size,
    initialCssGzip: sum(styles), initialCssChunks: styles.size,
    allJavaScriptGzip: sum(assets), allJavaScriptChunks: assets.length,
    initialAssets: describe(initial), initialStyles: describe(styles), largestJavaScript: describe(assets).slice(0, 10) };
}

export function checkBudgets(metrics, limits = budgets) {
  return Object.entries(limits).flatMap(([metric, limit]) => {
    const value = metrics[metric];
    if (!Number.isFinite(value) || value < 0) return [metric + ': missing or invalid measurement'];
    return value > limit ? [metric + ': ' + value + ' > ' + limit + ' bytes'] : [];
  });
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
