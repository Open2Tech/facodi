import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { test } from 'node:test';
import { measureBuild, checkBudgets } from './check-build-performance.mjs';

test('counts entry and unique module preloads, excludes lazy and external chunks from initial size', () => {
  const dir = mkdtempSync(join(tmpdir(), 'facodi-budget-'));
  try {
    mkdirSync(join(dir, 'assets'));
    const entry = 'console.log("entry");';
    const shared = 'export const shared = 1;';
    const lazy = 'export const lazy = 2;';
    for (const [name, text] of [['index.js', entry], ['shared.js', shared], ['lazy.js', lazy]]) {
      writeFileSync(join(dir, 'assets', name), text);
    }
    writeFileSync(join(dir, 'index.html'), '<script type="module" crossorigin src="/assets/index.js"></script>'
      + '<link rel="modulepreload" href="/assets/shared.js"><link href="/assets/shared.js" rel="modulepreload">'
      + '<link rel="modulepreload" href="https://example.com/external.js">');
    const result = measureBuild(dir);
    assert.equal(result.entryGzip, gzipSync(entry).length);
    assert.equal(result.initialGzip, gzipSync(entry).length + gzipSync(shared).length);
    assert.equal(result.initialChunks, 2);
    assert.equal(result.allJavaScriptChunks, 3);
    assert.equal(checkBudgets(result, { entryGzip: 1 }).length, 1);
    assert.deepEqual(checkBudgets(result, { entryGzip: 1000, initialGzip: 1000 }), []);
    writeFileSync(join(dir, 'index.html'), '<html></html>');
    assert.throws(() => measureBuild(dir), /No local entry/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('measures unique local initial styles and exposes the largest JS assets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'facodi-budget-css-'));
  try {
    mkdirSync(join(dir, 'assets'));
    const entry = 'console.log("entry");';
    const css = 'body { color: navy; }';
    writeFileSync(join(dir, 'assets/index.js'), entry);
    writeFileSync(join(dir, 'assets/index.css'), css);
    writeFileSync(join(dir, 'index.html'), '<script type="module" src="/assets/index.js"></script>' +
      '<link rel="stylesheet" href="/assets/index.css"><link href="/assets/index.css" rel="stylesheet">' +
      '<link rel="stylesheet" href="https://example.com/remote.css">');
    const result = measureBuild(dir);
    assert.equal(result.initialCssGzip, gzipSync(css).length);
    assert.equal(result.initialCssChunks, 1);
    assert.deepEqual(result.initialStyles, [{ asset: join('assets', 'index.css'), gzipBytes: gzipSync(css).length }]);
    assert.deepEqual(result.largestJavaScript, [{ asset: join('assets', 'index.js'), gzipBytes: gzipSync(entry).length }]);
    assert.equal(checkBudgets(result, { initialCssGzip: 1 }).length, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('fails closed for missing, negative and non-finite budget measurements', () => {
  for (const metrics of [{}, { entryGzip: NaN }, { entryGzip: Infinity }, { entryGzip: -1 }]) {
    assert.deepEqual(checkBudgets(metrics, { entryGzip: 100 }), ['entryGzip: missing or invalid measurement']);
  }
  assert.deepEqual(checkBudgets({ entryGzip: 100 }, { entryGzip: 100 }), []);
});
