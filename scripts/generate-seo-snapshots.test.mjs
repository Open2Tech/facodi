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
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const shell = '<html lang="pt"><head><!-- seo:start -->old<!-- seo:end --></head><body><div id="root"></div></body></html>';
const sequence = { id: id(101), slug: 'historia', title: 'História', description: 'Sequência pública',
  object_type: 'playlist', status: 'active', metadata: { playlist_type: 'facodi_owned_editorial_sequence' } };
let directory;
let server;

async function prepare() {
  directory = await mkdtemp(path.join(tmpdir(), 'facodi-seo-snapshots-'));
  await mkdir(path.join(directory, 'dist'));
  await writeFile(path.join(directory, 'dist', 'index.html'), shell);
}

function run(url, overrides = {}, target = script) {
  return execFileAsync('bun', [target], {
    cwd: directory,
    env: { ...process.env, VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', ...overrides },
  });
}

async function serve(catalogue = {}, { failure, cap = 1, failSequences = false } = {}) {
  const requests = [];
  const tables = { courses: [], curricular_units: [], learning_objects: [sequence],
    learning_object_relations: [], youtube_videos: [], publications: [], project_profiles: [], ...catalogue };
  server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const table = url.pathname.replace('/rest/v1/', '');
    requests.push({ table, query: Object.fromEntries(url.searchParams) });
    response.setHeader('Content-Type', 'application/json');
    if (failure) {
      response.writeHead(failure.status).end(JSON.stringify(failure.body));
      return;
    }
    if (table === 'rpc/list_public_editorial_sequence_page_v1') {
      if (failSequences) {
        response.writeHead(500).end(JSON.stringify({ code: '57014', message: 'statement timeout' }));
        return;
      }
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString());
      const sequences = tables.learning_objects.filter(row => row.metadata?.playlist_type === 'facodi_owned_editorial_sequence');
      const offset = body.p_after_id ? sequences.findIndex(row => row.id === body.p_after_id) + 1 : 0;
      response.end(JSON.stringify(sequences.slice(offset, offset + body.p_limit).map(row => ({
        playlist_id: row.id, playlist_slug: row.slug, playlist_title: row.title, item_count: 0, cover_youtube_id: null,
      }))));
      return;
    }
    if (!(table in tables)) {
      response.writeHead(404).end(JSON.stringify({ message: 'Unexpected request' }));
      return;
    }
    const source = [...tables[table]].sort((a, b) => a.id.localeCompare(b.id));
    const cursor = url.searchParams.get('id')?.slice(3);
    const objectType = url.searchParams.get('object_type')?.replace(/^eq[.]/, '');
    const scopedSource = objectType ? source.filter(row => row.object_type === objectType) : source;
    const limit = Math.min(Number(url.searchParams.get('limit') ?? 500), cap);
    const rows = scopedSource.filter(row => !cursor || row.id > cursor).slice(0, limit);
    if (request.headers.prefer === 'count=exact') {
      response.setHeader('Content-Range', rows.length ? `0-${rows.length - 1}/${scopedSource.length}` : `*/${scopedSource.length}`);
    }
    response.end(JSON.stringify(rows));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, requests };
}

const read = file => readFile(path.join(directory, 'dist', file), 'utf8');

afterEach(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  server = undefined;
  if (directory) await rm(directory, { recursive: true, force: true });
  directory = undefined;
});

describe('static SEO build', () => {
  it('builds complete discovery files without sequence RPCs, relations or a second video scan', async () => {
    await prepare();
    const course = { id: id(201), slug: 'lesti', title: 'LESTI' };
    const units = [1, 2].map(n => ({ id: id(201 + n), slug: 'unit-' + n, title: 'Unit ' + n,
      courses: { slug: course.slug, title: course.title } }));
    const { url, requests } = await serve({
      courses: [course], curricular_units: units,
      learning_objects: [sequence, { id: id(1), slug: 'calculo', title: 'Calculus', language: 'en', object_type: 'video',
        status: 'active', metadata: { youtube_video_id: 'aaaaaaaaaaa' } }],
    }, { failSequences: true });
    await run(url);
    expect(requests.every(({ table }) => ['courses', 'curricular_units', 'learning_objects', 'publications', 'project_profiles'].includes(table))).toBe(true);
    for (const { query } of requests.filter(({ table }) => table === 'curricular_units')) {
      expect(query).toMatchObject({ published: 'eq.true', status: 'eq.active', 'courses.published': 'eq.true', 'courses.status': 'eq.active' });
    }
    for (const { query } of requests.filter(({ table }) => table === 'learning_objects')) {
      expect(query).toMatchObject({ published: 'eq.true', status: 'in.(active,published)' });
    }
    const xml = await read('sitemap.xml');
    for (const route of ['/courses/lesti', '/courses/lesti/units/unit-1', '/courses/lesti/units/unit-2',
      '/sequences/historia', '/resources/calculo', '/labs', '/cultura']) expect(xml).toContain(`<loc>https://facodi.com${route}</loc>`);
    expect(xml).not.toContain('/resources/historia');
    expect(await read('llms.txt')).toContain('https://facodi.com/llms-full.txt');
    expect(await read('llms-full.txt')).toContain('https://facodi.com/resources/calculo');
    expect(await read('courses/lesti.html')).toContain('href="/courses/lesti/units/unit-1"');
    const html = await read('sequences/historia.html');
    expect(html).toContain('<h1>História</h1>');
    expect(html).not.toContain('"numberOfItems"');
    expect(html).not.toContain('"itemListElement":[{"@type":"ListItem","position":1,"name":"Calculus"');
    expect(await read('resources/calculo.html')).toContain('<html lang="en">');
  });

  it('publishes news, credited public people and an RSS feed from published rows only', async () => {
    await prepare();
    const person = { id: id(301), slug: 'ana', display_name: 'Ana Lopes', role_label: 'Curadora', headline: 'Curadoria aberta',
      description: 'Bio pública.', affiliation: null, photo_url: null, links: [{ kind: 'github', url: 'https://github.com/ana' }, { url: 'javascript:x' }] };
    const article = { id: id(302), slug: 'lancamento', category: 'event', tags: ['sea-eu'], original_language: 'pt', title: 'FACODI & Gdańsk',
      summary: 'Apresentação pública.', published_on: '2026-05-14', date_precision: 'day', seo_title: null, seo_description: null,
      cover_image_url: null, cover_image_alt: null, updated_at: null,
      people: [
        { role: 'author', sort_order: 0, profile: { slug: 'ana', entity_kind: 'person', display_name: 'Ana Lopes', website_url: null } },
        { role: 'reviewer', sort_order: 1, profile: null },
      ] };
    const creator = { ...person, id: id(303), slug: 'rita', display_name: 'Rita Realizadora', relationship_kind: 'cultural_credit', links: [] };
    const { url, requests } = await serve({ learning_objects: [sequence], publications: [article], project_profiles: [person, creator] }, { cap: 10 });
    await run(url);
    expect(requests.find(({ table }) => table === 'publications')?.query).toMatchObject({ publication_state: 'eq.published' });
    expect(requests.find(({ table }) => table === 'project_profiles')?.query)
      .toMatchObject({ entity_kind: 'eq.person', publication_state: 'eq.published', verification_state: 'eq.verified_public' });
    const xml = await read('sitemap.xml');
    for (const route of ['/news', '/news/lancamento', '/people/ana']) expect(xml).toContain(`<loc>https://facodi.com${route}</loc>`);
    const news = await read('news/lancamento.html');
    expect(news).toContain('"@type":"NewsArticle"');
    expect(news).toContain('href="/people/ana"');
    expect(news).toContain('property="og:image" content="https://facodi.com/og/news-lancamento.png"');
    expect((await read('og/news-lancamento.png')).length).toBeGreaterThan(0);
    expect(await read('people/ana.html')).toContain('href="/news/lancamento"');
    expect(await read('people/ana.html')).not.toContain('javascript:');
    const feed = await read('news/feed.xml');
    expect(feed).toContain('<title>FACODI &amp; Gdańsk</title>');
    expect(feed).toContain('<link>https://facodi.com/news/lancamento</link>');
    expect(await read('llms.txt')).toContain('https://facodi.com/people/ana');
    const about = await read('about.html');
    expect(about).toContain('href="/people/ana"');
    expect(about).not.toContain('href="/people/rita"');
    expect(await read('cultura.html')).toContain('href="/people/rita"');
    expect(await read('people/rita.html')).not.toContain('memberOf');
  });

  it('has no 500-sequence RPC ceiling and follows truncated API pages to completion', async () => {
    await prepare();
    const resources = Array.from({ length: 501 }, (_, n) => ({ ...sequence, id: id(n + 1), slug: 'sequence-' + n }));
    const { url, requests } = await serve({ learning_objects: resources }, { cap: 100 });
    await run(url);
    const xml = await read('sitemap.xml');
    expect(xml.match(/<loc>https:\/\/facodi.com\/sequences\//g)).toHaveLength(501);
    expect(requests.every(({ table }) => ['courses', 'curricular_units', 'learning_objects', 'publications', 'project_profiles'].includes(table))).toBe(true);
  });

  it('does not give external, inactive or alias playlists an editorial sequence route', async () => {
    await prepare();
    const { url } = await serve({ learning_objects: [
      sequence,
      { ...sequence, id: id(102), slug: 'external', metadata: {} },
      { ...sequence, id: id(103), slug: 'alias', metadata: { ...sequence.metadata, canonical_playlist_slug: 'historia' } },
      { ...sequence, id: id(104), slug: 'inactive', status: 'published' },
    ] });
    await run(url);
    const xml = await read('sitemap.xml');
    expect(xml).toContain('/sequences/historia');
    for (const slug of ['external', 'alias', 'inactive']) expect(xml).not.toContain('/sequences/' + slug);
  });

  it.each([
    { status: 500, body: { code: '57014', message: 'statement timeout' } },
    { status: 403, body: { code: '42501', message: 'permission denied' } },
    { status: 520, body: { message: 'gateway unavailable' } },
  ])('fails production builds instead of publishing unavailable discovery: $status', async failure => {
    await prepare();
    const { url } = await serve({}, { failure });
    await expect(run(url, { WORKERS_CI: '1' })).rejects.toMatchObject({ stderr: expect.stringContaining(`failed (${failure.status})`) });
    await expect(read('sitemap.xml')).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(read('__seo-catalog-unavailable.txt')).rejects.toMatchObject({ code: 'ENOENT' });
  }, 20000);

  it('rejects an empty live catalogue or invalid configuration; only offline CI is static-only', async () => {
    await prepare();
    const { url } = await serve({ learning_objects: [] });
    await expect(run(url)).rejects.toMatchObject({ stderr: expect.stringContaining('returned no public catalogue rows') });
    await expect(run('')).rejects.toMatchObject({ stderr: expect.stringContaining('are required') });
    await expect(run('not-a-url')).rejects.toMatchObject({ stderr: expect.stringContaining('valid HTTP(S) URL') });
    await run('https://ci-build-only.invalid');
    expect(await read('sitemap.xml')).toContain('https://facodi.com/about');
    expect(await read('llms-full.txt')).not.toContain('/sequences/historia');
  });

  it('keeps local builds against a remote project off the live catalogue unless opted in', async () => {
    await prepare();
    const remote = 'https://unreachable-project.supabase.test';
    const { stderr } = await run(remote, { WORKERS_CI: '' });
    expect(stderr).toContain('FACODI_SEO_LIVE=1');
    expect(await read('llms-full.txt')).not.toContain('/sequences/historia');
    await expect(run(remote, { WORKERS_CI: '', FACODI_SEO_LIVE: '1' })).rejects.toThrow();
  }, 20000);
});

describe('independent SEO catalogue export', () => {
  const bundlePath = () => path.join(directory, '.facodi-seo-staging', 'catalogue-v1.json');
  const runExport = (url, overrides) => run(url, overrides, exportScript);

  it('still stages a full versioned integrity-checked export without publication', async () => {
    await prepare();
    await rm(path.join(directory, 'dist'), { recursive: true });
    const { url, requests } = await serve();
    await runExport(url);
    const bundle = JSON.parse(await readFile(bundlePath(), 'utf8'));
    expect(bundle.source).toBe('public_anon_catalogue');
    expect(bundle.publication_ready).toBe(false);
    expect(bundle.visibility_revision).toBeNull();
    expect(bundle.counts.sequences).toBe(1);
    expect(bundle.payload_sha256).toBe(createHash('sha256').update(JSON.stringify(bundle.catalogue)).digest('hex'));
    expect(requests.some(({ table }) => table === 'learning_object_relations')).toBe(true);
    expect(requests.some(({ table }) => table === 'youtube_videos')).toBe(true);
    await expect(read('sitemap.xml')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('fails closed without retaining a stale export', async () => {
    await prepare();
    await mkdir(path.dirname(bundlePath()), { recursive: true });
    await writeFile(bundlePath(), 'old export');
    const { url } = await serve({}, { failSequences: true });
    await expect(runExport(url)).rejects.toMatchObject({ stderr: expect.stringContaining('statement timeout') });
    await expect(readFile(bundlePath(), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  }, 15000);

  it('does not export with a placeholder or privileged key', async () => {
    await prepare();
    await expect(runExport('https://ci-build-only.invalid')).rejects.toMatchObject({ stderr: expect.stringContaining('not a CI placeholder') });
    await expect(runExport('https://project.example', { VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' }))
      .rejects.toMatchObject({ stderr: expect.stringContaining('privileged keys are forbidden') });
  });

  it('refuses concurrent jobs without touching their output', async () => {
    await prepare();
    await mkdir(path.join(path.dirname(bundlePath()), 'export.lock'), { recursive: true });
    await writeFile(bundlePath(), 'existing');
    await expect(runExport('https://project.example')).rejects.toMatchObject({ stderr: expect.stringContaining('already running or has a stale lock') });
    expect(await readFile(bundlePath(), 'utf8')).toBe('existing');
  });
});
