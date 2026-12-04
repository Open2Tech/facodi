import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const script = path.resolve('scripts/generate-seo-snapshots.mjs');
const exportScript = path.resolve('scripts/export-seo-catalogue.mjs');
const sequenceId = '00000000-0000-4000-8000-000000000101';
const shell = '<head><!-- seo:start -->old<!-- seo:end --></head><body><div id="root"></div></body>';
let directory;
let server;

async function prepare() {
  directory = await mkdtemp(path.join(tmpdir(), 'facodi-seo-snapshots-'));
  await mkdir(path.join(directory, 'dist'));
  await writeFile(path.join(directory, 'dist', 'index.html'), shell);
}

function run(url, key = 'test-key', overrides = {}) {
  return execFileAsync('bun', [script], {
    cwd: directory,
    env: { ...process.env, WORKERS_CI: '0', FACODI_SEO_STRICT: '0', VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, ...overrides },
  });
}

function runExport(url, key = 'sb_publishable_test') {
  return execFileAsync('bun', [exportScript], {
    cwd: directory,
    env: { ...process.env, WORKERS_CI: '1', VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key },
  });
}

async function serveSequences(rows, _legacyRange, resources = [], catalogue = {}) {
  rows = rows.map(row => ({ playlist_id: sequenceId, ...row }));
  // Model the independent public resource scan separately from the sequence response.
  const sequenceObjects = catalogue.sequenceObjects ?? [...new Map(rows.map(row => [row.playlist_id, {
    id: row.playlist_id, slug: row.playlist_slug, title: row.playlist_title, object_type: 'playlist',
    status: 'active', metadata: { playlist_type: 'facodi_owned_editorial_sequence' },
  }])).values()];
  resources = [...resources, ...sequenceObjects];
  const tables = { courses: catalogue.courses ?? [], curricular_units: catalogue.units ?? [], learning_object_relations: catalogue.relations ?? [], youtube_videos: catalogue.videos ?? [] };
  let sequenceTimeouts = catalogue.sequenceTimeouts ?? 0;
  let relationScans = 0;
  let resourceScans = 0;
  let relationTimeouts = catalogue.relationTimeouts ?? 0;
  let courseGatewayFailures = catalogue.courseGatewayFailures ?? 0;
  server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const pathname = url.pathname;
    response.setHeader('content-type', 'application/json');
    if (pathname === '/rest/v1/courses' && courseGatewayFailures > 0) {
      courseGatewayFailures--;
      response.setHeader('content-type', 'text/html');
      response.writeHead(520).end('<!doctype html><title>Web server is returning an unknown error</title>');
      return;
    }
    if (pathname === '/rest/v1/learning_objects' || pathname === '/rest/v1/learning_object_relations') {
      const isRelation = pathname.endsWith('/learning_object_relations');
      if (isRelation && relationTimeouts > 0) {
        relationTimeouts--;
        response.writeHead(500).end(JSON.stringify({ code: '57014', message: 'statement timeout' }));
        return;
      }
      if (isRelation && catalogue.relationForbidden) {
        response.writeHead(403).end(JSON.stringify({ code: '42501', message: 'permission denied' }));
        return;
      }
      let sourceRows = isRelation ? tables.learning_object_relations.map((row, index) => ({
        ...row, id: `00000000-0000-4000-9000-${String(index + 1).padStart(12, '0')}`,
      })) : resources;
      if (isRelation) {
        const scope = url.searchParams.get('parent_object_id');
        if (!scope?.startsWith('in.(') || !scope.endsWith(')')) {
          response.writeHead(400).end(JSON.stringify({ error: 'Scoped parent filter required' }));
          return;
        }
        const parents = scope.slice(4, -1).split(',');
        if (parents.length > 64 || parents.some(id => !/^[0-9a-f-]{36}$/.test(id))) {
          response.writeHead(400).end(JSON.stringify({ error: 'Invalid parent scope' }));
          return;
        }
        sourceRows = sourceRows.filter(row => parents.includes(row.parent_object_id));
      }
      const range = url.searchParams.get('and');
      if (isRelation && range) {
        const [lower, upper] = range.slice(1,-1).split(',').map(value => value.replace(/^id\.(?:gte|lt)\./, ''));
        sourceRows = sourceRows.filter(row => row.id >= lower && (!upper || row.id < upper));
      }
      const count = request.headers.prefer === 'count=exact';
      if (isRelation && url.searchParams.get('relation_type') !== 'eq.contains') {
        response.writeHead(400).end(JSON.stringify({ error: 'Relation type filter required' }));
        return;
      }
      if (url.searchParams.get('select') === 'id') {
        if (!count) {
          response.writeHead(400).end(JSON.stringify({ error: 'Final exact count required' }));
          return;
        }
        const total = sourceRows.length + (isRelation && relationScans <= (catalogue.relationDrift ?? 0) ? 1 : 0);
        response.setHeader('content-range', total ? `0-0/${total}` : '*/0');
        response.end(JSON.stringify(sourceRows.slice(0, 1).map(({ id }) => ({ id }))));
        return;
      }
      const cursor = url.searchParams.get('id');
      if (url.searchParams.get('order') !== 'id.asc' || url.searchParams.has('offset') ||
          (cursor ? !cursor.startsWith('gt.') || count : !count)) {
        response.writeHead(400).end(JSON.stringify({ error: 'Invalid cursor pagination request' }));
        return;
      }
      if (!cursor) {
        if (isRelation) relationScans++;
        else resourceScans++;
      }
      const ordered = [...sourceRows].sort((a, b) => a.id.localeCompare(b.id));
      const remaining = ordered.filter(row => !cursor || row.id > cursor.slice(3));
      // Deliberately enforce an API cap of one row, below the requested limit.
      const page = remaining.slice(0, 1);
      if (count) {
        const total = sourceRows.length + (!isRelation && resourceScans <= (catalogue.resourceEarlyEofScans ?? 0) ? 1 : 0);
        response.setHeader('content-range', page.length ? `0-0/${total}` : `*/${total}`);
      }
      response.end(JSON.stringify(page));
      return;
    }
    if (pathname === '/rest/v1/rpc/list_public_editorial_sequence_page_v1') {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (request.method !== 'POST' || request.headers.prefer === 'count=exact' || ![10, 5, 2, 1].includes(body.p_limit) ||
          (body.p_after_id == null) !== (body.p_after_title == null)) {
        response.writeHead(400).end(JSON.stringify({ error: 'Invalid bounded sequence request' }));
        return;
      }
      if (sequenceTimeouts > 0) {
        sequenceTimeouts--;
        response.writeHead(500).end(JSON.stringify({ code: '57014', message: 'statement timeout' }));
        return;
      }
      const offset = body.p_after_id == null ? 0 : rows.findIndex(row => row.playlist_id === body.p_after_id && row.playlist_title === body.p_after_title) + 1;
      if (body.p_after_id != null && offset === 0) {
        response.writeHead(400).end(JSON.stringify({ error: 'Unknown cursor' }));
        return;
      }
      response.end(JSON.stringify(rows.slice(offset, offset + body.p_limit)));
      return;
    }
    const table = pathname.replace('/rest/v1/', '');
    if (table in tables) {
      const list = [...(tables[table] ?? [])].sort((a,b) => a.id.localeCompare(b.id));
      const count = request.headers.prefer === 'count=exact';
      if (table === 'youtube_videos' && url.searchParams.get('status') !== 'eq.published') {
        response.writeHead(400).end(JSON.stringify({ error: 'Expected published videos' }));
        return;
      }
      const projection = url.searchParams.get('select');
      if (table === 'curricular_units' && (!projection?.includes('courses!inner(')
        || url.searchParams.get('courses.published') !== 'eq.true'
        || url.searchParams.get('courses.status') !== 'eq.active')) {
        response.writeHead(400).end(JSON.stringify({ code: 'PGRST108', message: 'courses must be an embedded resource' }));
        return;
      }
      if (projection === 'id' || projection === 'id,courses!inner(id)') {
        if (!count) {
          response.writeHead(400).end(JSON.stringify({ error: 'Final exact count required' }));
          return;
        }
        response.setHeader('content-range', list.length ? `0-0/${list.length}` : '*/0');
        response.end(JSON.stringify(list.slice(0,1).map(({id}) => ({id}))));
        return;
      }
      const cursor = url.searchParams.get('id');
      if (url.searchParams.get('order') !== 'id.asc' || url.searchParams.has('offset') ||
          (cursor ? !cursor.startsWith('gt.') || count : !count)) {
        response.writeHead(400).end(JSON.stringify({ error: 'Invalid cursor pagination request' }));
        return;
      }
      const page = list.filter(row => !cursor || row.id > cursor.slice(3)).slice(0,1);
      if (count) response.setHeader('content-range', page.length ? `0-0/${list.length}` : '*/0');
      response.end(JSON.stringify(page));
      return;
    }
    response.writeHead(404).end(JSON.stringify({ error: 'Unexpected request' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

afterEach(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  server = undefined;
  if (directory) await rm(directory, { recursive: true, force: true });
  directory = undefined;
});

describe('SEO snapshot build', () => {
  it('verifies a multi-page unit catalogue with embedded course publication filters', async () => {
    await prepare();
    const course = { id:'00000000-0000-4000-8000-000000000201',slug:'lesti',title:'LESTI',learning_object_id:'00000000-0000-4000-8000-000000000301' };
    const units = [1,2].map(n => ({
      id:'00000000-0000-4000-8000-00000000020'+(n+1), slug:'unit-'+n, code:String(n), title:'Unit '+n,
      learning_object_id:'00000000-0000-4000-8000-00000000010'+(n+1), courses:{slug:'lesti',title:'LESTI'},
    }));
    const url = await serveSequences([], '*/0', [], { courses:[course], units });
    await run(url);
    const sitemap = await readFile(path.join(directory,'dist','sitemap.xml'),'utf8');
    for (const unit of units) expect(sitemap).toContain('/courses/lesti/units/'+unit.slug);
  });

  it('publishes only fresh static pages after a Workers timeout and recovers complete SEO on the next successful build', async () => {
    await prepare();
    const dist = path.join(directory, 'dist');
    await writeFile(path.join(dist, 'sitemap.xml'), 'static fallback');
    await writeFile(path.join(dist, 'llms.txt'), 'old catalogue');
    const url = await serveSequences([{
      playlist_slug: 'historia', playlist_title: 'História', item_count: 0, cover_youtube_id: null,
    }], '0-0/1', [], { sequenceTimeouts: 5 });
    const options = { WORKERS_CI: '1' };
    const result = await run(url, 'test-key', options);
    expect(result.stderr).toContain('FACODI SEO DEGRADED');
    expect(await readFile(path.join(dist, '__seo-catalog-unavailable.txt'), 'utf8')).toContain('temporarily_unavailable');
    expect(await readFile(path.join(dist, '__home.html'), 'utf8')).toContain('<main ');
    expect(await readFile(path.join(dist, 'about.html'), 'utf8')).toContain('<main ');
    for (const file of ['sitemap.xml','llms.txt','sequences/historia.html']) {
      await expect(readFile(path.join(dist, file), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
    }
    await run(url, 'test-key', options);
    expect(await readFile(path.join(dist, 'sitemap.xml'), 'utf8')).toContain('/sequences/historia');
    expect(await readFile(path.join(dist, 'llms.txt'), 'utf8')).toContain('/sequences/historia');
    await expect(readFile(path.join(dist, '__seo-catalog-unavailable.txt'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  }, 20000);

  it('treats a Cloudflare 520 as unavailable without publishing a partial catalogue', async () => {
    await prepare();
    const dist = path.join(directory, 'dist');
    const url = await serveSequences([{
      playlist_slug: 'historia', playlist_title: 'História', item_count: 0, cover_youtube_id: null,
    }], '0-0/1', [], { courseGatewayFailures: 6 });
    const options = { WORKERS_CI: '1' };
    await expect(run(url, 'test-key', { ...options, FACODI_SEO_STRICT: '1' })).rejects.toMatchObject({
      stderr: expect.stringContaining('failed (520)'),
    });
    await expect(readFile(path.join(dist, '__seo-catalog-unavailable.txt'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
    const result = await run(url, 'test-key', options);
    expect(result.stderr.match(/SEO snapshot gateway error 520/g)).toHaveLength(2);
    expect(result.stderr).toContain('FACODI SEO DEGRADED');
    expect(await readFile(path.join(dist, '__seo-catalog-unavailable.txt'), 'utf8')).toContain('temporarily_unavailable');
    for (const file of ['sitemap.xml', 'llms.txt', 'sequences/historia.html']) {
      await expect(readFile(path.join(dist, file), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
    }
    await run(url, 'test-key', options);
    expect(await readFile(path.join(dist, 'sitemap.xml'), 'utf8')).toContain('/sequences/historia');
    await expect(readFile(path.join(dist, '__seo-catalog-unavailable.txt'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  }, 30000);

  it('refuses degraded output over old dynamic snapshots', async () => {
    await prepare();
    await mkdir(path.join(directory, 'dist', 'resources'));
    await writeFile(path.join(directory, 'dist', 'resources', 'old.html'), 'old snapshot');
    const url = await serveSequences([], '*/0', [], { sequenceTimeouts: 5 });
    await expect(run(url, 'test-key', { WORKERS_CI: '1' })).rejects.toMatchObject({
      stderr: expect.stringContaining('Degraded SEO requires a clean Vite output directory'),
    });
  }, 15000);

  it('allows operators to keep Workers catalogue builds strictly fail-closed', async () => {
    await prepare();
    const url = await serveSequences([], '*/0', [], { sequenceTimeouts: 5 });
    await expect(run(url, 'test-key', { WORKERS_CI: '1', FACODI_SEO_STRICT: '1' })).rejects.toMatchObject({
      stderr: expect.stringContaining('statement timeout'),
    });
  }, 15000);

  it('only treats an explicit .invalid URL as an offline CI build', async () => {
    await prepare();
    await expect(run('https://ci-build-only.invalid')).resolves.toMatchObject({ stderr: expect.stringContaining('static pages only') });
    await expect(run('')).rejects.toMatchObject({ stderr: expect.stringContaining('are required') });
    await expect(run('not-a-url')).rejects.toMatchObject({ stderr: expect.stringContaining('valid HTTP(S) URL') });
    await expect(run('https://project.example', '')).rejects.toMatchObject({ stderr: expect.stringContaining('are required') });
  });

  it('writes a public sequence only after verifying resource membership', async () => {
    await prepare();
    const url = await serveSequences([{
      playlist_slug: 'história', playlist_title: 'História', playlist_description: 'Sequência pública',
      language: 'pt', item_count: 0, cover_youtube_id: null,
    }], '0-0/1', [], { sequenceTimeouts: 1 });
    const result = await run(url);
    expect(result.stderr).toContain('SEO sequence page timed out; reducing page size to 5.');
    const html = await readFile(path.join(directory, 'dist', 'sequences', 'história.html'), 'utf8');
    const sitemap = await readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8');
    expect(html).toContain('<title data-seo-shell>História — FACODI</title>');
    expect(html).toContain('<h1>História</h1>');
    expect(sitemap).toContain('<loc>https://facodi.com/sequences/hist%C3%B3ria</loc>');
    const index = await readFile(path.join(directory, 'dist', 'sequences.html'), 'utf8');
    expect(index).toContain('<li><a href="/sequences/hist%C3%B3ria">História</a></li>');
    const llms = await readFile(path.join(directory, 'dist', 'llms.txt'), 'utf8');
    expect(llms).toMatch(/^# FACODI\n/);
    expect(llms).toContain('- [História](https://facodi.com/sequences/hist%C3%B3ria): Sequência pública');
  });

  it('generates a campus preview when a public sequence has no video cover', async () => {
    await prepare();
    const url = await serveSequences([{
      playlist_slug: 'estudo-aberto', playlist_title: 'Estudo aberto', playlist_description: 'Sequência pública',
      language: 'pt', item_count: 0, cover_youtube_id: null,
    }], '0-0/1');
    await run(url);
    const html = await readFile(path.join(directory, 'dist', 'sequences', 'estudo-aberto.html'), 'utf8');
    const cover = await readFile(path.join(directory, 'dist', 'og', 'sequence-estudo-aberto.png'));
    expect(html).toContain('property="og:image" content="https://facodi.com/og/sequence-estudo-aberto.png"');
    expect(cover.readUInt32BE(16)).toBe(1200);
    expect(cover.readUInt32BE(20)).toBe(630);
  });

  it('links units, videos and sequences to each other in plain HTML, in curated order', async () => {
    await prepare();
    const url = await serveSequences([{
      playlist_id: '00000000-0000-4000-8000-000000000101', playlist_slug: 'calculo-derivadas', playlist_title: 'Cálculo — derivadas', playlist_description: 'Vídeos externos ordenados por tema.',
      language: 'pt', item_count: 2, unit_codes: ['101'], cover_youtube_id: 'aaaaaaaaaaa',
    }], '0-0/1', [
      { id: '00000000-0000-4000-8000-000000000001', slug: 'limites', title: 'Limites', object_type: 'video', status: 'active', description: 'Vídeo externo do canal X.', metadata: { youtube_video_id: 'aaaaaaaaaaa' } },
      { id: '00000000-0000-4000-8000-000000000002', slug: 'derivadas', title: 'Derivadas', object_type: 'video', status: 'active', description: 'Vídeo externo do canal X.', metadata: { youtube_video_id: 'bbbbbbbbbbb' } },
      { id: '00000000-0000-4000-8000-000000000003', slug: 'pendente', title: 'Pendente', object_type: 'video', status: 'active', metadata: {} },
    ], {
      courses: [{ id: '00000000-0000-4000-8000-000000000201', slug: 'lesti', title: 'LESTI', learning_object_id: 'course-lo' }],
      units: [{ id: '00000000-0000-4000-8000-000000000202', slug: '101', code: '101', title: 'Análise I', learning_object_id: '00000000-0000-4000-8000-000000000102', courses: { slug: 'lesti', title: 'LESTI' } }],
      relations: [
        { parent_object_id: '00000000-0000-4000-8000-000000000102', child_object_id: '00000000-0000-4000-8000-000000000002', position: 2, review_status: 'approved' },
        { parent_object_id: '00000000-0000-4000-8000-000000000102', child_object_id: '00000000-0000-4000-8000-000000000001', position: 1, review_status: 'approved' },
        { parent_object_id: '00000000-0000-4000-8000-000000000102', child_object_id: '00000000-0000-4000-8000-000000000003', position: 3, review_status: 'pending' },
        { parent_object_id: '00000000-0000-4000-8000-000000000101', child_object_id: '00000000-0000-4000-8000-000000000002', position: 2, review_status: 'approved', review_scope: 'title_and_channel_only' },
        { parent_object_id: '00000000-0000-4000-8000-000000000101', child_object_id: '00000000-0000-4000-8000-000000000001', position: 1, review_status: 'approved', review_scope: 'title_and_channel_only' },
        { parent_object_id: '00000000-0000-4000-8000-000000000101', child_object_id: '00000000-0000-4000-8000-000000000003', position: 3, review_status: 'pending', review_scope: 'title_and_channel_only' },
      ],
      videos: [
        { id: '00000000-0000-4000-8000-000000000203', learning_object_id: '00000000-0000-4000-8000-000000000001', youtube_video_id: 'aaaaaaaaaaa' },
        { id: '00000000-0000-4000-8000-000000000204', learning_object_id: '00000000-0000-4000-8000-000000000002', youtube_video_id: 'bbbbbbbbbbb' },
      ],
    });
    await run(url);
    const read = file => readFile(path.join(directory, 'dist', ...file.split('/')), 'utf8');
    const coursePreviewHtml = await read('courses/lesti.html');
    const unit = await read('courses/lesti/units/101.html');
    const courseCover = await readFile(path.join(directory, 'dist', 'og', 'course-lesti.png'));
    expect(courseCover.readUInt32BE(16)).toBe(1200);
    expect(courseCover.readUInt32BE(20)).toBe(630);
    expect(coursePreviewHtml).toContain('property="og:image" content="https://facodi.com/og/course-lesti.png"');
    expect(unit).toContain('property="og:image" content="https://facodi.com/og/course-lesti.png"');
    expect(unit).toContain('<h2>Recursos abertos</h2><ol><li><a href="/resources/limites">Limites</a></li><li><a href="/resources/derivadas">Derivadas</a></li></ol>');
    expect(unit).not.toContain('/resources/pendente');
    expect(unit).toContain('<h2>Sequências de estudo</h2><ul><li><a href="/sequences/calculo-derivadas">Cálculo — derivadas</a></li></ul>');
    const video = await read('resources/derivadas.html');
    expect(video).toContain('<h2>Unidade curricular associada</h2><ul><li><a href="/courses/lesti/units/101">Análise I · LESTI</a></li></ul>');
    expect(video).toContain('<h2>Nas sequências de estudo</h2><ul><li><a href="/sequences/calculo-derivadas">Cálculo — derivadas</a></li></ul>');
    // Shared boilerplate descriptions lead with the subject, so each page has its own snippet.
    expect(video).toContain('name="description" content="Derivadas. Vídeo externo do canal X."');
    const sequence = await read('sequences/calculo-derivadas.html');
    expect(sequence).toContain('<h2>2 aulas</h2><ol><li><a href="/resources/limites">Limites</a></li><li><a href="/resources/derivadas">Derivadas</a></li></ol>');
    expect(sequence).toContain('<h2>Unidades curriculares relacionadas</h2><ul><li><a href="/courses/lesti/units/101">Análise I · LESTI</a></li></ul>');
    expect(sequence).toContain('"itemListElement":[{"@type":"ListItem","position":1,"name":"Limites","url":"https://facodi.com/resources/limites"}');
    const course = await read('courses/lesti.html');
    expect(course).toContain('<h2>Unidades curriculares</h2><ul><li><a href="/courses/lesti/units/101">Análise I</a></li></ul>');
  });

  it('retries a timed-out public relation read without dropping rows', async () => {
    await prepare();
    const url = await serveSequences([{
      playlist_slug: 'historia', playlist_title: 'História',
      language: 'pt', item_count: 0, cover_youtube_id: null,
    }], '0-0/1', [], { relationTimeouts: 2 });
    const result = await run(url);
    expect(result.stderr).toContain('learning_object_relations; retrying (1/2)');
    expect(result.stderr).toContain('learning_object_relations; retrying (2/2)');
    expect(await readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).toContain('/sequences/historia');
  }, 15000);

  it('fails closed after two retries of a persistent SQL statement timeout', async () => {
    await prepare();
    const url = await serveSequences([{ playlist_id: sequenceId, playlist_slug: 'historia', playlist_title: 'História', item_count: 0, cover_youtube_id: null }], '0-0/1', [], { relationTimeouts: 100 });
    await expect(run(url)).rejects.toMatchObject({ stderr: expect.stringContaining('statement timeout') });
    await expect(readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  }, 15000);

  it('ignores relations whose parents are not in the public SEO graph', async () => {
    await prepare();
    const url = await serveSequences([{ playlist_id: sequenceId, playlist_slug: 'historia', playlist_title: 'História', item_count: 0, cover_youtube_id: null }], '0-0/1', [], { relations: [
      { parent_object_id: '00000000-0000-4000-8000-000000000103', child_object_id: '00000000-0000-4000-8000-000000000104', position: 1, review_status: 'approved', review_scope: 'title_and_channel_only' },
    ] });
    await run(url);
    expect(await readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).toContain('/sequences/historia');
  });

  it('does not retry denied relation reads', async () => {
    await prepare();
    const url = await serveSequences([{ playlist_id: sequenceId, playlist_slug: 'historia', playlist_title: 'História', item_count: 0, cover_youtube_id: null }], '0-0/1', [], { relationForbidden: true });
    const error = await run(url, 'test-key', { WORKERS_CI: '1' }).catch(e => e);
    expect(error.stderr).toContain('permission denied');
    expect(error.stderr).not.toContain('FACODI SEO DEGRADED');
    expect(error.stderr).not.toMatch(/^SEO snapshot read timed out: .*; retrying \([12]\/2\)\.$/m);
    await expect(readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('restarts a relation scan after concurrent count drift', async () => {
    await prepare();
    const url = await serveSequences([{
      playlist_slug: 'historia', playlist_title: 'História',
      language: 'pt', item_count: 0, cover_youtube_id: null,
    }], '0-0/1', [], {
      relationDrift: 1,
      relations: [
        { parent_object_id: sequenceId, child_object_id: 'child-1', position: 1, review_status: 'approved' },
        { parent_object_id: sequenceId, child_object_id: 'child-2', position: 2, review_status: 'approved' },
      ],
    });
    const result = await run(url);
    expect(result.stderr).toContain('restarting scan (1/2)');
    expect(await readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).toContain('/sequences/historia');
  });

  it('fails closed when relation count drift persists across all three scans', async () => {
    await prepare();
    const url = await serveSequences([{ playlist_id: sequenceId, playlist_slug: 'historia', playlist_title: 'História', item_count: 0, cover_youtube_id: null }], '0-0/1', [], {
      relationDrift: 3,
      relations: [
        { parent_object_id: sequenceId, child_object_id: 'child-1', position: 1, review_status: 'approved' },
        { parent_object_id: sequenceId, child_object_id: 'child-2', position: 2, review_status: 'approved' },
      ],
    });
    await expect(run(url)).rejects.toMatchObject({ stderr: expect.stringContaining('Public learning_object_relations changed during snapshot generation; retry the build.') });
    await expect(readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('restarts the resource scan after an early EOF caused by a concurrent withdrawal', async () => {
    await prepare();
    const url = await serveSequences([], '*/0', [
      { id: '00000000-0000-4000-8000-000000000004', slug: 'primeiro', title: 'Primeiro', object_type: 'article' },
    ], { resourceEarlyEofScans: 1 });
    const result = await run(url);
    expect(result.stderr).toContain('Public learning_objects changed during snapshot generation; restarting scan (1/2)');
    expect(await readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).toContain('/resources/primeiro');
  });

  it('fails closed if the resource catalogue still changes after all three scans', async () => {
    await prepare();
    const url = await serveSequences([], '*/0', [
      { id: '00000000-0000-4000-8000-000000000004', slug: 'primeiro', title: 'Primeiro', object_type: 'article' },
    ], { resourceEarlyEofScans: 3 });
    await expect(run(url)).rejects.toMatchObject({ stderr: expect.stringContaining('Public learning_objects changed during snapshot generation; retry the build.') });
    await expect(readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('continues pagination when the API returns fewer rows than requested', async () => {
    await prepare();
    const url = await serveSequences([], '*/0', [
      { id: '00000000-0000-4000-8000-000000000004', slug: 'primeiro', title: 'Primeiro', object_type: 'article' },
      { id: '00000000-0000-4000-8000-000000000005', slug: 'segundo', title: 'Segundo', object_type: 'article' },
    ]);
    await run(url);
    const sitemap = await readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://facodi.com/resources/primeiro</loc>');
    expect(sitemap).toContain('<loc>https://facodi.com/resources/segundo</loc>');
  });

  it('refuses to publish when bulk lesson counts do not match the public sequence list', async () => {
    await prepare();
    const url = await serveSequences([{
      playlist_id: '00000000-0000-4000-8000-000000000103', playlist_slug: 'missing', playlist_title: 'Missing lesson',
      item_count: 1, cover_youtube_id: 'aaaaaaaaaaa',
    }], '0-0/1');
    await expect(run(url)).rejects.toMatchObject({ stderr: expect.stringContaining('Public sequence items changed during snapshot generation: missing') });
    await expect(readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it.each(['missing', 'unexpected', 'renamed'])('refuses to publish inconsistent sequence snapshots: %s', async mode => {
    await prepare();
    const sequence = { playlist_id: sequenceId, playlist_slug: 'historia', playlist_title: 'História', item_count: 0, cover_youtube_id: null };
    const object = { id: sequenceId, slug: 'historia', title: 'História', object_type: 'playlist', status: 'active', metadata: { playlist_type: 'facodi_owned_editorial_sequence' } };
    const url = await serveSequences(mode === 'missing' ? [] : [sequence], 'unused', [], {
      sequenceObjects: mode === 'unexpected' ? [] : [{ ...object, title: mode === 'renamed' ? 'Renamed' : object.title }],
    });
    await expect(run(url, 'test-key', { WORKERS_CI: '1' })).rejects.toMatchObject({ stderr: expect.stringContaining('Public editorial sequences changed during snapshot generation') });
    await expect(readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });
});

describe('independent SEO catalogue export', () => {
  const bundlePath = () => path.join(directory, '.facodi-seo-staging', 'catalogue-v1.json');
  const sequence = { playlist_slug: 'historia', playlist_title: 'História', item_count: 0, cover_youtube_id: null };

  it('stages a versioned integrity-checked export without a Vite build or publication', async () => {
    await prepare();
    await rm(path.join(directory, 'dist'), { recursive: true });
    const url = await serveSequences([sequence], '0-0/1');
    await runExport(url);
    const bundle = JSON.parse(await readFile(bundlePath(), 'utf8'));
    expect(bundle.schema_version).toBe(1);
    expect(bundle.source).toBe('public_anon_catalogue');
    expect(bundle.publication_ready).toBe(false);
    expect(bundle.visibility_revision).toBeNull();
    expect(bundle.counts.sequences).toBe(1);
    expect(bundle.payload_sha256).toBe(createHash('sha256').update(JSON.stringify(bundle.catalogue)).digest('hex'));
    expect(bundle.catalogue.sequences[0].playlist_slug).toBe('historia');
    await expect(readFile(path.join(directory, 'dist', 'sitemap.xml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('fails closed on a transient database failure without retaining a stale export', async () => {
    await prepare();
    await mkdir(path.dirname(bundlePath()), { recursive: true });
    await writeFile(bundlePath(), 'old export');
    const url = await serveSequences([sequence], '0-0/1', [], { sequenceTimeouts: 5 });
    await expect(runExport(url)).rejects.toMatchObject({ stderr: expect.stringContaining('statement timeout') });
    await expect(readFile(bundlePath(), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
    // The failed attempt released its lock; the source has now recovered.
    await runExport(url);
    expect(JSON.parse(await readFile(bundlePath(), 'utf8')).publication_ready).toBe(false);
  }, 20000);

  it('does not export with a placeholder or privileged key', async () => {
    await prepare();
    await expect(runExport('https://ci-build-only.invalid')).rejects.toMatchObject({ stderr: expect.stringContaining('not a CI placeholder') });
    await expect(runExport('https://project.example', 'sb_secret_test')).rejects.toMatchObject({ stderr: expect.stringContaining('privileged keys are forbidden') });
    await expect(readFile(bundlePath(), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('refuses concurrent jobs without touching the current staging output', async () => {
    await prepare();
    await mkdir(path.join(path.dirname(bundlePath()), 'export.lock'), { recursive: true });
    await writeFile(bundlePath(), 'existing');
    await expect(runExport('https://project.example')).rejects.toMatchObject({ stderr: expect.stringContaining('already running or has a stale lock') });
    expect(await readFile(bundlePath(), 'utf8')).toBe('existing');
  });

  it('rejects duplicate sequences', async () => {
    await prepare();
    const url = await serveSequences([sequence, sequence], '0-1/2');
    await expect(runExport(url)).rejects.toMatchObject({ stderr: expect.stringContaining('Public editorial sequences changed during snapshot generation') });
    await expect(readFile(bundlePath(), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
