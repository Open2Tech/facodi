import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRelationPages } from './seo-relation-pages.mjs';
const row = n => ({ id: '00000000-0000-0000-0000-' + String(n).padStart(12, '0'), parent_object_id: 'p', position: n });
const count = value => Number(value);
test('keyset pages preserve every row and count only twice', async () => {
  const calls = [];
  const items = [row(1), row(2), row(3), row(4), row(5)];
  const request = async (_, options) => {
    calls.push(options);
    const after = options.query.id?.slice(3);
    return { data: items.filter(item => !after || item.id > after).slice(0, Number(options.query.limit)), contentRange: '5' };
  };
  assert.deepEqual(await readRelationPages(request, count, 2), items);
  assert.deepEqual(calls.map(call => call.count), [true, false, false, true]);
  assert.equal(calls[1].query.id, 'gt.' + row(2).id);
  assert.equal(calls[2].query.id, 'gt.' + row(4).id);
  assert.ok(calls.every(call => !('offset' in call.query)));
});
test('rejects changed totals, stalled pages and duplicate cursors', async () => {
  let calls = 0;
  await assert.rejects(readRelationPages(async () => (++calls === 1 ? { data: [row(1)], contentRange: '1' } : { data: [row(1)], contentRange: '2' }), count, 2), /changed/);
  calls = 0;
  await assert.rejects(readRelationPages(async () => (++calls === 1 ? { data: [row(1)], contentRange: '2' } : { data: [] }), count, 1), /Incomplete/);
  await assert.rejects(readRelationPages(async () => ({ data: [row(1)], contentRange: '2' }), count, 1), /Non-increasing/);
});
