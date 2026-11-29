import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchSnapshotResources } from './seo-catalog-pagination.mjs';

const row = (n, slug) => ({ id: `00000000-0000-0000-0000-${String(n).padStart(12,'0')}`, slug });
const count = value => Number(value);
test('walks UUIDs, keeps duplicate slugs, uses two counts and no offset', async () => {
  const rows = [row(1,'z'),row(2,'a'),row(3,'a'),row(4,'b'),row(5,'c')];
  const calls = [];
  const request = async (table, opts) => {
    calls.push(opts);
    if (opts.query.select === 'id') return {data:[rows[0]],contentRange:'5'};
    const cursor = opts.query.id?.slice(3);
    return {data:rows.filter(r=>!cursor||r.id>cursor).slice(0,2),contentRange:opts.count?'5':null};
  };
  const result = await fetchSnapshotResources(request,count,2);
  assert.deepEqual(result.map(r=>r.id),[rows[1],rows[2],rows[3],rows[4],rows[0]].map(r=>r.id));
  assert.equal(calls.filter(c=>c.count).length,2);
  assert.equal(calls.length,4);
  assert.ok(calls.every(c=>!('offset' in c.query)&&c.query.published==='eq.true'));
});
test('rejects an incomplete scan', async () => {
  let n=0;
  await assert.rejects(fetchSnapshotResources(async()=>({data:n++?[]:[row(1,'a')],contentRange:'2'}),count,1),/Incomplete/);
});
test('rejects repeated cursor', async () => {
  await assert.rejects(fetchSnapshotResources(async()=>({data:[row(1,'a')],contentRange:'2'}),count,1),/repeated cursor/);
});
test('rejects concurrent count changes', async () => {
  let n=0;
  await assert.rejects(fetchSnapshotResources(async()=>({data:[row(1,'a')],contentRange:String(++n)}),count,1),/changed during/);
});
test('handles empty public catalogue', async () => {
  assert.deepEqual(await fetchSnapshotResources(async()=>({data:[],contentRange:'0'}),count,2),[]);
});
