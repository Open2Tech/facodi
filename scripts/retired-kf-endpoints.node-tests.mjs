import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';

for (const name of ['facodi-kf-editorial-receipt', 'facodi-kf-bom-release']) {
  test(`${name} refuses requests without accessing the integration`, async () => {
    const source = await readFile(new URL(`../supabase/functions/${name}/index.ts`, import.meta.url), 'utf8');
    let handler;
    new Script(source).runInNewContext({ Deno: { serve: fn => { handler = fn; } }, Response });
    assert.equal(typeof handler, 'function');
    for (const method of ['GET', 'POST']) {
      const response = await handler(new Request('https://example.test/', { method }));
      assert.equal(response.status, 503);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await response.json(), {
        ok: false, success: false, code: 'integration_suspended', message: 'Odoo/KF integration suspended',
      });
    }
  });
}
