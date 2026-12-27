import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchSnapshotResourcesRpc, fetchSnapshotSequences, fetchSnapshotResources, fetchSnapshotRelations, fetchSnapshotRows, assembleSnapshotSequenceItems, snapshotRelationParents, shouldRetrySnapshotTimeout, snapshotGatewayRetryDelay, createSnapshotReadBudget } from './seo-catalog-pagination.mjs';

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

test('reads public resources through the bounded search RPC with exact totals', async () => {
  const resources = [row(1,'z'), row(2,'a')];
  const request = async (_path, opts) => {
    assert.equal(opts.method, 'POST');
    assert.equal(opts.body.p_search, '');
    const items = opts.body.p_page === 1 ? resources.slice(0, opts.body.p_page_size) : [];
    return { data: { total: resources.length, items } };
  };
  assert.deepEqual((await fetchSnapshotResourcesRpc(request, 50)).map(item => item.slug), ['a', 'z']);
});

test('reduces learning-object scan page sizes instead of repeating timed-out reads', async () => {
  const calls = [];
  let attempt = 0;
  const request = async (_table, opts) => {
    calls.push(Number(opts.query.limit));
    attempt++;
    if (attempt === 1) throw Object.assign(new Error('statement timeout'), { code: '57014' });
    if (attempt === 2) throw Object.assign(new Error('statement timeout'), { code: '57014' });
    return { data: [], contentRange: '0' };
  };
  assert.deepEqual(await fetchSnapshotResources(request, count, 500, async () => {}), []);
  assert.deepEqual(calls, [500, 250, 100, 1]);
});

test('assembles only approved active published-video lessons in order', () => {
  const sequences = [{playlist_id:'s',playlist_slug:'sequence',item_count:2,cover_youtube_id:'A'}];
  const resources = [{id:'a',object_type:'video',status:'active',title:'A'},{id:'b',object_type:'video',status:'active',title:'B'},{id:'c',object_type:'video',status:'published',title:'C'},{id:'d',object_type:'video',status:'active',title:'D'}];
  const videos = [{learning_object_id:'a',youtube_video_id:'A'},{learning_object_id:'b',youtube_video_id:'B'},{learning_object_id:'c',youtube_video_id:'C'}];
  const relation = (id,position,scope='title_and_channel_only') => ({parent_object_id:'s',child_object_id:id,position,review_status:'approved',review_scope:scope});
  const relations = [relation('b',2),relation('a',1),relation('c',3),relation('d',4),relation('a',5,'other'),{...relation('b',6),review_status:'pending'}];
  assert.deepEqual(assembleSnapshotSequenceItems(sequences,resources,relations,videos)[0],[
    {position:1,video_id:'a',title:'A',youtube_id:'A'},{position:2,video_id:'b',title:'B',youtube_id:'B'},
  ]);
  assert.throws(()=>assembleSnapshotSequenceItems([{...sequences[0],item_count:3}],resources,relations,videos),/changed during/);
  assert.throws(()=>assembleSnapshotSequenceItems([{...sequences[0],cover_youtube_id:'B'}],resources,relations,videos),/changed during/);
});
test('accepts empty sequences with null covers',()=>{
  assert.deepEqual(assembleSnapshotSequenceItems([{playlist_id:'s',playlist_slug:'empty',item_count:0,cover_youtube_id:null}],[],[],[]),[[]]);
});

test('recovers a timed-out relation scan with disjoint ranges and exact counts', async () => {
  const rows = ['0','4','8','c','f'].map((prefix, i) => ({
    id: prefix + '0000000-0000-0000-0000-' + String(i+1).padStart(12,'0'),
    parent_object_id:'parent',child_object_id:'child-'+i,position:i,
  }));
  const calls = [];
  const request = async (_table, opts) => {
    calls.push(opts);
    if (!opts.query.and) throw Object.assign(new Error('statement timeout'), { code:'57014' });
    const [lower, upper] = opts.query.and.slice(1,-1).split(',').map(x=>x.replace(/^id\.(?:gte|lt)\./,''));
    const scoped = rows.filter(r=>r.id>=lower && (!upper || r.id<upper));
    const cursor = opts.query.id?.slice(3);
    return { data:scoped.filter(r=>!cursor||r.id>cursor).slice(0,Number(opts.query.limit)),contentRange:opts.count?String(scoped.length):null };
  };
  assert.deepEqual(await fetchSnapshotRelations(request,count,1),rows);
  assert.equal(calls.filter(c=>c.query.and && c.count).length,12);
  assert.ok(calls.filter(c=>c.query.and).every(c=>c.query.relation_type==='eq.contains'));
});
test('does not use UUID fallback for permission errors', async () => {
  let calls=0;
  await assert.rejects(fetchSnapshotRelations(async()=>{calls++;throw Object.assign(new Error('permission denied'),{code:'42501'});},count),/permission denied/);
  assert.equal(calls,1);
});
test('still refuses a persistent statement timeout in the partitioned scan', async () => {
  await assert.rejects(fetchSnapshotRelations(async()=>{throw Object.assign(new Error('statement timeout'),{code:'57014'});},count),/statement timeout/);
});

test('classifies early EOF after a withdrawal as confirmed catalogue drift', async () => {
  const calls = [];
  const request = async (_table, opts) => {
    calls.push(opts);
    if (opts.query.select === 'id') return {data:[row(1,'a')],contentRange:'1'};
    return opts.query.id ? {data:[],contentRange:null} : {data:[row(1,'a')],contentRange:'2'};
  };
  await assert.rejects(fetchSnapshotResources(request,count,1),/Public learning_objects changed during snapshot generation/);
  assert.equal(calls.length,3);
  assert.equal(calls[2].query.id,undefined);
  assert.equal(calls[2].query.published,'eq.true');
  assert.equal(calls[2].count,true);
});
test('classifies overshoot after publication as confirmed drift, not a successful scan', async () => {
  const request = async (_table, opts) => {
    if (opts.query.select === 'id') return {data:[row(1,'a')],contentRange:'2'};
    return {data:[row(1,'a'),row(2,'b')],contentRange:'1'};
  };
  await assert.rejects(fetchSnapshotResources(request,count,2),/changed during/);
});
test('an unchanged count cannot excuse a missing or surplus page', async () => {
  const request = async (_table, opts) => {
    if (opts.query.select === 'id') return {data:[row(1,'a')],contentRange:'1'};
    return {data:[row(1,'a'),row(2,'b')],contentRange:'1'};
  };
  await assert.rejects(fetchSnapshotResources(request,count,2),/Incomplete response/);
});

test('scopes SEO relations to public curricular units, modules and sequences only', () => {
  const ids = [row(1,'a').id, row(2,'b').id, row(3,'c').id, row(4,'d').id];
  assert.deepEqual(snapshotRelationParents(
    [{learning_object_id:ids[1]}, {learning_object_id:null}],
    [{id:ids[0],object_type:'module'}, {id:ids[3],object_type:'video'}, {id:ids[1],object_type:'module'}],
    [{playlist_id:ids[2]}],
  ), ids.slice(0,3));
});

test('scans disjoint parent batches with exact counts and no global relation query', async () => {
  const ids = Array.from({length:65}, (_,i)=>row(i+1,'p').id);
  const rows = ids.map((id,i)=>({id:row(i+100,'r').id,parent_object_id:id,child_object_id:row(i+200,'c').id,position:1}));
  const calls = [];
  const request = async (_table, opts) => {
    calls.push(opts);
    assert.ok(opts.query.parent_object_id.startsWith('in.('));
    const parents = opts.query.parent_object_id.slice(4,-1).split(',');
    assert.ok(parents.length <= 64);
    assert.equal(opts.query.relation_type,'eq.contains');
    const scoped = rows.filter(r=>parents.includes(r.parent_object_id));
    const cursor = opts.query.id?.slice(3);
    return {data:scoped.filter(r=>!cursor||r.id>cursor).slice(0,Number(opts.query.limit)),contentRange:opts.count?String(scoped.length):null};
  };
  assert.deepEqual(await fetchSnapshotRelations(request,count,10,[...ids,ids[0]]),rows);
  assert.equal(calls.filter(c=>c.count).length,4);
});

test('rejects invalid scope and out-of-scope returned rows', async () => {
  await assert.rejects(fetchSnapshotRelations(async()=>{throw new Error('unexpected request');},count,10,['invalid']),/Invalid public relation parent scope/);
  const parent = row(1,'p').id;
  await assert.rejects(fetchSnapshotRelations(async()=>({data:[{id:row(2,'r').id,parent_object_id:row(3,'other').id,child_object_id:row(4,'c').id,position:1}],contentRange:'1'}),count,10,[parent]),/Invalid or repeated cursor/);
});

test('rechecks scoped exact counts and refuses drift after a batch is scanned', async () => {
  const id = row(1,'p').id;
  let calls = 0;
  const rel = {id:row(2,'r').id,parent_object_id:id,child_object_id:row(3,'c').id,position:1};
  await assert.rejects(fetchSnapshotRelations(async()=>({data:[rel],contentRange:String(++calls === 2 ? 2 : 1)}),count,10,[id]),/changed during/);
});

test('does not request unscoped relations for an empty explicit parent set', async () => {
  assert.deepEqual(await fetchSnapshotRelations(async()=>{throw new Error('unexpected request');},count,10,[]),[]);
});

test('splits timed-out parent batches without losing rows, including a failed late page', async () => {
  const ids = Array.from({length:8}, (_,i)=>row(i+1,'p').id);
  const rows = ids.map((id,i)=>({id:row(i+100,'r').id,parent_object_id:id,child_object_id:row(i+200,'c').id,position:1}));
  const calls = [];
  const request = async (_table, opts) => {
    const parents = opts.query.parent_object_id.slice(4,-1).split(',');
    calls.push({ parents, cursor: opts.query.id });
    if (parents.length > 2 && opts.query.id) throw Object.assign(new Error('statement timeout'), {code:'57014'});
    const scoped = rows.filter(r=>parents.includes(r.parent_object_id));
    const cursor = opts.query.id?.slice(3);
    return {data:scoped.filter(r=>!cursor||r.id>cursor).slice(0,Number(opts.query.limit)),contentRange:opts.count?String(scoped.length):null};
  };
  assert.deepEqual(await fetchSnapshotRelations(request,count,1,ids),rows);
  assert.ok(calls.some(c=>c.parents.length===8 && c.cursor));
  assert.ok(calls.some(c=>c.parents.length===2));
});

test('splits verification counts on timeout and detects drift in a smaller scope', async () => {
  const ids = [row(1,'p').id,row(2,'p').id];
  const rows = ids.map((id,i)=>({id:row(i+100,'r').id,parent_object_id:id,child_object_id:row(i+200,'c').id,position:1}));
  let drift = false;
  const request = async (_table, opts) => {
    const parents = opts.query.parent_object_id.slice(4,-1).split(',');
    const scoped = rows.filter(r=>parents.includes(r.parent_object_id));
    if (opts.query.select === 'id' && parents.length===2) throw Object.assign(new Error('statement timeout'),{code:'57014'});
    const total = scoped.length + (drift && parents.length===1 && parents[0]===ids[0] ? 1 : 0);
    return {data:scoped.slice(0,Number(opts.query.limit)),contentRange:opts.count?String(total):null};
  };
  assert.deepEqual(await fetchSnapshotRelations(request,count,10,ids),rows);
  drift=true;
  await assert.rejects(fetchSnapshotRelations(request,count,10,ids),/changed during/);
});

test('does not split permission errors or accept a timed-out single parent', async () => {
  const ids = [row(1,'p').id,row(2,'p').id];
  let calls=0;
  await assert.rejects(fetchSnapshotRelations(async()=>{calls++;throw Object.assign(new Error('permission denied'),{code:'42501'});},count,10,ids),/permission denied/);
  assert.equal(calls,1);
  calls=0;
  await assert.rejects(fetchSnapshotRelations(async()=>{calls++;throw Object.assign(new Error('statement timeout'),{code:'57014'});},count,10,ids),/statement timeout/);
  assert.equal(calls,2);
});


test('avoids repeated timeouts before adaptive relation splits', () => {
  const parent = row(1, 'p').id;
  const other = row(2, 'p').id;
  assert.equal(shouldRetrySnapshotTimeout('learning_objects','GET',{}),false);
  assert.equal(shouldRetrySnapshotTimeout('courses','GET',{}),false);
  assert.equal(shouldRetrySnapshotTimeout('curricular_units','GET',{}),false);
  assert.equal(shouldRetrySnapshotTimeout('youtube_videos','GET',{}),false);
  assert.equal(shouldRetrySnapshotTimeout('learning_object_relations','GET',{parent_object_id:'in.('+parent+','+other+')'}),false);
  assert.equal(shouldRetrySnapshotTimeout('learning_object_relations','GET',{}),false);
  assert.equal(shouldRetrySnapshotTimeout('learning_object_relations','GET',{parent_object_id:'in.('+parent+')'}),true);
  assert.equal(shouldRetrySnapshotTimeout('rpc/list_public_editorial_sequences_v1','POST',{},true),true);
  assert.equal(shouldRetrySnapshotTimeout('rpc/other','POST',{}),false);
});


test('backs off transient gateway failures only for bounded safe reads', () => {
  const args = { pathname: 'courses', method: 'GET', status: 504, attempt: 0, remaining: 4 };
  assert.equal(snapshotGatewayRetryDelay(args), 3000);
  assert.equal(snapshotGatewayRetryDelay({...args, status: 502, attempt: 1}), 6000);
  assert.equal(snapshotGatewayRetryDelay({...args, status: 503}), 3000);
  assert.equal(snapshotGatewayRetryDelay({...args, status: 520}), 3000);
  assert.equal(snapshotGatewayRetryDelay({...args, attempt: 2}), null);
  assert.equal(snapshotGatewayRetryDelay({...args, remaining: 0}), null);
  for (const status of [400, 401, 403, 429, 500, 501, 521]) {
    assert.equal(snapshotGatewayRetryDelay({...args, status}), null);
  }
  assert.equal(snapshotGatewayRetryDelay({...args, code: '57014'}), null);
  assert.equal(snapshotGatewayRetryDelay({...args, method: 'POST'}), null);
  assert.equal(snapshotGatewayRetryDelay({...args, method: 'POST', pathname: 'rpc/list_public_editorial_sequences_v1', retryStatementTimeout: true}), 3000);
  assert.equal(snapshotGatewayRetryDelay({...args, method: 'POST', pathname: 'rpc/other', retryStatementTimeout: true}), null);
});


test('reduces curricular row scans after SQL statement timeouts', async () => {
  const calls = [];
  let attempt = 0;
  const request = async (_table, opts) => {
    calls.push(Number(opts.query.limit));
    attempt++;
    if (attempt === 1) throw Object.assign(new Error('statement timeout'), { code: '57014' });
    if (attempt === 2) throw Object.assign(new Error('statement timeout'), { code: '57014' });
    return { data: [], contentRange: '0' };
  };
  assert.deepEqual(await fetchSnapshotRows(request, count, 'curricular_units', {
    select: 'slug,title,courses!inner(slug)',
    order: 'slug.asc',
    status: 'eq.active',
  }, 500), []);
  assert.deepEqual(calls, [500, 250, 100]);
});

test('scans courses, units and videos by UUID with bounded exact counts', async () => {
  const rows = [row(1,'z'),row(2,'a'),row(3,'a'),row(4,'b'),row(5,'c')];
  const calls = [];
  const request = async (table, opts) => {
    calls.push({table,...opts});
    if (opts.query.select === 'id,courses!inner(id)') return { data: [rows[0]], contentRange: '5' };
    const cursor = opts.query.id?.slice(3);
    return { data: rows.filter(r=>!cursor||r.id>cursor).slice(0,Number(opts.query.limit)), contentRange:opts.count?'5':null };
  };
  assert.deepEqual(await fetchSnapshotRows(request,count,'curricular_units',{select:'slug,title,courses!inner(slug)',order:'slug.asc',status:'eq.active','courses.published':'eq.true','courses.status':'eq.active'},2),
    [rows[1],rows[2],rows[3],rows[4],rows[0]]);
  assert.equal(calls.filter(c=>c.count).length,2);
  assert.equal(calls.length,4);
  assert.equal(calls.at(-1).query.select,'id,courses!inner(id)');
  assert.equal(calls.at(-1).query.id,undefined);
  assert.ok(calls.every(c=>c.query['courses.published']==='eq.true'&&c.query['courses.status']==='eq.active'));
  assert.ok(calls.every(c=>!('offset' in c.query)&&c.query.status==='eq.active'));
  assert.ok(calls.slice(0,-1).every(c=>c.query.order==='id.asc'&&c.query.select.startsWith('id,')));
  calls.length=0;
  assert.deepEqual(await fetchSnapshotRows(request,count,'youtube_videos',{select:'id,learning_object_id,youtube_video_id',order:'id.asc'},10),rows);
  assert.equal(calls.length,1);
  assert.equal(calls[0].query.select,'id,learning_object_id,youtube_video_id');
});

test('rejects invalid rows and verifies multi-page catalogue drift', async () => {
  const rows=[row(1,'a'),row(2,'b')];
  const filters={select:'slug,title',order:'slug.asc',published:'eq.true'};
  await assert.rejects(fetchSnapshotRows(async()=>({data:[{id:'bad',slug:'a'}],contentRange:'1'}),count,'courses',filters),/Invalid or repeated cursor/);
  const request=async (_table,opts)=>opts.query.select==='id'
    ? {data:[rows[0]],contentRange:'1'}
    : {data:opts.query.id?[rows[1]]:[rows[0]],contentRange:'2'};
  await assert.rejects(fetchSnapshotRows(request,count,'courses',filters,1),/changed during/);
  await assert.rejects(fetchSnapshotRows(request,count,'other',filters),/Unsupported/);
});


test('enforces a shared SQL timeout budget without triggering further batch splitting', () => {
  const budget = createSnapshotReadBudget(3);
  budget.request(true);
  budget.statementTimeout();
  budget.request(false);
  budget.statementTimeout();
  budget.gatewayRetry();
  budget.request(true);
  assert.throws(() => budget.statementTimeout(), error =>
    /timeout budget exhausted/.test(error.message) && error.code !== '57014');
  assert.deepEqual(budget.summary(), { requests: 3, exactCounts: 2, statementTimeouts: 3, gatewayRetries: 1 });
  assert.throws(() => createSnapshotReadBudget(0), /Invalid/);
});

test('exhausted budget aborts recursive relation split and never returns partial rows', async () => {
  const budget = createSnapshotReadBudget(3);
  const ids = Array.from({length:8},(_,i)=>row(i+1,'p').id);
  let calls = 0;
  await assert.rejects(fetchSnapshotRelations(async()=> {
    calls++;
    budget.statementTimeout();
    throw Object.assign(new Error('statement timeout'), {code:'57014'});
  },count,10,ids),/timeout budget exhausted/);
  assert.equal(calls,3);
});

const sequenceFixture = n => ({ ...row(n, 'sequence-' + n), title: 'Title ' + n, object_type: 'playlist', status: 'active', metadata: { playlist_type: 'facodi_owned_editorial_sequence' } });
const asSequence = r => ({ playlist_id:r.id, playlist_slug:r.slug, playlist_title:r.title, item_count:0, cover_youtube_id:null });
test('sequence snapshot walks bounded cursors and matches independently visible resources', async () => {
  const resources = Array.from({length:50}, (_,i)=>sequenceFixture(i+1));
  const calls = [];
  const result = await fetchSnapshotSequences(async (path, opts) => {
    calls.push(opts.body);
    assert.equal(path, 'rpc/list_public_editorial_sequence_page_v1');
    const offset = opts.body.p_after_id ? resources.findIndex(r=>r.id===opts.body.p_after_id)+1 : 0;
    return {data:resources.slice(offset,offset+opts.body.p_limit).map(asSequence)};
  }, [...resources, {...sequenceFixture(99), metadata:{playlist_type:'facodi_owned_editorial_sequence',canonical_playlist_slug:'other'}}, {...sequenceFixture(100),status:'published'}]);
  assert.equal(result.length,50);
  assert.equal(calls.length,6);
  assert.deepEqual(calls[1], {p_limit:10,p_after_id:resources[9].id,p_after_title:resources[9].title});
});
test('sequence snapshot refuses missing, unexpected, duplicate or renamed sequences', async () => {
  const resources = [sequenceFixture(1),sequenceFixture(2)];
  for (const data of [[asSequence(resources[0])],[asSequence(resources[0]),asSequence(sequenceFixture(3))],[asSequence(resources[0]),asSequence(resources[0])],[{...asSequence(resources[0]),playlist_title:'renamed'},asSequence(resources[1])]]) {
    await assert.rejects(fetchSnapshotSequences(async()=>({data}),resources),/changed during/);
  }
});
test('sequence snapshot rejects non-array and oversized responses', async () => {
  for(const data of [null,Array.from({length:11},(_,i)=>asSequence(sequenceFixture(i+1)))]) await assert.rejects(fetchSnapshotSequences(async()=>({data}),[]),/Unexpected public sequence page/);
});
test('sequence snapshot accepts an empty catalogue only when the resource snapshot agrees',async()=>{
  assert.deepEqual(await fetchSnapshotSequences(async()=>({data:[]}),[]),[]);
});

test('sequence snapshot steps down only for a slow page, then recovers its page size', async () => {
  const resources = Array.from({length:42}, (_,i)=>sequenceFixture(i+1));
  const calls = [];
  const pauses = [];
  const result = await fetchSnapshotSequences(async (_path, opts) => {
    calls.push(opts.body);
    const offset = opts.body.p_after_id ? resources.findIndex(r=>r.id===opts.body.p_after_id)+1 : 0;
    if (offset === 20 && opts.body.p_limit > 2) throw Object.assign(new Error('statement timeout'), {code:'57014'});
    return {data:resources.slice(offset,offset+opts.body.p_limit).map(asSequence)};
  }, resources, async ms => pauses.push(ms));
  assert.deepEqual(result.map(r=>r.playlist_id), resources.map(r=>r.id));
  assert.deepEqual(calls.map(c=>c.p_limit),[10,10,10,5,2,5,10,10]);
  assert.deepEqual(pauses,[1000,1000]);
  assert.ok(calls.slice(2,5).every(c=>c.p_after_id===resources[19].id));
});
test('sequence snapshot retries once at the one-row floor for a cold backend', async () => {
  const resources = Array.from({length:3}, (_,i)=>sequenceFixture(i+1));
  let floorFailures = 1;
  const limits = [];
  const result = await fetchSnapshotSequences(async (_path, opts) => {
    limits.push(opts.body.p_limit);
    if (opts.body.p_limit > 1 || floorFailures-- > 0) throw Object.assign(new Error('statement timeout'), {code:'57014'});
    const offset = opts.body.p_after_id ? resources.findIndex(r=>r.id===opts.body.p_after_id)+1 : 0;
    return {data:resources.slice(offset,offset+1).map(asSequence)};
  }, resources, async () => {});
  assert.equal(result.length,3);
  assert.deepEqual(limits.slice(0,5),[10,5,2,1,1]);
});
test('sequence snapshot stops after minimum page timeout or permission failure', async () => {
  for (const code of ['57014','42501']) {
    const limits = [];
    await assert.rejects(fetchSnapshotSequences(async (_path, opts)=>{
      limits.push(opts.body.p_limit);
      throw Object.assign(new Error('read failed'),{code});
    },[sequenceFixture(1)],async () => {}),/read failed/);
    assert.deepEqual(limits,code==='57014'?[10,5,2,1,1]:[10]);
  }
});
