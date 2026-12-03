import { setTimeout as delay } from 'node:timers/promises';
import { mkdir, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import pt from '../src/i18n/locales/pt.json';
import { videoInfo } from '../src/entities/course/video.ts';
import {
  coursePath, courseMeta, metaDescription, publicResourcePath, resourceMeta, sequenceMeta,
  sequencePath, unitMeta, unitPagePath,
} from '../src/shared/seo/seo.ts';
import { STATIC_SEO_PATHS, staticRouteMeta } from '../src/shared/seo/staticPages.ts';
import { HOME_SNAPSHOT_FILE, SEO_CATALOG_UNAVAILABLE_FILE } from '../src/worker/routes.ts';
import { fetchSnapshotResources, fetchSnapshotRelations, fetchSnapshotRows, assembleSnapshotSequenceItems, snapshotRelationParents, shouldRetrySnapshotTimeout, snapshotGatewayRetryDelay, createSnapshotReadBudget } from './seo-catalog-pagination.mjs';
import { writeSocialCover } from './generate-facodi-social-covers.mjs';
import {
  assertCompleteSequenceSnapshot, catalogPreviewLinks, exactSnapshotCount, renderLlmsTxt, renderSitemap, renderSnapshotHtml, snapshotFilePath,
} from '../src/shared/seo/snapshots.ts';

const outputDirectory = path.resolve('dist');
const copy = key => key.split('.').reduce((value, part) => value?.[part], pt);
const staticPages = STATIC_SEO_PATHS.map(route => staticRouteMeta(route, copy));

const envUrl = process.env.VITE_SUPABASE_URL;
const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!envUrl || !publishableKey) {
  throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are required for SEO snapshots.');
}
let projectUrl;
try {
  projectUrl = new URL(envUrl);
} catch {
  throw new Error('VITE_SUPABASE_URL must be a valid HTTP(S) URL for SEO snapshots.');
}
if (!['http:', 'https:'].includes(projectUrl.protocol)) {
  throw new Error('VITE_SUPABASE_URL must be a valid HTTP(S) URL for SEO snapshots.');
}

const isBuildPlaceholder = projectUrl.hostname.endsWith('.invalid');
// Workers deployments may recover from infrastructure failures only. Local/CI
// live catalogue builds remain strict, and operators can force strict Workers builds.
const allowDegraded = process.env.WORKERS_CI === '1' && process.env.FACODI_SEO_STRICT !== '1';
let catalogueDegraded = false;
// A provider outage must not turn every page into a retry storm.
let gatewayRetriesRemaining = 4;
const readBudget = createSnapshotReadBudget();
process.on('exit', () => {
  if (!isBuildPlaceholder) console.log('FACODI SEO read summary: ' + JSON.stringify(readBudget.summary()));
});

async function request(pathname, { method = 'GET', query = {}, body, count = false, retryStatementTimeout = false, timeoutAttempt = 0, gatewayAttempt = 0 } = {}) {
  const url = new URL(`/rest/v1/${pathname}`, projectUrl);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  const headers = {
    apikey: publishableKey,
    authorization: `Bearer ${publishableKey}`,
    'Accept-Profile': 'facodi',
  };
  if (method !== 'GET') {
    headers['Content-Profile'] = 'facodi';
    headers['Content-Type'] = 'application/json';
  }
  if (count) headers.Prefer = 'count=exact';
  readBudget.request(count);
  const response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!response.ok) {
    const detail = await response.text();
    let code;
    try { code = JSON.parse(detail)?.code; } catch { /* Preserve the original response error. */ }
    if (response.status === 500 && code === '57014') readBudget.statementTimeout();
    if (shouldRetrySnapshotTimeout(pathname, method, query, retryStatementTimeout) && response.status === 500 && timeoutAttempt < 2) {
      if (code === '57014') {
        console.warn(`SEO snapshot read timed out: ${pathname}; retrying (${timeoutAttempt + 1}/2).`);
        await delay(750 * (timeoutAttempt + 1));
        return request(pathname, { method, query, body, count, retryStatementTimeout, timeoutAttempt: timeoutAttempt + 1, gatewayAttempt });
      }
    }
    const gatewayDelay = snapshotGatewayRetryDelay({
      pathname, method, status: response.status, code, attempt: gatewayAttempt,
      remaining: gatewayRetriesRemaining, retryStatementTimeout,
    });
    if (gatewayDelay !== null) {
      gatewayRetriesRemaining--;
      readBudget.gatewayRetry();
      console.warn(`SEO snapshot gateway error ${response.status}: ${pathname}; retrying in ${gatewayDelay / 1000}s (${gatewayRetriesRemaining} build retries remaining).`);
      await delay(gatewayDelay);
      return request(pathname, { method, query, body, count, retryStatementTimeout, timeoutAttempt, gatewayAttempt: gatewayAttempt + 1 });
    }
    const error = new Error(`SEO snapshot request ${method} ${url.pathname} failed (${response.status}): ${detail.slice(0, 500)}`);
    if (response.status === 500 && code === '57014') error.code = code;
    else if ([502, 503, 504].includes(response.status) && code !== '57014') error.code = 'SEO_CATALOG_UNAVAILABLE';
    throw error;
  }
  return { data: await response.json(), contentRange: response.headers.get('content-range') };
}

// Catalog writes may overlap a live SEO build. Retry only explicit count drift,
// never publish a partial scan or silently suppress transport/permission failures.
async function retryCatalogScan(label, scan) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await scan();
    } catch (error) {
      if (!(error instanceof Error) ||
          error.message !== `Public ${label} changed during snapshot generation; retry the build.` ||
          attempt >= 3) throw error;
      console.warn(`Public ${label} changed during snapshot generation; restarting scan (${attempt}/2).`);
      await delay(750 * attempt);
    }
  }
}

async function fetchRows(table, filters) {
  return retryCatalogScan(table, () => fetchSnapshotRows(request, exactSnapshotCount, table, filters));
}

async function writeSnapshot(shell, page, sections = []) {
  const file = snapshotFilePath(outputDirectory, page.path);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, renderSnapshotHtml(shell, page, sections), 'utf8');
}

/** Runs `task` over `items` with a small, fixed number of requests in flight. */
async function mapLimit(items, limit, task) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  }));
  return results;
}

const plural = (key, count) => String(copy(`${key}_${count === 1 ? 'one' : 'other'}`)).replace('{{count}}', String(count));

const pages = new Map(staticPages.map(page => [page.path, page]));
// Titled groups of public links each snapshot exposes in plain HTML, so crawlers and answer engines can follow
// the catalogue graph (course → unit → videos and sequences → video → unit) without running JavaScript.
const sections = new Map();
const addSection = (pagePath, section) => {
  if (section.links.length) sections.set(pagePath, [...(sections.get(pagePath) ?? []), section]);
};
/** One section per title, links in first-seen order and without repeats. */
function mergeSections(list = []) {
  const merged = new Map();
  for (const section of list) {
    const key = section.title ?? '';
    const current = merged.get(key) ?? { ...section, links: [] };
    const seen = new Set(current.links.map(link => link.path));
    current.links.push(...section.links.filter(link => !seen.has(link.path) && seen.add(link.path)));
    merged.set(key, current);
  }
  return [...merged.values()];
}
const llmsCourses = [];
const llmsSequences = [];
const addPage = page => {
  if (pages.has(page.path)) throw new Error(`Duplicate public SEO snapshot route: ${page.path}`);
  pages.set(page.path, page);
};

async function readPublicCatalogue() {
  // The full public sequence RPC and exact relation counts are expensive.
  // Avoid competing catalogue scans during live Workers builds; preserve all
  // completeness checks and retry semantics, rather than publishing partial SEO.
  const courses = await fetchRows('courses', {
    select: 'slug,title,summary,description_html,code,language,institution,ects_total,learning_object_id',
    published: 'eq.true', status: 'eq.active', order: 'slug.asc',
  });
  const units = await fetchRows('curricular_units', {
    select: 'slug,title,summary,description_html,code,language,ects,learning_object_id,courses!inner(slug,title,institution,published,status)',
    slug: 'not.is.null', status: 'eq.active', 'courses.published': 'eq.true', 'courses.status': 'eq.active', order: 'slug.asc',
  });
  const sequenceResponse = await request('rpc/list_public_editorial_sequences_v1', { method: 'POST', body: {}, count: true, retryStatementTimeout: true });
  const resources = await retryCatalogScan('learning_objects', () => fetchSnapshotResources(request, exactSnapshotCount));
  const { data: sequences, contentRange } = sequenceResponse;
  assertCompleteSequenceSnapshot(sequences, contentRange);
  // Only unit trails, module materials and public sequence lessons are consumed below.
  // Read these same public relations under anon RLS in bounded parent-index batches.
  const parentIds = snapshotRelationParents(units, resources, sequences);
  const relations = await retryCatalogScan('learning_object_relations', () => fetchSnapshotRelations(request, exactSnapshotCount, 500, parentIds));
  if (!courses.length && !units.length && !resources.length && !sequences.length) {
    throw new Error('Supabase returned no public catalogue rows; refusing to publish a static-only sitemap for a configured project.');
  }

  const videos = await fetchRows('youtube_videos', {
    select: 'id,learning_object_id,youtube_video_id',
    status: 'eq.published', order: 'id.asc',
  });
  return { courses, units, sequences, resources, relations, videos };
}

// Vite cleans dist before this script. Never publish degraded output over a
// directory containing old dynamic snapshots, even if invoked independently.
async function assertCleanCatalogueOutput() {
  for (const directory of ['courses', 'resources', 'modules', 'sequences']) {
    const entries = await readdir(path.join(outputDirectory, directory)).catch(error => {
      if (error?.code === 'ENOENT') return [];
      throw error;
    });
    if (entries.length) throw new Error('Degraded SEO requires a clean Vite output directory.');
  }
}

let catalogue;
if (isBuildPlaceholder) {
  console.warn('FACODI SEO snapshots: Supabase environment is a CI placeholder; generating static pages only.');
} else {
  try {
    catalogue = await readPublicCatalogue();
  } catch (error) {
    if (!allowDegraded || !['57014', 'SEO_CATALOG_UNAVAILABLE'].includes(error?.code)) throw error;
    await assertCleanCatalogueOutput();
    catalogueDegraded = true;
    console.error('FACODI SEO DEGRADED: public catalogue temporarily unavailable; publishing fresh SPA and static pages only. Sitemap and llms.txt will return 503 until a complete build succeeds.');
  }
}
if (catalogue) {
  const { courses, units, sequences, resources, relations, videos } = catalogue;

  for (const course of courses) {
    addPage(courseMeta(course, { courses: pt.nav.courses }));
    llmsCourses.push({ name: course.title, path: coursePath(course.slug), note: [course.institution, metaDescription(course.summary, '', 200)].filter(Boolean).join(' — ') });
  }
  const courseUnits = new Map();
  const publicUnits = [];
  for (const unit of units) {
    const course = Array.isArray(unit.courses) ? unit.courses[0] : unit.courses;
    if (!unit.slug || !course?.slug) continue;
    const page = unitMeta(unit, course, { courses: pt.nav.courses });
    addPage(page);
    publicUnits.push({ ...unit, page: page.path, name: page.title });
    const coursePage = coursePath(course.slug);
    courseUnits.set(coursePage, [...(courseUnits.get(coursePage) ?? []), { name: unit.title, path: page.path }]);
  }
  for (const [coursePage, list] of courseUnits) addSection(coursePage, { title: pt.catalog.units, links: list });
  addSection('/courses', { links: llmsCourses.map(({ name, path: href }) => ({ name, path: href })) });

  addSection('/units', {
    title: pt.catalog.units,
    links: catalogPreviewLinks(publicUnits.map(unit => ({ name: unit.name, path: unit.page })), 48),
  });
  addSection('/units', {
    title: pt.nav.courses,
    links: llmsCourses.map(({ name, path }) => ({ name, path })),
  });

  const sequenceSlugs = new Set(sequences.map(sequence => sequence.playlist_slug));
  const publicCourseObjectIds = new Set(courses.map(course => course.learning_object_id).filter(Boolean));
  const publicUnitObjectIds = new Set(units.map(unit => unit.learning_object_id).filter(Boolean));
  // Public page of each learning object, so relations can be written as plain links.
  const objectPages = new Map();
  for (const course of courses) if (course.learning_object_id) objectPages.set(course.learning_object_id, { name: course.title, path: coursePath(course.slug) });
  for (const unit of publicUnits) if (unit.learning_object_id) objectPages.set(unit.learning_object_id, { name: unit.name, path: unit.page });
  const resourcesById = new Map();
  for (const resource of resources) {
    resourcesById.set(resource.id, resource);
    if (resource.object_type === 'course' && publicCourseObjectIds.has(resource.id)) continue;
    if (resource.object_type === 'curricular_unit' && publicUnitObjectIds.has(resource.id)) continue;
    if (resource.object_type === 'playlist' && sequenceSlugs.has(resource.slug)) {
      objectPages.set(resource.id, { name: resource.title, path: sequencePath(resource.slug) });
      continue;
    }
    const page = resourceMeta(
      resource,
      resource.object_type === 'video' ? videoInfo(resource.metadata, resource.source_url) : null,
      { resources: pt.nav.resources, type: pt.objectTypes[resource.object_type] ?? resource.object_type },
    );
    addPage(page);
    objectPages.set(resource.id, { name: resource.title, path: page.path });
  }

  // Match the public library's supported discovery types; all links are derived
  // from the already-filtered, canonical snapshot graph, never from draft data.
  for (const type of ['module', 'document', 'external_resource', 'video']) {
    addSection('/resources', {
      title: pt.objectTypes[type],
      links: catalogPreviewLinks(resources
        .filter(resource => resource.object_type === type)
        .flatMap(resource => {
          const link = objectPages.get(resource.id);
          return link && pages.has(link.path) ? [link] : [];
        })),
    });
  }

  // Curated reading order: a unit's approved video trail, a module's materials, and the units containing each video.
  const childrenOf = new Map();
  const videoUnits = new Map();
  const unitObjectPages = new Map(publicUnits.filter(unit => unit.learning_object_id).map(unit => [unit.learning_object_id, unit.page]));
  const byPosition = (a, b) => a.parent_object_id.localeCompare(b.parent_object_id)
    || (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER)
    || a.child_object_id.localeCompare(b.child_object_id);
  for (const relation of [...relations].sort(byPosition)) {
    const child = resourcesById.get(relation.child_object_id);
    const childPage = objectPages.get(relation.child_object_id);
    if (!child || !childPage) continue;
    const unitPage = unitObjectPages.get(relation.parent_object_id);
    if (unitPage) {
      if (relation.review_status !== 'approved' || child.object_type !== 'video') continue;
      childrenOf.set(relation.parent_object_id, [...(childrenOf.get(relation.parent_object_id) ?? []), childPage]);
      const parent = objectPages.get(relation.parent_object_id);
      videoUnits.set(childPage.path, [...(videoUnits.get(childPage.path) ?? []), parent]);
      continue;
    }
    if (resourcesById.get(relation.parent_object_id)?.object_type === 'module') {
      childrenOf.set(relation.parent_object_id, [...(childrenOf.get(relation.parent_object_id) ?? []), childPage]);
    }
  }
  const unique = list => [...new Map(list.map(link => [link.path, link])).values()];
  for (const unit of publicUnits) {
    if (unit.learning_object_id) addSection(unit.page, { title: pt.unit.resources, ordered: true, links: unique(childrenOf.get(unit.learning_object_id) ?? []) });
  }
  for (const resource of resources) {
    if (resource.object_type !== 'module') continue;
    const page = objectPages.get(resource.id);
    if (page) addSection(page.path, { title: pt.studyModules.materials, ordered: true, links: unique(childrenOf.get(resource.id) ?? []) });
  }
  for (const [videoPage, list] of videoUnits) addSection(videoPage, { title: pt.video.unit, links: unique(list) });

  // Each public sequence with its lessons in order, so the ItemList and the plain HTML match what people see.

  const sequenceDetails = assembleSnapshotSequenceItems(sequences, resources, relations, videos);
  const unitsByCode = new Map();
  for (const unit of publicUnits) if (unit.code) unitsByCode.set(unit.code, [...(unitsByCode.get(unit.code) ?? []), { name: unit.name, path: unit.page }]);
  const videoSequences = new Map();
  sequences.forEach((sequence, index) => {
    const items = sequenceDetails[index].map(item => {
      const resource = resourcesById.get(item.video_id);
      const page = resource ? objectPages.get(resource.id) : null;
      return { title: item.title ?? resource?.title ?? '', slug: page && resource ? resource.slug : null, youtubeId: item.youtube_id ?? null, page };
    });
    const path = sequencePath(sequence.playlist_slug);
    llmsSequences.push({ name: sequence.playlist_title, path, note: metaDescription(sequence.playlist_description, '', 200) });
    addPage(sequenceMeta({
      slug: sequence.playlist_slug,
      title: sequence.playlist_title,
      description: sequence.playlist_description,
      language: sequence.language,
      items: items.map(({ title, slug, youtubeId }) => ({ title, slug, youtubeId })),
      itemCount: sequence.item_count,
      coverYoutubeId: sequence.cover_youtube_id,
    }, { sequences: pt.sequences.title }));
    const lessons = unique(items.flatMap(item => (item.page ? [{ name: item.title || item.page.name, path: item.page.path }] : [])));
    addSection(path, { title: plural('sequences.lessons', lessons.length), ordered: true, links: lessons });
    const related = unique((Array.isArray(sequence.unit_codes) ? sequence.unit_codes : []).flatMap(code => unitsByCode.get(code) ?? []));
    addSection(path, { title: pt.sequences.units, links: related });
    for (const code of Array.isArray(sequence.unit_codes) ? sequence.unit_codes : []) {
      for (const unit of unitsByCode.get(code) ?? []) addSection(unit.path, { title: pt.sequences.title, links: [{ name: sequence.playlist_title, path }] });
    }
    for (const lesson of lessons) videoSequences.set(lesson.path, [...(videoSequences.get(lesson.path) ?? []), { name: sequence.playlist_title, path }]);
  });
  for (const [videoPage, list] of videoSequences) addSection(videoPage, { title: pt.sequences.inSequences, links: unique(list) });

  addSection('/sequences', { links: llmsSequences.map(({ name, path: href }) => ({ name, path: href })) });
  console.log(`FACODI SEO snapshots: ${courses.length} courses, ${units.length} units, ${resources.length} learning objects, ${sequences.length} sequences.`);
}

// The same navigation is offered by the public resource explorer.
addSection('/resources', {
  title: pt.resourceExplorer.guidedTitle,
  links: staticPages.filter(page => ['/sequences', '/labs', '/courses', '/units'].includes(page.path))
    .map(page => ({ name: page.title, path: page.path })),
});

// Generate only the covers declared by public page metadata, then verify the emitted PNG.
const generatedCovers = [...pages.values()].filter(page => page.image?.generatedCover);
await mapLimit(generatedCovers, 4, async page => {
  const { generatedCover, width, height } = page.image;
  const destination = await writeSocialCover(outputDirectory, generatedCover, page.title);
  const png = await readFile(destination);
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (png.length < 33 || !png.subarray(0, 8).equals(pngSignature) ||
      png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height)
    throw new Error(`Invalid ${width}x${height} PNG social cover for ${page.path}: ${generatedCover.filename}`);
});

const shell = await readFile(path.join(outputDirectory, 'index.html'), 'utf8');
for (const page of pages.values()) {
  if (page.path !== '/') await writeSnapshot(shell, page, mergeSections(sections.get(page.path)));
}

// The home snapshot cannot live in index.html: that file is also the SPA shell every app route
// falls back to. It is written aside and served for "/" only by the Worker (src/worker).
const home = pages.get('/');
if (home) {
  const learn = staticPages.filter(page => ['/courses', '/units', '/resources', '/labs', '/sequences', '/how-it-works', '/about'].includes(page.path))
    .map(page => ({ name: page.title, path: page.path }));
  await writeFile(path.join(outputDirectory, HOME_SNAPSHOT_FILE), renderSnapshotHtml(shell, home, [
    { title: pt.footer.learn, links: learn },
    { title: pt.nav.courses, links: llmsCourses.map(({ name, path: href }) => ({ name, path: href })) },
  ]), 'utf8');
}

const staticLink = page => ({ name: page.title, path: page.path, note: page.description });
const llmsTxt = renderLlmsTxt(
  { summary: pt.brand.description, details: [pt.about.seaeuScope, pt.about.principles.open.text, pt.about.principles.curated.text] },
  [
    { title: pt.footer.learn, links: staticPages.filter(page => ['/courses', '/units', '/resources', '/labs', '/sequences', '/how-it-works'].includes(page.path)).map(staticLink) },
    { title: pt.nav.courses, links: llmsCourses },
    { title: pt.sequences.title, links: llmsSequences },
    { title: pt.footer.project, links: staticPages.filter(page => ['/about', '/community'].includes(page.path)).map(staticLink) },
  ],
);
const degradedMarker = path.join(outputDirectory, SEO_CATALOG_UNAVAILABLE_FILE);
if (catalogueDegraded) {
  // Remove Vite's bundled static sitemap too; an incomplete sitemap must not
  // masquerade as a successful response. The Worker serves a retryable 503.
  await rm(path.join(outputDirectory, 'sitemap.xml'), { force: true });
  await rm(path.join(outputDirectory, 'llms.txt'), { force: true });
  await writeFile(degradedMarker, 'catalogue_temporarily_unavailable\n', 'utf8');
  console.warn(`FACODI SEO DEGRADED: wrote ${pages.size - 1} static HTML snapshots plus home; catalogue sitemap unavailable.`);
} else {
  await writeFile(path.join(outputDirectory, 'llms.txt'), llmsTxt, 'utf8');
  await writeFile(path.join(outputDirectory, 'sitemap.xml'), renderSitemap([...pages.keys()]), 'utf8');
  await rm(degradedMarker, { force: true });
  console.log(`FACODI SEO snapshots: wrote ${pages.size - 1} HTML snapshots plus the home (${HOME_SNAPSHOT_FILE}), ${pages.size} sitemap URLs and llms.txt.`);
}
